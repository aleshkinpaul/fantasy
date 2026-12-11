import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { forkJoin, map, Observable, of, switchMap, throwError } from 'rxjs';
import {
  CompetitionType,
  CompetitionLoadResult,
  CompetitionScoresData,
  CompetitionSnapshotView,
  FantasyFullInfoResponse,
  FantasyTourStatsResponse,
  LoadedCompetitionData,
  SeasonCompetitionConfig,
  SeasonCompetitionFile,
  SportPlayer,
} from '../models/competition.models';
import { validateCompetitionData } from '../config/competition-data.validator';
import { resolveCompetitionPrizes } from '../config/competition-prize.registry';
import { mergeCompetitionStages } from './competition-stages.merger';
import {
  applyCancelledToursToFullInfo,
  competitionTourToSourceTour,
  createZeroTourStatsResponse,
  remapTourStatsResponse,
} from './competition-tour-adjustments';

@Injectable({ providedIn: 'root' })
export class CompetitionDataLoaderService {
  constructor(private readonly http: HttpClient) {}

  load(type: CompetitionType, yearStart: number): Observable<CompetitionLoadResult> {
    return this.loadSeason(type, yearStart).pipe(
      switchMap(file => this.loadScores(file)),
      switchMap(result => result.kind === 'snapshot' ? of(result) : this.loadPlayerStats(result.data).pipe(
        map(data => ({ kind: 'live' as const, data })),
      )),
    );
  }

  loadSeason(type: CompetitionType, yearStart: number): Observable<SeasonCompetitionFile> {
    if (!yearStart) {
      return throwError(() => new Error(`Не указан год начала сезона для турнира ${type}`));
    }

    const seasonFileUrl = getSeasonCompetitionFileUrl(type, yearStart);
    return this.http.get<SeasonCompetitionFile>(seasonFileUrl).pipe(
      map(file => this.validateSeasonFile(file, type, yearStart)),
    );
  }

  loadScores({ profiles, config }: SeasonCompetitionFile): Observable<CompetitionLoadResult<CompetitionScoresData>> {
    if (config.dataSource?.lifecycle === 'archived') {
      const snapshot = config.dataSource.snapshot;
      if (!snapshot?.viewUrl) {
        return throwError(() => new Error(
          `Архивный турнир ${config.type} ${config.yearStart} не содержит ссылки на снэпшот`,
        ));
      }
      return this.http.get<CompetitionSnapshotView>(snapshot.viewUrl).pipe(
        map(view => {
          if (view.schemaVersion !== snapshot.schemaVersion) {
            throw new Error(
              `Версия снэпшота ${view.schemaVersion} не соответствует ожидаемой ${snapshot.schemaVersion}`,
            );
          }
          return { kind: 'snapshot', snapshot: view } as const;
        }),
      );
    }

    const requests: Record<string, Observable<FantasyFullInfoResponse>> = {
      squads: this.http.get<FantasyFullInfoResponse>(config.squad_link),
    };
    if (config.squad_link_2) {
      requests['squads2'] = this.http.get<FantasyFullInfoResponse>(config.squad_link_2);
    }

    return forkJoin(requests).pipe(
      map(responses => {
        const data = {
          profiles,
          config,
          squads: responses['squads'],
          squads2: responses['squads2'],
        };
        validateCompetitionData(data);
        return {
          kind: 'live' as const,
          data: {
            ...data,
            squads: applyCancelledToursToFullInfo(
              mergeCompetitionStages(data.squads, data.squads2),
              data.config.cancelledTours,
            ),
          },
        };
      })
    );
  }

  loadTourPlayers(config: SeasonCompetitionConfig, tour: number): Observable<SportPlayer[]> {
    const sourceTour = competitionTourToSourceTour(tour, config.cancelledTours);
    return this.http.get<FantasyTourStatsResponse>(`${config.tour_link}${sourceTour ?? 1}`).pipe(
      map(response => sourceTour === undefined
        ? createZeroTourStatsResponse(response, tour)
        : remapTourStatsResponse(response, sourceTour, tour)),
      map(response => Object.values(response.data.players)),
    );
  }

  loadPlayerStats(data: CompetitionScoresData): Observable<LoadedCompetitionData> {
    const lastTour = Object.keys(data.squads.data.tours).length;
    const firstStageTours = Math.max(...Object.keys(data.squads.data.matches).map(Number));
    const firstStageLastTour = data.config.tour_link_2 && lastTour > firstStageTours
      ? firstStageTours
      : lastTour;
    const secondStageLastTour = data.config.tour_link_2 && lastTour > firstStageTours
      ? lastTour - firstStageTours
      : 0;

    const firstStageSourceLastTour = competitionTourToSourceTour(
      firstStageLastTour,
      data.config.cancelledTours,
    ) ?? firstStageLastTour;
    const latestRequests = [
      this.http.get<FantasyTourStatsResponse>(`${data.config.tour_link}${firstStageSourceLastTour}`),
    ];
    if (secondStageLastTour && data.config.tour_link_2) {
      latestRequests.push(
        this.http.get<FantasyTourStatsResponse>(`${data.config.tour_link_2}${secondStageLastTour}`),
      );
    }

    const competitionTours = Array.from({ length: lastTour }, (_, index) => index + 1);
    const sourceTours = competitionTours
      .map(tour => competitionTourToSourceTour(tour, data.config.cancelledTours))
      .filter((tour): tour is number => tour !== undefined);
    const tourRequests = sourceTours.map(tour =>
      this.http.get<FantasyTourStatsResponse>(`${data.config.tour_link}${tour}`));

    return forkJoin({
      latestPlayerStats: forkJoin(latestRequests),
      playerStatsByTour: forkJoin(tourRequests),
    }).pipe(
      map(stats => {
        const statsBySourceTour = new Map(
          sourceTours.map((tour, index) => [tour, stats.playerStatsByTour[index]]),
        );
        const statsTemplate = stats.playerStatsByTour[0];
        const playerStatsByTour = competitionTours.map(competitionTour => {
          const sourceTour = competitionTourToSourceTour(
            competitionTour,
            data.config.cancelledTours,
          );
          if (sourceTour === undefined) {
            return createZeroTourStatsResponse(statsTemplate, competitionTour);
          }
          return remapTourStatsResponse(
            statsBySourceTour.get(sourceTour)!,
            sourceTour,
            competitionTour,
          );
        });

        return { ...data, ...stats, playerStatsByTour };
      })
    );
  }

  private validateSeasonFile(
    file: SeasonCompetitionFile,
    type: CompetitionType,
    yearStart: number,
  ): SeasonCompetitionFile {
    if (!file?.config || !Array.isArray(file.profiles)) {
      throw new Error(`Некорректный файл данных ${type} для сезона ${yearStart}`);
    }
    if (file.config.type !== type || file.config.yearStart !== yearStart) {
      throw new Error(`Файл данных не соответствует турниру ${type} сезона ${yearStart}`);
    }
    if (file.status === 'draft') {
      throw new Error(`Турнир ${type} сезона ${yearStart} готовится к публикации`);
    }
    return {
      ...file,
      config: {
        ...file.config,
        prizes: resolveCompetitionPrizes(file.config),
      },
    };
  }
}

export function getSeasonCompetitionFileUrl(type: CompetitionType, yearStart: number): string {
  const yearEnd = String(yearStart + 1).slice(-2);
  return `/assets/data/seasons/${yearStart}-${yearEnd}/${type}.json`;
}
