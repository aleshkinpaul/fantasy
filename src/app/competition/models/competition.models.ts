export type CompetitionType = 'spain' | 'champions-league' | 'world-cup';

export interface LocalProfile {
  id: string;
  name: string;
  nick: string;
  teamName?: string;
  url: string;
  logo: string;
  sex?: number;
}

export interface FantasyTour {
  number: string;
  start: string;
  end: string;
  max?: string | number;
  med?: string | number;
  min?: string | number;
}

export interface FantasyTourResult {
  total_score: string;
  tour_score: string;
  total_place: string;
  tour_place: string;
}

export interface FantasyRoster {
  id: string;
  captain_id: string;
  vice_captain_id: string;
  team_cost?: number;
  total_score?: string;
  players_stat?: Record<string, FantasyRosterPlayerMatchStat[]> | [];
  players: { base: string[]; bench: string[] };
}

export interface FantasyRosterPlayerMatchStat {
  active_match: 0 | 1;
  in_start_list: 0 | 1;
  from_reserve: 0 | 1;
  was_replaced: 0 | 1;
  full_match: 0 | 1;
  '60min_match': 0 | 1;
  match_time: number;
  goals: number;
  assists: number;
  fantasy_assists: number;
  red_cards: number;
  yellow_cards: number;
  clean_sheet: number;
  penalty_saves: number;
  shot_saves: number;
  penalty_missed: number;
  goal_against: number;
  penalty_force: number;
  ball_recovery: number;
  own_goals: number;
  penalty_conceded: number;
}

export interface FantasyTeam {
  id: string;
  title: string;
  results_by_tour: Record<string, FantasyTourResult>;
  rosters_by_tour: Record<string, FantasyRoster>;
  rating?: number;
}

export interface FantasyParticipant {
  id: string;
  name: string;
  logo: string;
  team: FantasyTeam;
}

export interface FantasyH2HMatch {
  home_player: string;
  away_player: string;
  home_score: string;
  away_score: string;
}

export interface FantasyFullInfoResponse {
  result: number;
  data: {
    id: string;
    title: string;
    fantasy_tournament_name: string;
    season: string;
    tours: Record<string, FantasyTour>;
    players: Record<string, FantasyParticipant>;
    matches: Record<string, FantasyH2HMatch[]>;
  };
}

export interface SportPlayerTourStat { score: number; match_time: number }

export interface SportPlayer {
  id: string;
  name: string;
  amplua_id: string;
  team_id: string;
  cost: number;
  stat_by_tours: Record<string, SportPlayerTourStat>;
}

export interface FantasyTourStatsResponse {
  result: number;
  data: {
    tournament: { id: string; title: string; season: string };
    players: Record<string, SportPlayer>;
  };
}

export interface CompetitionMatch {
  home: string;
  away: string;
  type?: 'up' | 'down';
  home_score?: number;
  away_score?: number;
  result?: 0 | 1 | 2;
  decidingTour?: number;
  replayTour?: number;
  decidedBy?: CupMatchDecision;
  homeTieBreak?: CupTieBreakValues;
  awayTieBreak?: CupTieBreakValues;
}

export type CupMatchDecision =
  | 'fo'
  | 'captain'
  | 'top-non-captain'
  | 'starting-players'
  | 'bench'
  | 'replay-required';

export interface CupTieBreakValues {
  captain: number;
  topNonCaptain: number;
  startingPlayers: number;
  bench: number;
}

export interface CompetitionLeague {
  name: string;
  profiles: string[];
}

export interface CompetitionStage {
  name: string;
  teamsCount?: number;
  firstTour: number;
  lastTour: number;
  qualifiedPlaces?: number;
  leagues: CompetitionLeague[];
}

export interface CompetitionCup {
  name?: string;
  matchesTours: number[];
  matchesToursNames?: string[];
  matches: CompetitionMatch[][];
  bracketFormat?: 'double-elimination-48-v1';
  draw?: CompetitionCupDraw;
  tieBreak?: CompetitionCupTieBreak;
  prizes?: unknown[];
}

export interface CompetitionCupDrawRankingEntry {
  place: number;
  profileId: string;
  teamName: string;
  participantName: string;
  points: number;
  diffFo: number;
  fo: number;
}

export interface CompetitionCupSeedAssignment {
  seededProfileId: string;
  qualificationMatch: number;
}

export interface CompetitionCupDraw {
  capturedAt: string;
  standingsThroughTour: number;
  ranking: CompetitionCupDrawRankingEntry[];
  seededProfileIds: string[];
  qualificationProfileIds: string[];
  qualificationPairs: CompetitionMatch[];
  seededAssignments: CompetitionCupSeedAssignment[];
}

export interface CompetitionCupTieBreak {
  criteria: Array<'captain' | 'top-non-captain' | 'starting-players' | 'bench'>;
  replay: 'next-tour';
}

