import { Component, DestroyRef, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DataService } from '../../service/data.service';
import { BehaviorSubject, forkJoin, Observable, Subscription } from 'rxjs';
import {
  IActiveCompetitionTabs,
  IRuntimePrize,
  ISquadDetails,
  IProfileDetails,
} from '../../models/domain';
import { ActivatedRoute, Params, Router } from '@angular/router';
import { LoaderService } from 'src/app/service/loader.service';
import { logger } from '../../utils/logger';
import { StandingsComponent } from '../standings/standings.component';
import { ScheduleComponent } from '../schedule/schedule.component';
import { MatchesComponent } from '../matches/matches.component';
import { HeaderComponent } from '../header/header.component';
import { DefaultLoaderComponent } from '../loader/default-loader.component';
import { PrizesListComponent } from './prizes-list.component';
import {
  CompetitionMatch,
  CompetitionType,
  FantasyFullInfoResponse,
  SeasonCompetitionConfig,
  SportPlayer,
} from '../../competition/models/competition.models';
import {
  compareByFantasyScore,
  compareStandings,
} from '../../competition/domain/standings-calculator';
import { CompetitionFacade } from '../../competition/data/competition.facade';
import { ConferenceParticipantsComponent } from '../conference-participants/conference-participants.component';
import { MatchCenterComponent } from '../match-center/match-center.component';
import { MatchForecastService, getTournamentCatalogId } from '../../match-center/match-forecast.service';
import { MatchCenterSelection, MatchForecastView } from '../../match-center/match-center.models';
import { TourInsightsComponent } from '../tour-insights/tour-insights.component';
import { TourInsights } from '../../tour-insights/tour-insights.models';
import { calculateTourInsights } from '../../tour-insights/tour-insights-calculator';
import { RealClubIndex } from '../../models/real-club';
import { RealClubCatalogService } from '../../service/real-club-catalog.service';
import {
  MATCH_CENTER_QUERY_KEYS,
  matchCenterQuery,
  resolveMatchCenterQuery,
} from '../../match-center/match-center-route';
import { resolveMatchCenterStatus } from '../../match-center/match-center-status';
import { MatchHistoryDataService } from '../../match-center/match-history-data.service';
import { MatchHistoryIndex } from '../../match-center/match-center.models';
import { CupBracketComponent } from '../cup-bracket/cup-bracket.component';
import { buildCupBracketViewModel } from '../../competition/domain/cup-bracket';
import { resolveCompetitionTabs } from './competition-tabs';

@Component({
  selector: 'app-league-h2h-page',
  templateUrl: './league-h2h-page.component.html',
  styleUrls: ['./league-h2h-page.component.scss'],
  standalone: true,
  imports: [CommonModule, StandingsComponent, ScheduleComponent, MatchesComponent, HeaderComponent, DefaultLoaderComponent, PrizesListComponent, ConferenceParticipantsComponent, MatchCenterComponent, TourInsightsComponent, CupBracketComponent],
})
export class LeagueH2HPageComponent implements OnInit {
  public consts!: SeasonCompetitionConfig;
  public squads!: FantasyFullInfoResponse;
  public squadsDetails = new BehaviorSubject<ISquadDetails[]>([]);
  public activeTabs: IActiveCompetitionTabs = {
    tabId: 1,
    confId: 0,
    confTabId: 1,
    tourId: 1,
    cupTourId: 1,
    tourView: 'matches',
    insightsScope: 'league',
    insightsPeriod: 'tour',
  }

