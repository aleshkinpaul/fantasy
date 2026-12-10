import { buildLeagueRatings, compareStandings } from './standings-calculator';

const stage = 'clausura';

describe('H2H standings', () => {
  it('keeps points, fantasy-point difference and fantasy points ahead of rating', () => {
    const higherRating = profile('higher-rating', 18, 12, 300, 9);
    const lowerRating = [
      profile('more-points', 19, 0, 250, 1),
      profile('better-difference', 18, 13, 250, 1),
      profile('more-fantasy-points', 18, 12, 301, 1),
    ];

    for (const betterResult of lowerRating) {
      expect(compareStandings(betterResult, higherRating, stage)).toBeLessThan(0);
    }
  });

  it('gives the higher-rated team the higher place when the league statistics are equal', () => {
    const lower = profile('lower', 18, 12, 300, 4);
    const higher = profile('higher', 18, 12, 300, 8);

    const standings = buildLeagueRatings([lower, higher], [{
      name: 'Clausura',
      teamsCount: 2,
      firstTour: 16,
      lastTour: 38,
      leagues: [{ name: 'Primera', profiles: [lower.id, higher.id] }],
    }]);

    expect(standings['Primera'].map(team => team.id)).toEqual([higher.id, lower.id]);
    expect(standings['Primera'].map(team => team.place_in_league?.['Primera'])).toEqual([1, 2]);
  });

  it('places a valid zero rating above a missing one and keeps equal ratings tied', () => {
    const unrated = profile('unrated', 18, 12, 300);
    const rated = profile('rated', 18, 12, 300, 0);
    const equal = profile('equal', 18, 12, 300, 0);

    expect(compareStandings(rated, unrated, stage)).toBeLessThan(0);
    expect(compareStandings(rated, equal, stage)).toBe(0);
  });
});

function profile(id: string, points: number, difference: number, fantasyPoints: number, rating?: number) {
  return {
    id,
    score: fantasyPoints,
    team: { rating },
    results: {
      points: { [stage]: points },
      diff_fo: { [stage]: difference },
      fo: { [stage]: fantasyPoints },
    },
  };
}