export interface CompetitionPrizeConfig {
  id: number;
  name?: string;
  icon?: string;
  author?: string;
  condition?: string;
  reward?: string;
  isFinalStage?: boolean;
  isActivity?: boolean;
  isManual?: boolean;
  isPlaceholder?: boolean;
  allowAuthorParticipation?: boolean;
  excluded?: string[];
  defaultNomineesArr?: string[];
  nomineesArr?: unknown[];
  activeLeaders?: unknown[];
  state?: number;
  infoOnTour?: number;
  isSecret?: boolean;
  isShowAll?: boolean;
  calculationInfo?: string;
  [key: string]: unknown;
}

export interface CompetitionPrizeReference {
  key: string;
  overrides?: {
    id?: never;
    allowAuthorParticipation?: boolean;
    excluded?: string[];
    [key: string]: unknown;
  };
}

export interface SpecialPlayerRules {
  forbiddenTeamIds: string[];
  forbiddenPlayerIds: string[];
  worldCupForbiddenPlayerIds: string[];
  portugueseTeamId: string;
  larinPlayerId: string;
}

export interface SpainPrizeRules {
  guestProfileIds: string[];
  extraWinnerIds: string[];
  specialGuestId?: string;
  frequentPlayerId?: string;
  frequentCaptainId?: string;
  randomPrizeIndex?: number;
  placeReferenceProfileIds?: {
    prize2?: string;
    prize3?: string;
    prize10?: string;
  };
  turtleTargetProfileId?: string;
  martinPlayerIds?: string[];
  firstHundredEligibleTours?: number[];
}

export interface SubstitutionRules {
  defaultLimit: number;
  limitsByTourIndex: Record<string, number>;
}

export interface PrizeMetricRules {
  maxLosingDifferenceFirstTour: number;
}

export interface CompetitionRuntimeRules {
  playerStats: SpecialPlayerRules;
  spainPrizes?: SpainPrizeRules;
  prizeMetrics: PrizeMetricRules;
  substitutions: Partial<Record<CompetitionType, SubstitutionRules>>;
}

export interface SeasonCompetitionConfig {
  id: string;
  type: CompetitionType;
  typeId: string;
  catalogTournamentIds?: string[];
  yearStart: number;
  yearEnd: number;
  squad_link: string;
  squad_link_2?: string;
  tour_link: string;
  tour_link_2?: string;
  /** Competition tour numbers kept in the calendar but absent from the source API. */
  cancelledTours?: number[];
  /**
   * Describes where runtime data comes from. Archived competitions are read
   * exclusively from the immutable local snapshot; the API links above stay
   * in the file as recovery provenance.
   */
  dataSource?: CompetitionDataSource;
  special_pos?: number | null;
  drawGap?: number;
  rulesId?: string;
  format_img_link?: string;
  profiles: string[];
  drawPots?: string[][];
  matches: Record<string, CompetitionMatch[]>;
  stages: CompetitionStage[];
  prizes: CompetitionPrizeConfig[];
  prizeRefs?: CompetitionPrizeReference[];
  cup?: CompetitionCup;
}

export interface CompetitionDataSource {
  lifecycle: 'live' | 'archived';
  snapshot?: {
    manifestUrl: string;
    viewUrl: string;
    schemaVersion: number;
  };
}

export interface CompetitionSnapshotManifest {
  schemaVersion: number;
  datasetId: string;
  catalogTournamentIds: string[];
  generatedAt: string;
  calculatorVersion: string;
  source: {
    fullInfo: string[];
    tourStats: string[];
  };
  files: Record<string, string>;
  counts: {
    profiles: number;
    tours: number;
    matches: number;
  };
}

export interface CompetitionSnapshotProfile extends LocalProfile {
  [key: string]: unknown;
}

export interface CompetitionSnapshotSquad {
  id: string;
  profileId: string;
  [key: string]: unknown;
}

export interface CompetitionSnapshotPrize {
  nomineeIds: string[];
  activeLeaderIds: string[];
  [key: string]: unknown;
}

/** Serializable, reference-free representation of CompetitionViewModel. */
export interface CompetitionSnapshotView {
  schemaVersion: number;
  datasetId: string;
  config: SeasonCompetitionConfig;
  squads: FantasyFullInfoResponse;
  profiles: CompetitionSnapshotProfile[];
  leagueProfileIds: Record<string, string[]>;
  squadDetails: CompetitionSnapshotSquad[];
  playersRating: number[];
  prizes: CompetitionSnapshotPrize[];
  lastTour: number;
  sportPlayersByTour: Record<string, SportPlayer[]>;
}

export interface SeasonCompetitionFile {
  status?: 'draft' | 'published';
  config: SeasonCompetitionConfig;
  profiles: LocalProfile[];
}

export interface CompetitionScoresData {
  profiles: LocalProfile[];
  config: SeasonCompetitionConfig;
  squads: FantasyFullInfoResponse;
  squads2?: FantasyFullInfoResponse;
}

export interface LoadedCompetitionData extends CompetitionScoresData {
  latestPlayerStats: FantasyTourStatsResponse[];
  playerStatsByTour: FantasyTourStatsResponse[];
}

export type CompetitionLoadResult<T = LoadedCompetitionData> =
  | { kind: 'live'; data: T }
  | { kind: 'snapshot'; snapshot: CompetitionSnapshotView };
