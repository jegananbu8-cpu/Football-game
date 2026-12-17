import { FormationId, FormationSlot, PlayerData, PlayerRole, TeamData } from '../types/game';

export const FORMATIONS: Record<FormationId, FormationSlot[]> = {
  '4-3-3': [
    { label: 'GK', role: 'GK', x: 0, z: 0.04 },
    { label: 'LB', role: 'DEF', x: -0.72, z: 0.24 },
    { label: 'LCB', role: 'DEF', x: -0.26, z: 0.21 },
    { label: 'RCB', role: 'DEF', x: 0.26, z: 0.21 },
    { label: 'RB', role: 'DEF', x: 0.72, z: 0.24 },
    { label: 'LCM', role: 'MID', x: -0.45, z: 0.50 },
    { label: 'CDM', role: 'MID', x: 0, z: 0.42 },
    { label: 'RCM', role: 'MID', x: 0.45, z: 0.50 },
    { label: 'LW', role: 'FWD', x: -0.62, z: 0.78 },
    { label: 'ST', role: 'FWD', x: 0, z: 0.85 },
    { label: 'RW', role: 'FWD', x: 0.62, z: 0.78 },
  ],
  '4-4-2': [
    { label: 'GK', role: 'GK', x: 0, z: 0.04 },
    { label: 'LB', role: 'DEF', x: -0.72, z: 0.23 },
    { label: 'LCB', role: 'DEF', x: -0.25, z: 0.20 },
    { label: 'RCB', role: 'DEF', x: 0.25, z: 0.20 },
    { label: 'RB', role: 'DEF', x: 0.72, z: 0.23 },
    { label: 'LM', role: 'MID', x: -0.70, z: 0.52 },
    { label: 'LCM', role: 'MID', x: -0.24, z: 0.48 },
    { label: 'RCM', role: 'MID', x: 0.24, z: 0.48 },
    { label: 'RM', role: 'MID', x: 0.70, z: 0.52 },
    { label: 'LST', role: 'FWD', x: -0.24, z: 0.82 },
    { label: 'RST', role: 'FWD', x: 0.24, z: 0.82 },
  ],
  '3-5-2': [
    { label: 'GK', role: 'GK', x: 0, z: 0.04 },
    { label: 'LCB', role: 'DEF', x: -0.48, z: 0.22 },
    { label: 'CB', role: 'DEF', x: 0, z: 0.19 },
    { label: 'RCB', role: 'DEF', x: 0.48, z: 0.22 },
    { label: 'LWB', role: 'MID', x: -0.76, z: 0.50 },
    { label: 'LCM', role: 'MID', x: -0.30, z: 0.46 },
    { label: 'CAM', role: 'MID', x: 0, z: 0.62 },
    { label: 'RCM', role: 'MID', x: 0.30, z: 0.46 },
    { label: 'RWB', role: 'MID', x: 0.76, z: 0.50 },
    { label: 'LST', role: 'FWD', x: -0.25, z: 0.83 },
    { label: 'RST', role: 'FWD', x: 0.25, z: 0.83 },
  ],
  '4-2-3-1': [
    { label: 'GK', role: 'GK', x: 0, z: 0.04 },
    { label: 'LB', role: 'DEF', x: -0.72, z: 0.24 },
    { label: 'LCB', role: 'DEF', x: -0.25, z: 0.20 },
    { label: 'RCB', role: 'DEF', x: 0.25, z: 0.20 },
    { label: 'RB', role: 'DEF', x: 0.72, z: 0.24 },
    { label: 'LDM', role: 'MID', x: -0.28, z: 0.42 },
    { label: 'RDM', role: 'MID', x: 0.28, z: 0.42 },
    { label: 'LAM', role: 'MID', x: -0.60, z: 0.66 },
    { label: 'CAM', role: 'MID', x: 0, z: 0.64 },
    { label: 'RAM', role: 'MID', x: 0.60, z: 0.66 },
    { label: 'ST', role: 'FWD', x: 0, z: 0.86 },
  ],
  '5-3-2': [
    { label: 'GK', role: 'GK', x: 0, z: 0.04 },
    { label: 'LWB', role: 'DEF', x: -0.78, z: 0.28 },
    { label: 'LCB', role: 'DEF', x: -0.40, z: 0.20 },
    { label: 'CB', role: 'DEF', x: 0, z: 0.18 },
    { label: 'RCB', role: 'DEF', x: 0.40, z: 0.20 },
    { label: 'RWB', role: 'DEF', x: 0.78, z: 0.28 },
    { label: 'LCM', role: 'MID', x: -0.42, z: 0.50 },
    { label: 'CM', role: 'MID', x: 0, z: 0.46 },
    { label: 'RCM', role: 'MID', x: 0.42, z: 0.50 },
    { label: 'LST', role: 'FWD', x: -0.24, z: 0.82 },
    { label: 'RST', role: 'FWD', x: 0.24, z: 0.82 },
  ],
};

