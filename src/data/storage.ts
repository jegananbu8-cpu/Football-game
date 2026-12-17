import { CareerState, GameSettings, PlayerProfile, TournamentState } from '../types/game';

const KEYS = {
  SETTINGS: 'ufc_settings_v1',
  PROFILE: 'ufc_profile_v1',
  TOURNAMENT: 'ufc_tournament_v1',
  CAREER: 'ufc_career_v1',
};

export const DEFAULT_SETTINGS: GameSettings = {
  difficulty: 'medium',
  matchMinutes: 3,
  cameraMode: 'broadcast',
  muted: false,
  masterVolume: 0.75,
  sfxVolume: 0.85,
  crowdVolume: 0.6,
  commentaryVoice: true,
  showTouchControls: 'auto',
};

export const DEFAULT_PROFILE: PlayerProfile = {
  managerName: 'Manager One',
  matchesPlayed: 0,
  wins: 0,
  draws: 0,
  losses: 0,
  goalsScored: 0,
  goalsConceded: 0,
  tournamentsWon: 0,
  penaltiesWon: 0,
  history: [],
};

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(KEYS.SETTINGS);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: GameSettings) {
  try {
    localStorage.setItem(KEYS.SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadProfile(): PlayerProfile {
  try {
    const raw = localStorage.getItem(KEYS.PROFILE);
    if (!raw) return DEFAULT_PROFILE;
    return { ...DEFAULT_PROFILE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_PROFILE;
  }
}

export function saveProfile(profile: PlayerProfile) {
  try {
    localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadTournament(): TournamentState | null {
  try {
    const raw = localStorage.getItem(KEYS.TOURNAMENT);
    return raw ? (JSON.parse(raw) as TournamentState) : null;
  } catch {
    return null;
  }
}

export function saveTournament(t: TournamentState | null) {
  try {
    if (!t) localStorage.removeItem(KEYS.TOURNAMENT);
    else localStorage.setItem(KEYS.TOURNAMENT, JSON.stringify(t));
  } catch {
    // ignore
  }
}

export function loadCareer(): CareerState | null {
  try {
    const raw = localStorage.getItem(KEYS.CAREER);
    return raw ? (JSON.parse(raw) as CareerState) : null;
  } catch {
    return null;
  }
}

export function saveCareer(c: CareerState | null) {
  try {
    if (!c) localStorage.removeItem(KEYS.CAREER);
    else localStorage.setItem(KEYS.CAREER, JSON.stringify(c));
  } catch {
    // ignore
  }
}
