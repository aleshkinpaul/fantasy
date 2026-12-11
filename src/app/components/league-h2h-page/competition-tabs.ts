import { ParamMap } from '@angular/router';
import { resolveActualCupRoundIndex } from '../../competition/domain/cup-bracket';
import { SeasonCompetitionConfig } from '../../competition/models/competition.models';
import { IActiveCompetitionTabs } from '../../models/domain';

function readIndex(value: string | null, min: number, max: number, fallback: number): number {
  const index = Number(value);
  return value !== null && Number.isInteger(index) && index >= min && index <= max ? index : fallback;
}

export function resolveCompetitionTabs(
  query: ParamMap,
  config: Pick<SeasonCompetitionConfig, 'stages' | 'cup'>,
  lastTour: number,
): IActiveCompetitionTabs {
  const requested = Number(query.get('tabId'));
  const tabs = [1, 3, 4, 100];
  if (config.stages[1]) tabs.push(2);
  if (config.cup) tabs.push(5);
  const tabId = tabs.includes(requested) ? requested : 1;
  const stage = config.stages[tabId - 1];
  const tourCount = stage ? stage.lastTour - stage.firstTour + 1 : lastTour;
  const latestTour = stage ? Math.min(tourCount, Math.max(1, lastTour - stage.firstTour + 1)) : lastTour;
  const cup = config.cup;
  const cupTourId = cup ? readIndex(
    (tabId === 5 ? query.get('tourId') : null) ?? query.get('cupTourId'),
    1, cup.matches.length, Math.max(1, resolveActualCupRoundIndex(cup.matchesTours, lastTour) + 1),
  ) : 1;

  return {
    tabId,
    confId: readIndex(query.get('confId'), 0, (stage?.leagues.length ?? 0) - 1, 0),
    confTabId: readIndex(query.get('confTabId'), 1, 4, 1),
    tourId: tabId === 5 ? cupTourId : readIndex(query.get('tourId'), 1, tourCount, latestTour),
    cupTourId,
    tourView: query.get('tourView') === 'insights' ? 'insights' : 'matches',
    insightsScope: query.get('insightsScope') === 'competition' ? 'competition' : 'league',
    insightsPeriod: query.get('insightsPeriod') === 'season' ? 'season' : 'tour',
  };
}