const SKINS = ['#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
const HAIRS = ['#1e1b18', '#3b2f2f', '#5c4033', '#b8860b', '#111827'];

function makePlayer(
  teamId: string,
  idx: number,
  name: string,
  number: number,
  role: PlayerRole,
  boost: number
): PlayerData {
  const clamp = (n: number) => Math.max(48, Math.min(96, Math.round(n)));
  const variance = ((idx * 17 + teamId.charCodeAt(0) * 7) % 9) - 4;

  const base =
    role === 'GK'
      ? { speed: 62, shooting: 48, passing: 72, dribbling: 58, defence: 86, stamina: 80 }
      : role === 'DEF'
        ? { speed: 74, shooting: 58, passing: 73, dribbling: 68, defence: 85, stamina: 82 }
        : role === 'MID'
          ? { speed: 78, shooting: 74, passing: 85, dribbling: 82, defence: 72, stamina: 86 }
          : { speed: 86, shooting: 86, passing: 75, dribbling: 85, defence: 54, stamina: 81 };

  return {
    id: `${teamId}_p${idx}`,
    name,
    number,
    role,
    skinColor: SKINS[(idx + teamId.length) % SKINS.length],
    hairColor: HAIRS[(idx * 3 + teamId.charCodeAt(1)) % HAIRS.length],
    attributes: {
      speed: clamp(base.speed + boost + variance),
      shooting: clamp(base.shooting + boost - variance * 0.5),
      passing: clamp(base.passing + boost + variance * 0.6),
      dribbling: clamp(base.dribbling + boost + variance * 0.4),
      defence: clamp(base.defence + boost - variance * 0.4),
      stamina: clamp(base.stamina + boost * 0.5),
    },
  };
}

export const TEAMS: TeamData[] = [
  {
    id: 'apex_united',
    name: 'Apex United',
    shortName: 'APX',
    city: 'London',
    primaryColor: '#059669',
    secondaryColor: '#0f172a',
    accentColor: '#34d399',
    gkColor: '#f59e0b',
    defaultFormation: '4-3-3',
    defaultCaptainId: 'apex_united_p9',
    rating: 86,
    players: [
      makePlayer('apex_united', 0, 'L. Vance', 1, 'GK', 4),
      makePlayer('apex_united', 1, 'K. Walker-Reid', 3, 'DEF', 3),
      makePlayer('apex_united', 2, 'M. Sterling', 4, 'DEF', 5),
      makePlayer('apex_united', 3, 'R. Costa', 5, 'DEF', 4),
      makePlayer('apex_united', 4, 'T. Bennett', 2, 'DEF', 3),
      makePlayer('apex_united', 5, 'J. Thorne', 8, 'MID', 5),
      makePlayer('apex_united', 6, 'D. Navarro', 6, 'MID', 4),
      makePlayer('apex_united', 7, 'E. Moreau', 10, 'MID', 6),
      makePlayer('apex_united', 8, 'C. Silva', 11, 'FWD', 4),
      makePlayer('apex_united', 9, 'M. Kane-Bell', 9, 'FWD', 6),
      makePlayer('apex_united', 10, 'S. Alverez', 7, 'FWD', 5),
    ],
  },
  {
    id: 'crimson_dynamo',
    name: 'Crimson Dynamo',
    shortName: 'CRM',
    city: 'Madrid',
    primaryColor: '#dc2626',
    secondaryColor: '#ffffff',
    accentColor: '#fca5a5',
    gkColor: '#06b6d4',
    defaultFormation: '4-2-3-1',
    defaultCaptainId: 'crimson_dynamo_p7',
    rating: 87,
    players: [
      makePlayer('crimson_dynamo', 0, 'I. Volkov', 1, 'GK', 5),
      makePlayer('crimson_dynamo', 1, 'A. Mendoza', 3, 'DEF', 4),
      makePlayer('crimson_dynamo', 2, 'P. Ramos', 4, 'DEF', 6),
      makePlayer('crimson_dynamo', 3, 'L. Fernandez', 5, 'DEF', 4),
      makePlayer('crimson_dynamo', 4, 'H. Ruiz', 2, 'DEF', 4),
      makePlayer('crimson_dynamo', 5, 'F. Casillas', 6, 'MID', 5),
      makePlayer('crimson_dynamo', 6, 'G. Kovacs', 8, 'MID', 5),
      makePlayer('crimson_dynamo', 7, 'R. Valdes', 10, 'MID', 7),
      makePlayer('crimson_dynamo', 8, 'N. Serrano', 11, 'MID', 4),
      makePlayer('crimson_dynamo', 9, 'D. Morales', 7, 'FWD', 6),
      makePlayer('crimson_dynamo', 10, 'V. Torrez', 9, 'FWD', 6),
    ],
  },
  {
    id: 'azure_vanguard',
    name: 'Azure Vanguard',
    shortName: 'AZR',
    city: 'Milan',
    primaryColor: '#2563eb',
    secondaryColor: '#0f172a',
    accentColor: '#60a5fa',
    gkColor: '#ec4899',
    defaultFormation: '4-4-2',
    defaultCaptainId: 'azure_vanguard_p2',
    rating: 85,
    players: [
      makePlayer('azure_vanguard', 0, 'G. Conti', 1, 'GK', 5),
      makePlayer('azure_vanguard', 1, 'F. Rossi', 3, 'DEF', 4),
      makePlayer('azure_vanguard', 2, 'L. Maldoro', 4, 'DEF', 7),
      makePlayer('azure_vanguard', 3, 'M. Bellini', 5, 'DEF', 4),
      makePlayer('azure_vanguard', 4, 'C. Bianchi', 2, 'DEF', 3),
      makePlayer('azure_vanguard', 5, 'A. Lombardi', 11, 'MID', 4),
      makePlayer('azure_vanguard', 6, 'S. Verri', 8, 'MID', 5),
      makePlayer('azure_vanguard', 7, 'P. Santoro', 6, 'MID', 4),
      makePlayer('azure_vanguard', 8, 'T. Romano', 7, 'MID', 4),
      makePlayer('azure_vanguard', 9, 'E. Esposito', 9, 'FWD', 5),
      makePlayer('azure_vanguard', 10, 'D. Marchetti', 19, 'FWD', 5),
    ],
  },
  {
    id: 'solaris_athletic',
    name: 'Solaris Athletic',
    shortName: 'SOL',
    city: 'Munich',
    primaryColor: '#d97706',
    secondaryColor: '#1e293b',
    accentColor: '#fbbf24',
    gkColor: '#10b981',
    defaultFormation: '3-5-2',
    defaultCaptainId: 'solaris_athletic_p6',
    rating: 84,
    players: [
      makePlayer('solaris_athletic', 0, 'K. Becker', 1, 'GK', 4),
      makePlayer('solaris_athletic', 1, 'J. Brandt', 4, 'DEF', 4),
      makePlayer('solaris_athletic', 2, 'M. Kruger', 5, 'DEF', 5),
      makePlayer('solaris_athletic', 3, 'S. Weber', 3, 'DEF', 3),
      makePlayer('solaris_athletic', 4, 'L. Hoffman', 11, 'MID', 4),
      makePlayer('solaris_athletic', 5, 'T. Richter', 6, 'MID', 4),
      makePlayer('solaris_athletic', 6, 'F. Muller-Kai', 10, 'MID', 6),
      makePlayer('solaris_athletic', 7, 'B. Vogel', 8, 'MID', 4),
      makePlayer('solaris_athletic', 8, 'P. Hartmann', 7, 'MID', 4),
      makePlayer('solaris_athletic', 9, 'N. Wagner', 9, 'FWD', 5),
      makePlayer('solaris_athletic', 10, 'O. Weiss', 18, 'FWD', 4),
    ],
  },
  {
    id: 'verdant_fc',
    name: 'Verdant Sporting',
    shortName: 'VRD',
    city: 'Lisbon',
    primaryColor: '#16a34a',
    secondaryColor: '#f8fafc',
    accentColor: '#86efac',
    gkColor: '#7c3aed',
    defaultFormation: '4-3-3',
    defaultCaptainId: 'verdant_fc_p5',
    rating: 82,
    players: [
      makePlayer('verdant_fc', 0, 'R. Oliveira', 1, 'GK', 2),
      makePlayer('verdant_fc', 1, 'T. Mendes', 3, 'DEF', 2),
      makePlayer('verdant_fc', 2, 'D. Pereira', 4, 'DEF', 3),
      makePlayer('verdant_fc', 3, 'G. Carvalho', 5, 'DEF', 2),
      makePlayer('verdant_fc', 4, 'B. Soares', 2, 'DEF', 2),
      makePlayer('verdant_fc', 5, 'J. Neves-Rio', 8, 'MID', 4),
      makePlayer('verdant_fc', 6, 'A. Teixeira', 6, 'MID', 3),
      makePlayer('verdant_fc', 7, 'M. Ferreira', 10, 'MID', 4),
      makePlayer('verdant_fc', 8, 'L. Almeida', 11, 'FWD', 3),
      makePlayer('verdant_fc', 9, 'P. Monteiro', 9, 'FWD', 4),
      makePlayer('verdant_fc', 10, 'H. Baptista', 7, 'FWD', 3),
    ],
  },
  {
    id: 'obsidian_crown',
    name: 'Obsidian Crown',
    shortName: 'OBS',
    city: 'Paris',
    primaryColor: '#334155',
    secondaryColor: '#eab308',
    accentColor: '#fde047',
    gkColor: '#ef4444',
    defaultFormation: '4-2-3-1',
    defaultCaptainId: 'obsidian_crown_p10',
    rating: 85,
    players: [
      makePlayer('obsidian_crown', 0, 'H. Laurent', 1, 'GK', 4),
      makePlayer('obsidian_crown', 1, 'T. Dubois', 3, 'DEF', 4),
      makePlayer('obsidian_crown', 2, 'K. Girard', 4, 'DEF', 5),
      makePlayer('obsidian_crown', 3, 'B. Lefevre', 5, 'DEF', 4),
      makePlayer('obsidian_crown', 4, 'N. Mercier', 2, 'DEF', 3),
      makePlayer('obsidian_crown', 5, 'A. Chevalier', 6, 'MID', 4),
      makePlayer('obsidian_crown', 6, 'Y. Garnier', 8, 'MID', 5),
      makePlayer('obsidian_crown', 7, 'M. Dupuis', 11, 'MID', 5),
      makePlayer('obsidian_crown', 8, 'C. Faure', 10, 'MID', 5),
      makePlayer('obsidian_crown', 9, 'S. Roussel', 7, 'FWD', 4),
      makePlayer('obsidian_crown', 10, 'K. Beaumont', 9, 'FWD', 7),
    ],
  },
  {
    id: 'nordic_aurora',
    name: 'Nordic Aurora',
    shortName: 'NRD',
    city: 'Stockholm',
    primaryColor: '#0284c7',
    secondaryColor: '#e2e8f0',
    accentColor: '#7dd3fc',
    gkColor: '#f97316',
    defaultFormation: '5-3-2',
    defaultCaptainId: 'nordic_aurora_p3',
    rating: 81,
    players: [
      makePlayer('nordic_aurora', 0, 'E. Lindqvist', 1, 'GK', 3),
      makePlayer('nordic_aurora', 1, 'O. Bergstrom', 3, 'DEF', 2),
      makePlayer('nordic_aurora', 2, 'F. Holm', 4, 'DEF', 3),
      makePlayer('nordic_aurora', 3, 'A. Nystrom', 5, 'DEF', 4),
      makePlayer('nordic_aurora', 4, 'V. Ek', 6, 'DEF', 2),
      makePlayer('nordic_aurora', 5, 'S. Lindholm', 2, 'DEF', 2),
      makePlayer('nordic_aurora', 6, 'K. Forsberg', 8, 'MID', 3),
      makePlayer('nordic_aurora', 7, 'L. Engstrom', 10, 'MID', 3),
      makePlayer('nordic_aurora', 8, 'J. Sandberg', 7, 'MID', 2),
      makePlayer('nordic_aurora', 9, 'M. Soderberg', 9, 'FWD', 4),
      makePlayer('nordic_aurora', 10, 'H. Nyqvist', 11, 'FWD', 3),
    ],
  },
  {
    id: 'ironclad_albion',
    name: 'Ironclad Albion',
    shortName: 'IRN',
    city: 'Manchester',
    primaryColor: '#7c3aed',
    secondaryColor: '#0f172a',
    accentColor: '#c4b5fd',
    gkColor: '#22c55e',
    defaultFormation: '4-4-2',
    defaultCaptainId: 'ironclad_albion_p6',
    rating: 83,
    players: [
      makePlayer('ironclad_albion', 0, 'C. Foster', 1, 'GK', 3),
      makePlayer('ironclad_albion', 1, 'J. Gallagher', 3, 'DEF', 3),
      makePlayer('ironclad_albion', 2, 'D. Maguire', 4, 'DEF', 4),
      makePlayer('ironclad_albion', 3, 'B. Dawson', 5, 'DEF', 3),
      makePlayer('ironclad_albion', 4, 'R. Pritchard', 2, 'DEF', 3),
      makePlayer('ironclad_albion', 5, 'T. Fletcher', 11, 'MID', 3),
      makePlayer('ironclad_albion', 6, 'W. Henderson', 8, 'MID', 5),
      makePlayer('ironclad_albion', 7, 'O. Bradshaw', 6, 'MID', 3),
      makePlayer('ironclad_albion', 8, 'A. Knowles', 7, 'MID', 3),
      makePlayer('ironclad_albion', 9, 'G. Whitaker', 9, 'FWD', 4),
      makePlayer('ironclad_albion', 10, 'L. Ashworth', 10, 'FWD', 4),
    ],
  },
];

export function getTeamById(id: string): TeamData {
  return TEAMS.find((t) => t.id === id) || TEAMS[0];
}

/**
 * Assigns each of the 11 squad players to the best-matching formation slot.
 */
export function assignPlayersToFormation(
  players: PlayerData[],
  formation: FormationId
): { player: PlayerData; slot: FormationSlot }[] {
  const slots = FORMATIONS[formation];
  const remaining = [...players];
  const assignments: { player: PlayerData; slot: FormationSlot }[] = new Array(slots.length);

  // First pass: exact role matches
  slots.forEach((slot, i) => {
    const idx = remaining.findIndex((p) => p.role === slot.role);
    if (idx !== -1) {
      assignments[i] = { player: remaining[idx], slot };
      remaining.splice(idx, 1);
    }
  });

  // Second pass: fill any remaining slots
  slots.forEach((slot, i) => {
    if (!assignments[i] && remaining.length > 0) {
      assignments[i] = { player: remaining.shift()!, slot };
    }
  });

  return assignments;
}
