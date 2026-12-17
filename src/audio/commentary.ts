import { CommentaryCategory, CommentaryItem } from '../types/game';
import { soundEngine } from './soundEngine';

interface CommentaryContext {
  minute: number;
  playerName?: string;
  teamName?: string;
  opponentName?: string;
  homeScore?: number;
  awayScore?: number;
  detail?: string;
}

const TEMPLATES: Record<CommentaryCategory, { headline: string; lines: string[] }[]> = {
  kickoff: [
    {
      headline: 'KICK-OFF',
      lines: [
        'The referee blows the whistle and we are underway under the floodlights!',
        'Match underway! Both sides look sharp as {team} get us started.',
      ],
    },
  ],
  goal: [
    {
      headline: 'GOAL!',
      lines: [
        'GOAL! {player} buries it into the net for {team}! The stadium erupts!',
        'WHAT A STRIKE! {player} fires past the keeper — {team} celebrate in front of the stands!',
        'CLINICAL FINISH! {player} makes no mistake and {team} find the breakthrough!',
      ],
    },
  ],
  save: [
    {
      headline: 'DRAMATIC SAVE',
      lines: [
        'UNBELIEVABLE SAVE! {player} stretches full-length to tip it away from danger!',
        'WHAT A STOP! {player} denies a certain goal with a lightning reflex parry!',
        'BRAVE GOALKEEPING! {player} gets across the line and claws it clear!',
      ],
    },
  ],
  post: [
    {
      headline: 'OFF THE WOODWORK',
      lines: [
        'CLANG! Off the woodwork! {player} came inches away from a sensational goal!',
        'IT RATTLES THE FRAME! The crossbar denies {team} in dramatic fashion!',
      ],
    },
  ],
  foul: [
    {
      headline: 'FREE KICK AWARDED',
      lines: [
        'Whistle goes! Late challenge by {player} — free kick awarded to {team}.',
        'Referee spots the infringement on {player}. Set piece coming up.',
      ],
    },
  ],
  card: [
    {
      headline: 'DISCIPLINARY ACTION',
      lines: [
        '{detail} shown to {player}! The referee keeps firm control of this contest.',
        'Into the book goes {player} — {detail} after a mistimed challenge!',
      ],
    },
  ],
  set_piece: [
    {
      headline: 'SET PIECE',
      lines: [
        '{detail} for {team}. Players jostling for position.',
        'Play restarts with a {detail} to {team}.',
      ],
    },
  ],
  shot: [
    {
      headline: 'CLOSE EFFORT',
      lines: [
        '{player} unleashes a fierce drive that whistles just wide of the upright!',
        'Ambitious strike from {player} — {team} are building real pressure.',
      ],
    },
  ],
  tackle: [
    {
      headline: 'CRUCIAL INTERCEPTION',
      lines: [
        'Clean, well-timed challenge by {player} to win possession back for {team}!',
        '{player} reads the danger and snaps into a vital tackle.',
      ],
    },
  ],
  halftime: [
    {
      headline: 'HALF-TIME WHISTLE',
      lines: [
        'The referee calls time on the first half! Score stands at {score}.',
        'Half-time under the stadium lights — everything still to play for at {score}.',
      ],
    },
  ],
  fulltime: [
    {
      headline: 'FULL-TIME',
      lines: [
        'THREE WHISTLES! Full-time and it finishes {score}!',
        'All over! What a contest under the floodlights — final score {score}.',
      ],
    },
  ],
};

export function createCommentary(
  category: CommentaryCategory,
  ctx: CommentaryContext,
  enableVoice: boolean
): CommentaryItem {
  const bucket = TEMPLATES[category][0];
  const raw = bucket.lines[Math.floor(Math.random() * bucket.lines.length)];
  const scoreStr = `${ctx.homeScore ?? 0}-${ctx.awayScore ?? 0}`;

  const text = raw
    .replaceAll('{player}', ctx.playerName || 'the striker')
    .replaceAll('{team}', ctx.teamName || 'the attacking side')
    .replaceAll('{opponent}', ctx.opponentName || 'the opposition')
    .replaceAll('{detail}', ctx.detail || 'Caution')
    .replaceAll('{score}', scoreStr);

  const excitement =
    category === 'goal'
      ? 'goal'
      : category === 'save' || category === 'post' || category === 'card' || category === 'fulltime'
        ? 'high'
        : 'calm';

  soundEngine.speakCommentary(text, excitement, enableVoice);

  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    minute: Math.max(1, Math.min(90, ctx.minute)),
    category,
    headline: ctx.detail && category === 'card' ? ctx.detail.toUpperCase() : bucket.headline,
    text,
    timestamp: Date.now(),
  };
}
