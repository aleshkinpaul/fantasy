import { convertToParamMap } from '@angular/router';
import { resolveCompetitionTabs } from './competition-tabs';

describe('shared competition links', () => {
  const stages = [
    { name: 'Apertura', firstTour: 1, lastTour: 15, leagues: [{ name: 'A', profiles: [] }] },
    { name: 'Clausura', firstTour: 16, lastTour: 38, leagues: [
      { name: 'Primera', profiles: [] }, { name: 'Segunda', profiles: [] },
    ] },
  ];

  it('restores a schedule in either division and resolves tours relative to the stage', () => {
    for (const confId of [0, 1]) {
      const query = convertToParamMap({ tabId: '2', confId: String(confId), confTabId: '2' });
      expect(resolveCompetitionTabs(query, { stages }, 19)).toEqual(jasmine.objectContaining({
        tabId: 2, confId, confTabId: 2, tourId: 4,
      }));
    }
  });

  it('recovers when a bookmarked stage or division is absent from the season', () => {
    const query = convertToParamMap({ tabId: '2', confId: '12', confTabId: '4', tourId: '-1' });
    expect(resolveCompetitionTabs(query, { stages: stages.slice(0, 1) }, 9)).toEqual(jasmine.objectContaining({
      tabId: 1, confId: 0, confTabId: 4, tourId: 9,
    }));
  });
});
