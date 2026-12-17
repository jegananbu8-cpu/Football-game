export type GameScreen =
  | 'menu'
  | 'team_select'
  | 'tournament'
  | 'career'
  | 'settings'
  | 'profile'
  | 'match';

export type GameMode =
  | 'quick_match'
  | 'tournament'
  | 'career_match'
  | 'penalty_shootout'
  | 'practice';

export type Difficulty = 'easy' | 'medium' | 'hard';

export type CameraMode = 'broadcast' | 'action' | 'end_to_end';

export type FormationId = '4-3-3' | '4-4-2' | '3-5-2' | '4-2-3-1' | '5-3-2';

export type PlayerRole = 'GK' | 'DEF' | 'MID' | 'FWD';

export interface PlayerAttributes {
  speed: number;     // 40-99
  shooting: number;  // 40-99
  passing: number;   // 40-99
  dribbling: number; // 40-99
  defence: number;   // 40-99
  stamina: number;   // 40-99
}

export interface PlayerData {
  id: string;
  name: string;
  number: number;
  role: PlayerRole;
  skinColor: string;
  hairColor: string;
  attributes: PlayerAttributes;
  marketValue?: number; // in millions e.g. 12.5
  age?: number;
}

export interface TeamData {
  id: string;
  name: string;
  shortName: string;
  city: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  gkColor: string;
  defaultFormation: FormationId;
  defaultCaptainId: string;
  rating: number;
  players: PlayerData[];
}

export interface FormationSlot {
  label: string;
  role: PlayerRole;
  /** Normalized pitch position: x in [-1, 1] (width), z in [0, 1] (own goal=0 to halfway=0.95) */
  x: number;
  z: number;
}

export type MatchPhase =
  | 'menu_idle'
  | 'kickoff'
  | 'playing'
  | 'goal_celebration'
  | 'set_piece'
  | 'half_time'
  | 'full_time'
  | 'paused'
  | 'penalty_aim'
  | 'penalty_flight'
  | 'penalty_result'
  | 'practice';

export type SetPieceType = 'throw_in' | 'corner' | 'goal_kick' | 'free_kick';

export type PracticeDrill = 'free_play' | 'shooting' | 'passing' | 'dribbling';

export type CommentaryCategory =
  | 'kickoff'
  | 'goal'
  | 'save'
  | 'post'
  | 'foul'
  | 'card'
  | 'set_piece'
  | 'shot'
  | 'halftime'
  | 'fulltime'
  | 'tackle';

export interface CommentaryItem {
  id: string;
  minute: number;
  category: CommentaryCategory;
  headline: string;
  text: string;
  timestamp: number;
}

export interface TeamMatchStats {
  goals: number;
  shots: number;
  shotsOnTarget: number;
  passesAttempted: number;
  passesCompleted: number;
  tackles: number;
  fouls: number;
  yellowCards: number;
  redCards: number;
  corners: number;
  possessionTime: number;
}

export interface MatchHudState {
  phase: MatchPhase;
  mode: GameMode;
  half: 1 | 2;
  elapsedSeconds: number;
  halfDurationSeconds: number;
  homeScore: number;
  awayScore: number;
  homeStats: TeamMatchStats;
  awayStats: TeamMatchStats;
  controlledPlayerName: string;
  controlledPlayerNumber: number;
  controlledPlayerRole: PlayerRole;
  controlledPlayerStamina: number;
  shotPower: number;
  bannerTitle: string | null;
  bannerSubtitle: string | null;
  setPieceLabel: string | null;
  commentary: CommentaryItem | null;
  penaltyState: {
    round: number;
    turn: 'home' | 'away';
    homeResults: ('goal' | 'miss' | 'pending')[];
    awayResults: ('goal' | 'miss' | 'pending')[];
    homeScore: number;
    awayScore: number;
    instruction: string;
    aimX: number;
  } | null;
  practiceDrill: PracticeDrill;
  practiceScore: number;
  practiceStreak: number;
}

export interface GameSettings {
  difficulty: Difficulty;
  matchMinutes: 2 | 3 | 5;
  cameraMode: CameraMode;
  muted: boolean;
  masterVolume: number; // 0..1
  sfxVolume: number;    // 0..1
  crowdVolume: number;  // 0..1
  commentaryVoice: boolean;
  showTouchControls: 'auto' | 'always' | 'off';
}

export interface MatchHistoryRecord {
  id: string;
  date: string;
  mode: GameMode;
  homeTeamId: string;
  homeTeamName: string;
  awayTeamId: string;
  awayTeamName: string;
  homeScore: number;
  awayScore: number;
  result: 'win' | 'draw' | 'loss';
  possessionPct: number;
  shotsOnTarget: number;
  passAccuracyPct: number;
  difficulty: Difficulty;
}

export interface PlayerProfile {
  managerName: string;
  matchesPlayed: number;
  wins: number;
  draws: number;
  losses: number;
  goalsScored: number;
  goalsConceded: number;
  tournamentsWon: number;
  penaltiesWon: number;
  history: MatchHistoryRecord[];
}

export interface TournamentMatch {
  id: string;
  round: 'quarter' | 'semi' | 'final';
  homeTeamId: string | null;
  awayTeamId: string | null;
  homeScore: number | null;
  awayScore: number | null;
  winnerId: string | null;
}

export interface TournamentState {
  active: boolean;
  userTeamId: string;
  currentRound: 'quarter' | 'semi' | 'final' | 'complete';
  championTeamId: string | null;
  matches: TournamentMatch[];
}

export interface CareerStanding {
  teamId: string;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
}

export interface CareerFixture {
  id: string;
  matchday: number;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number | null;
  awayScore: number | null;
  played: boolean;
}

export interface CareerState {
  active: boolean;
  season: number;
  clubTeamId: string;
  budget: number; // in € Millions (e.g., 45.0)
  transferWindowOpen: boolean;
  squad: PlayerData[];
  marketPool: PlayerData[];
  captainId: string;
  formation: FormationId;
  standings: CareerStanding[];
  fixtures: CareerFixture[];
  currentMatchday: number;
  trainingCredits: number;
  seasonHistory: {
    season: number;
    position: number;
    points: number;
    championTeamId: string;
    prizeMoney: number;
  }[];
  ledger: {
    id: string;
    season: number;
    label: string;
    amount: number; // positive income, negative spend
  }[];
}