  public isShowUnitedTableByPoints = false;
  public prizesToShow: IRuntimePrize[] = [];
  public unitedProfiles: IProfileDetails[] = [];
  public profilesDetails: IProfileDetails[] = [];
  public currentLeagueMatches: CompetitionMatch[][] = [];
  public leaguesRatings: Record<string, IProfileDetails[]> = {};
  public chosenStage = 'common';
  public chosenLeague = '';
  public competitionType!: CompetitionType;
  public loadError = false;
  public sportPlayersByTour: Record<number, SportPlayer[]> = {};
  public selectedMatch: MatchCenterSelection | null = null;
  public selectedSportPlayers: SportPlayer[] = [];
  public matchForecast: MatchForecastView | null = null;
  public forecastLoading = false;
  public tourInsights: TourInsights | null = null;
  public matchHistoryIndex: MatchHistoryIndex | null = null;
  public matchHistoryLoading = false;
  public realClubIndex: RealClubIndex = new Map();
  public cupView: 'bracket' | 'rounds' = 'bracket';
  private forecastSubscription?: Subscription;
  private insightsForecastSubscription?: Subscription;
  private matchHistorySubscription?: Subscription;
  private competitionSubscription?: Subscription;
  private requestedYear?: number;

  public lastTour = 1;

  public playersRatingArr: number[] = [];

  public isLoading$: Observable<boolean>;
  constructor(
    public service: DataService, 
    private route: ActivatedRoute,
    private router: Router,
    public loader: LoaderService,
    private competitionFacade: CompetitionFacade,
    private matchForecastService: MatchForecastService,
    private realClubCatalogService: RealClubCatalogService,
    private matchHistoryDataService: MatchHistoryDataService,
    private destroyRef: DestroyRef,
  ) {
    this.isLoading$ = this.loader.isLoading$;
    this.destroyRef.onDestroy(() => {
      this.forecastSubscription?.unsubscribe();
      this.insightsForecastSubscription?.unsubscribe();
      this.matchHistorySubscription?.unsubscribe();
    });
  }

