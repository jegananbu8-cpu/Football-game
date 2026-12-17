import { CareerFixture, CareerStanding, CareerState, PlayerData, PlayerRole } from '../types/game';
import { TEAMS, getTeamById } from './teams';

export function calculatePlayerValue(player: PlayerData): number {
  const a = player.attributes;
  const ovr =
    player.role === 'GK'
      ? a.defence * 0.48 + a.passing * 0.2 + a.speed * 0.16 + a.stamina * 0.16
      : player.role === 'DEF'
        ? a.defence * 0.4 + a.speed * 0.2 + a.passing * 0.15 + a.stamina * 0.15 + a.dribbling * 0.1
        : player.role === 'MID'
          ? a.passing * 0.3 + a.dribbling * 0.25 + a.stamina * 0.15 + a.shooting * 0.15 + a.defence * 0.15
          : a.shooting * 0.35 + a.speed * 0.25 + a.dribbling * 0.25 + a.passing * 0.15;

  const base = Math.pow(Math.max(1, (ovr - 58) / 10), 1.85) * 4.2 + 2.5;
  return Math.round(base * 10) / 10;
}

export function calculatePlayerOvr(player: PlayerData): number {
  const a = player.attributes;
  if (player.role === 'GK') {
    return Math.round(a.defence * 0.5 + a.passing * 0.2 + a.speed * 0.15 + a.stamina * 0.15);
  }
  if (player.role === 'DEF') {
    return Math.round(a.defence * 0.4 + a.speed * 0.2 + a.passing * 0.18 + a.stamina * 0.12 + a.dribbling * 0.1);
  }
  if (player.role === 'MID') {
    return Math.round(a.passing * 0.3 + a.dribbling * 0.25 + a.shooting * 0.15 + a.defence * 0.15 + a.stamina * 0.15);
  }
  return Math.round(a.shooting * 0.35 + a.speed * 0.25 + a.dribbling * 0.25 + a.passing * 0.15);
}

const MARKET_NAMES: { name: string; role: PlayerRole; ovrBoost: number; age: number }[] = [
  { name: 'L. Lindholm', role: 'FWD', ovrBoost: 6, age: 23 },
  { name: 'M. Diallo', role: 'MID', ovrBoost: 5, age: 22 },
  { name: 'K. Takahashi', role: 'MID', ovrBoost: 4, age: 24 },
  { name: 'R. Alvarez', role: 'FWD', ovrBoost: 7, age: 25 },
  { name: 'S. Koulibaly', role: 'DEF', ovrBoost: 6, age: 26 },
  { name: 'E. Holmberg', role: 'GK', ovrBoost: 5, age: 27 },
  { name: 'T. Zinchenko', role: 'DEF', ovrBoost: 4, age: 24 },
  { name: 'D. Osimhen', role: 'FWD', ovrBoost: 8, age: 24 },
  { name: 'A. Camavinga-Sol', role: 'MID', ovrBoost: 6, age: 21 },
  { name: 'N. Barella-V', role: 'MID', ovrBoost: 7, age: 26 },
  { name: 'J. Gvardiol-K', role: 'DEF', ovrBoost: 7, age: 22 },
  { name: 'P. Kobel-M', role: 'GK', ovrBoost: 6, age: 25 },
];

const SKINS = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
const HAIRS = ['#1e1b18', '#3b2f2f', '#5c4033', '#b8860b', '#111827'];

export function generateTransferMarket(season: number): PlayerData[] {
  return MARKET_NAMES.map((entry, idx) => {
    const clamp = (v: number) => Math.max(55, Math.min(96, Math.round(v)));
    const b = entry.ovrBoost + Math.min(4, season - 1);
    const attrs =
      entry.role === 'GK'
        ? { speed: clamp(64 + b), shooting: clamp(50), passing: clamp(75 + b), dribbling: clamp(60 + b), defence: clamp(86 + b), stamina: clamp(82 + b) }
        : entry.role === 'DEF'
          ? { speed: clamp(77 + b), shooting: clamp(60 + b), passing: clamp(76 + b), dribbling: clamp(71 + b), defence: clamp(85 + b), stamina: clamp(84 + b) }
          : entry.role === 'MID'
            ? { speed: clamp(80 + b), shooting: clamp(76 + b), passing: clamp(86 + b), dribbling: clamp(84 + b), defence: clamp(73 + b), stamina: clamp(87 + b) }
            : { speed: clamp(87 + b), shooting: clamp(86 + b), passing: clamp(77 + b), dribbling: clamp(86 + b), defence: clamp(56), stamina: clamp(82 + b) };

    const p: PlayerData = {
      id: `mkt_s${season}_${idx}`,
      name: entry.name,
      number: 12 + idx,
      role: entry.role,
      skinColor: SKINS[idx % SKINS.length],
      hairColor: HAIRS[(idx * 2) % HAIRS.length],
      age: entry.age,
      attributes: attrs,
    };
    p.marketValue = calculatePlayerValue(p);
    return p;
  });
}

export function generateSeasonFixtures(teamIds: string[]): CareerFixture[] {
  // Single round-robin schedule for 8 teams (7 matchdays, 4 matches per matchday)
  const ids = [...teamIds];
  const n = ids.length;
  const fixtures: CareerFixture[] = [];

  for (let round = 0; round < n - 1; round++) {
    for (let i = 0; i < n / 2; i++) {
      const t1 = ids[i];
      const t2 = ids[n - 1 - i];
      const swap = (round + i) % 2 === 1;
      fixtures.push({
        id: `md${round + 1}_${i}`,
        matchday: round + 1,
        homeTeamId: swap ? t2 : t1,
        awayTeamId: swap ? t1 : t2,
        homeScore: null,
        awayScore: null,
        played: false,
      });
    }
    // Rotate keeping first element fixed
    const last = ids.pop()!;
    ids.splice(1, 0, last);
  }

  return fixtures;
}

export function createNewCareer(clubTeamId: string): CareerState {
  const team = getTeamById(clubTeamId);
  const squad = team.players.map((p, idx) => ({
    ...p,
    age: 21 + ((idx * 3) % 9),
    attributes: { ...p.attributes },
    marketValue: calculatePlayerValue(p),
  }));

  const standings: CareerStanding[] = TEAMS.map((t) => ({
    teamId: t.id,
    played: 0,
    won: 0,
    drawn: 0,
    lost: 0,
    gf: 0,
    ga: 0,
    points: 0,
  }));

  return {
    active: true,
    season: 1,
    clubTeamId,
    budget: 42.0,
    transferWindowOpen: true,
    squad,
    marketPool: generateTransferMarket(1),
    captainId: team.defaultCaptainId,
    formation: team.defaultFormation,
    standings,
    fixtures: generateSeasonFixtures(TEAMS.map((t) => t.id)),
    currentMatchday: 1,
    trainingCredits: 3,
    seasonHistory: [],
    ledger: [
      {
        id: 'init_budget',
        season: 1,
        label: 'Season 1 Board Transfer Allocation',
        amount: 42.0,
      },
    ],
  };
}

export function sortCareerStandings(standings: CareerStanding[]): CareerStanding[] {
  return [...standings].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.gf - a.ga;
    const gdB = b.gf - b.ga;
    if (gdB !== gdA) return gdB - gdA;
    if (b.gf !== a.gf) return b.gf - a.gf;
    return a.teamId.localeCompare(b.teamId);
  });
}