  ngOnInit(): void {
    this.service.setUrlName(this.route.snapshot.url[0].path);
    this.realClubCatalogService.index$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: index => this.realClubIndex = index,
        error: error => logger.error('Не удалось загрузить справочник реальных клубов:', error),
      });
    this.route.queryParamMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(query => {
        const year = Number(query.get('year')) || 0;
        if (year !== this.requestedYear) this.loadCompetition();
        else if (this.consts?.yearStart === year) this.applyRoute();
      });
  }

  loadCompetition(): void {
    const yearParam = +this.route.snapshot.queryParams['year'] || 0;
    const competitionType = this.route.snapshot.url[0].path as CompetitionType;
    this.requestedYear = yearParam;
    this.competitionSubscription?.unsubscribe();
    this.matchHistorySubscription?.unsubscribe();
    this.insightsForecastSubscription?.unsubscribe();
    this.clearMatchCenter();
    this.loadError = false;

    this.competitionSubscription = this.competitionFacade.load(competitionType, yearParam)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: viewModel => {
          this.consts = viewModel.config;
          this.competitionType = viewModel.config.type;
          this.squads = viewModel.squads;
          this.lastTour = viewModel.lastTour;
          this.playersRatingArr = viewModel.playersRating;
          this.profilesDetails = viewModel.profilesDetails;
          this.leaguesRatings = viewModel.leaguesRatings;
          this.prizesToShow = viewModel.prizes;
          this.squadsDetails.next(viewModel.squadsDetails);
          this.sportPlayersByTour = viewModel.sportPlayersByTour;
          this.loadMatchHistory(viewModel);
          this.applyRoute(true);
        },
        error: err => {
          this.loadError = true;
          logger.error('Ошибка при получении данных:', err);
        },
      });
  }

  getMatchesForLeague(): void {
    this.currentLeagueMatches = [];

    if (!!this.consts.stages[this.activeTabs.tabId-1]) {
      const stageInfo = this.consts.stages[this.activeTabs.tabId-1];
      const leagueProfiles = stageInfo.leagues[this.activeTabs.confId].profiles;
      const matches = this.consts.matches;

      for (let i = stageInfo.firstTour - 1; i < stageInfo.lastTour; i++) {
        if (matches[i + 1])
          this.currentLeagueMatches.push(matches[i + 1].filter(match => {
            return leagueProfiles.includes(match.home) || leagueProfiles.includes(match.away);
          }));
      }
    }
  }

  private updateProfilesByStage(): void {
    this.unitedProfiles = this.chosenStage === 'common' ? [...this.profilesDetails]
      : this.profilesDetails.filter(profile => profile.leagues?.[this.chosenStage] === this.chosenLeague);
    this.unitedProfiles.sort(this.isShowUnitedTableByPoints && this.chosenStage === 'common'
      ? this.sortStandingsByFO.bind(this) : this.sortStandings.bind(this));
  }

  toggleUnitedRating(): void {
    this.isShowUnitedTableByPoints = !this.isShowUnitedTableByPoints;
    this.updateProfilesByStage();
  }

  setTabId(tabId: number): void {
    this.setQueryParam({ tabId, confId: 0, tourId: null, cupTourId: null });
  }

  setConfId(confId: number): void {
    this.setQueryParam({ confId });
  }

  setConfTabId(confTabId: number): void {
    this.setQueryParam({ confTabId });
  }

  setTourId(tourId: number): void {
    this.setQueryParam({ tourId });
  }

  setTourView(tourView: 'matches' | 'insights'): void {
    this.setQueryParam({ tourView });
  }

  setInsightsScope(insightsScope: 'league' | 'competition'): void {
    this.setQueryParam({ insightsScope });
  }

  setInsightsPeriod(insightsPeriod: 'tour' | 'season'): void {
    this.setQueryParam({ insightsPeriod });
  }

  setCupTourId(cupTourId: number): void {
    this.setQueryParam({ cupTourId, tourId: cupTourId });
  }

  setCupView(cupView: 'bracket' | 'rounds'): void {
    this.setQueryParam({ cupView });
  }

  private applyRoute(force = false): void {
    const query = this.route.snapshot.queryParamMap;
    const previous = this.activeTabs;
    const tabs = resolveCompetitionTabs(query, this.consts, this.lastTour);
    this.activeTabs = tabs;
    this.cupView = query.get('cupView') === 'rounds' ? 'rounds' : 'bracket';

    const leagueChanged = force || tabs.tabId !== previous.tabId || tabs.confId !== previous.confId;
    if (leagueChanged) {
      this.isShowUnitedTableByPoints = false;
      this.chosenStage = tabs.tabId === 1 ? 'apertura' : tabs.tabId === 2 ? 'clausura'
        : tabs.tabId === 100 ? 'common' : '';
      this.chosenLeague = this.consts.stages[tabs.tabId - 1]?.leagues[tabs.confId]?.name ?? '';
      this.updateProfilesByStage();
      this.getMatchesForLeague();
    }

    if (tabs.confTabId === 3 && tabs.tourView === 'insights') {
      if (leagueChanged || tabs.confTabId !== previous.confTabId || tabs.tourView !== previous.tourView
        || tabs.tourId !== previous.tourId || tabs.insightsScope !== previous.insightsScope
        || tabs.insightsPeriod !== previous.insightsPeriod) this.refreshTourInsights();
    } else {
      this.insightsForecastSubscription?.unsubscribe();
      this.tourInsights = null;
    }
    this.syncMatchCenterFromRoute();
  }

  private refreshTourInsights(): void {
    this.insightsForecastSubscription?.unsubscribe();
    const stage = this.consts?.stages[this.activeTabs.tabId - 1];
    const league = stage?.leagues[this.activeTabs.confId];
    if (!stage || !league) {
      this.tourInsights = null;
      return;
    }

    const relativeTourIndex = Math.max(0, this.activeTabs.tourId - 1);
    const tour = stage.firstTour + relativeTourIndex;
    const isCompetitionScope = this.activeTabs.insightsScope === 'competition';
    const isSeasonPeriod = this.activeTabs.insightsPeriod === 'season';
    const profileIds = isCompetitionScope
      ? [...new Set((isSeasonPeriod ? this.consts.stages : [stage]).flatMap(item =>
        item.leagues.flatMap(stageLeague => stageLeague.profiles),
      ))]
      : league.profiles;
    const tourNumbers = isSeasonPeriod
      ? this.getInsightsSeasonTours(isCompetitionScope, stage)
      : [tour];
    const tourData = tourNumbers.map(tourNumber => ({
      tour: tourNumber,
      matches: this.consts.matches[tourNumber] || [],
      sportPlayers: this.sportPlayersByTour[tourNumber] || [],
    }));
    const tournamentId = getTournamentCatalogId(
      this.consts.type,
      this.consts.yearStart,
      this.consts.yearEnd,
    );
    const calculate = (forecasts = new Map<number, Parameters<typeof calculateTourInsights>[0]['forecast']>()) =>
      calculateTourInsights({
        tournamentId,
        tour,
        lastTour: this.lastTour,
        period: this.activeTabs.insightsPeriod,
        scope: this.activeTabs.insightsScope,
        stageName: isSeasonPeriod && isCompetitionScope ? 'Все этапы' : stage.name,
        leagueName: isCompetitionScope ? 'Вся лига' : league.name,
        profileIds,
        matches: this.consts.matches[tour] || [],
        profiles: this.profilesDetails,
        sportPlayers: this.sportPlayersByTour[tour] || [],
        tourData: tourData.map(item => ({ ...item, forecast: forecasts.get(item.tour) })),
        drawGap: this.consts.drawGap || 0,
        capabilities: { playerScores: false, played: false },
      });

    this.tourInsights = calculate();
    const completedTours = tourNumbers.filter(tourNumber => tourNumber <= this.lastTour);
    if (!completedTours.length) return;
    this.insightsForecastSubscription = forkJoin(completedTours.map(tourNumber =>
      this.matchForecastService.loadTourSnapshot(tournamentId, tourNumber),
    )).subscribe(snapshots => {
      const forecasts = new Map<number, Parameters<typeof calculateTourInsights>[0]['forecast']>();
      snapshots.forEach((snapshot, index) => forecasts.set(completedTours[index], snapshot));
      this.tourInsights = calculate(forecasts);
    });
  }

  private getInsightsSeasonTours(
    isCompetitionScope: boolean,
    currentStage: SeasonCompetitionConfig['stages'][number],
  ): number[] {
    const stages = isCompetitionScope ? this.consts.stages : [currentStage];
    return [...new Set(stages.flatMap(stage =>
      Array.from(
        { length: Math.max(0, Math.min(stage.lastTour, this.lastTour) - stage.firstTour + 1) },
        (_, index) => stage.firstTour + index,
      ),
    ))].sort((left, right) => left - right);
  }

  sortStandings(a: IProfileDetails, b: IProfileDetails): number {
    return compareStandings(a, b, this.chosenStage);
  }

  sortStandingsByFO(a: IProfileDetails, b: IProfileDetails): number {
    return compareByFantasyScore(a, b);
  }

  getProfileRating(profileId: string): number | undefined {
    const profile = this.squadsDetails.value.find(x => x.id === profileId);
    return profile?.rating;
  }

  hasCupSchedule(): boolean {
    return Boolean(this.consts.cup?.matches.some(round => round.length > 0));
  }

  getSeasonPeriod(): string {
    return `${this.consts.yearStart}/${String(this.consts.yearEnd).slice(-2)}`;
  }

  openMatchCenter(selection: MatchCenterSelection): void {
    this.showMatchCenter(selection);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: matchCenterQuery(selection),
      queryParamsHandling: 'merge',
    });
  }

  private showMatchCenter(selection: MatchCenterSelection): void {
    if (this.matchSelectionKey(this.selectedMatch) === this.matchSelectionKey(selection)) return;

    this.selectedMatch = selection;
    this.selectedSportPlayers = this.sportPlayersByTour[selection.tour]
      || this.sportPlayersByTour[this.lastTour]
      || [];
    this.matchForecast = null;
    this.forecastLoading = true;
    this.forecastSubscription?.unsubscribe();
    const tourInfo = this.squads.data.tours[selection.tour];
    const matchStatus = resolveMatchCenterStatus({
      tour: selection.tour,
      lastTour: this.lastTour,
      tourStartsAt: tourInfo?.start,
      tourEndsAt: tourInfo?.end,
      homeScore: selection.match.home_score,
      awayScore: selection.match.away_score,
    });
    this.forecastSubscription = this.matchForecastService.resolve({
      tournamentId: getTournamentCatalogId(
        this.consts.type,
        this.consts.yearStart,
        this.consts.yearEnd,
      ),
      selection,
      profiles: this.profilesDetails,
      drawGap: this.consts.drawGap || 0,
      matchStatus,
    }).subscribe({
      next: forecast => {
        this.matchForecast = forecast;
        this.forecastLoading = false;
      },
      error: error => {
        logger.error('Не удалось загрузить прогноз матча:', error);
        this.matchForecast = {
          state: 'unavailable',
          message: 'Котировки временно недоступны. Составы команд можно посмотреть ниже.',
        };
        this.forecastLoading = false;
      },
    });
  }

  closeMatchCenter(): void {
    this.clearMatchCenter();
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: Object.fromEntries(MATCH_CENTER_QUERY_KEYS.map(key => [key, null])),
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  private clearMatchCenter(): void {
    this.forecastSubscription?.unsubscribe();
    this.selectedMatch = null;
    this.matchForecast = null;
    this.forecastLoading = false;
  }

  private syncMatchCenterFromRoute(): void {
    if (!this.consts) return;

    const query = this.route.snapshot.queryParamMap;
    const cupMatches = this.consts.cup
      ? this.getCupMatchesByTour(this.consts.cup)
      : {};
    const matches = this.activeTabs.tabId === 5 ? cupMatches : this.consts.matches;
    const selection = resolveMatchCenterQuery(matches, {
      matchTour: query.get('matchTour'),
      matchHome: query.get('matchHome'),
      matchAway: query.get('matchAway'),
    });
    if (selection) {
      this.showMatchCenter(selection);
    } else if (this.selectedMatch) {
      this.clearMatchCenter();
    }
  }

  private getCupMatchesByTour(cup: NonNullable<SeasonCompetitionConfig['cup']>): Record<number, CompetitionMatch[]> {
    const bracket = buildCupBracketViewModel(cup);
    return Object.fromEntries(cup.matchesTours.map((tour, index) => {
      const bracketMatches = bracket.rounds[index]?.nodes.flatMap(node => node.match ? [node.match] : []) || [];
      return [tour, bracketMatches.length ? bracketMatches : cup.matches[index]];
    }));
  }

  private matchSelectionKey(selection: MatchCenterSelection | null): string {
    return selection
      ? `${selection.tour}:${selection.match.home}:${selection.match.away}`
      : '';
  }

  private loadMatchHistory(viewModel: Parameters<MatchHistoryDataService['load']>[0]): void {
    this.matchHistorySubscription?.unsubscribe();
    this.matchHistoryIndex = null;
    this.matchHistoryLoading = true;
    this.matchHistorySubscription = this.matchHistoryDataService.load(viewModel).subscribe({
      next: index => {
        this.matchHistoryIndex = index;
        this.matchHistoryLoading = false;
      },
      error: error => {
        logger.error('Не удалось собрать межтурнирную историю личных встреч:', error);
        this.matchHistoryLoading = false;
      },
    });
  }

  private setQueryParam(newParam: Params): void {
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: newParam,
      queryParamsHandling: 'merge',
      replaceUrl: true
    });
  }

}
