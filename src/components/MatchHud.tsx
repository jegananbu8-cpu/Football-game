import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import {
  GameSettings,
  MatchHudState,
  PracticeDrill,
  TeamData,
} from '../types/game';

interface MatchHudProps {
  hud: MatchHudState;
  homeTeam: TeamData;
  awayTeam: TeamData;
  settings: GameSettings;
  onPause: () => void;
  onResume: () => void;
  onResumeSecondHalf: () => void;
  onRestart: () => void;
  onQuitToMenu: () => void;
  onToggleMute: () => void;
  onJoystickMove: (x: number, y: number) => void;
  onSprintChange: (active: boolean) => void;
  onShootPress: () => void;
  onShootRelease: () => void;
  onPass: () => void;
  onSwitchPlayer: () => void;
  onPenaltyDive: (dir: -1 | 0 | 1) => void;
  onPracticeDrillChange: (drill: PracticeDrill) => void;
  onPracticeReset: () => void;
}

function formatClock(seconds: number, halfDuration: number): string {
  const totalGameSeconds = halfDuration * 2;
  const matchMinute = totalGameSeconds > 0 ? Math.floor((seconds / totalGameSeconds) * 90) : 0;
  const clampedMin = Math.min(90, Math.max(0, matchMinute));
  const remSec = Math.floor((seconds % 60));
  return `${String(clampedMin).padStart(2, '0')}:${String(remSec).padStart(2, '0')}`;
}

export const MatchHud: React.FC<MatchHudProps> = ({
  hud,
  homeTeam,
  awayTeam,
  settings,
  onPause,
  onResume,
  onResumeSecondHalf,
  onRestart,
  onQuitToMenu,
  onToggleMute,
  onJoystickMove,
  onSprintChange,
  onShootPress,
  onShootRelease,
  onPass,
  onSwitchPlayer,
  onPenaltyDive,
  onPracticeDrillChange,
  onPracticeReset,
}) => {
  const [isTouchDevice, setIsTouchDevice] = useState(false);
  const [joyKnob, setJoyKnob] = useState({ x: 0, y: 0 });
  const joyBaseRef = useRef<HTMLDivElement | null>(null);
  const joyPointerId = useRef<number | null>(null);

  useEffect(() => {
    const checkTouch = () => {
      const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 900;
      setIsTouchDevice(hasTouch);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  const showTouch =
    settings.showTouchControls === 'always' ||
    (settings.showTouchControls === 'auto' && isTouchDevice);

  const handleJoyPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    joyPointerId.current = e.pointerId;
    updateJoyFromClient(e.clientX, e.clientY);
  };

  const handleJoyPointerMove = (e: React.PointerEvent) => {
    if (joyPointerId.current !== e.pointerId) return;
    updateJoyFromClient(e.clientX, e.clientY);
  };

  const handleJoyPointerUp = (e: React.PointerEvent) => {
    if (joyPointerId.current !== e.pointerId) return;
    joyPointerId.current = null;
    setJoyKnob({ x: 0, y: 0 });
    onJoystickMove(0, 0);
  };

  const updateJoyFromClient = (clientX: number, clientY: number) => {
    const el = joyBaseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.4;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setJoyKnob({ x: dx, y: dy });
    onJoystickMove(dx / maxR, dy / maxR);
  };

  const totalPoss = hud.homeStats.possessionTime + hud.awayStats.possessionTime;
  const homePossPct = totalPoss > 0.5 ? Math.round((hud.homeStats.possessionTime / totalPoss) * 100) : 50;
  const awayPossPct = 100 - homePossPct;

  const homePassAcc =
    hud.homeStats.passesAttempted > 0
      ? Math.round((hud.homeStats.passesCompleted / hud.homeStats.passesAttempted) * 100)
      : 0;
  const awayPassAcc =
    hud.awayStats.passesAttempted > 0
      ? Math.round((hud.awayStats.passesCompleted / hud.awayStats.passesAttempted) * 100)
      : 0;

  const isOverlayOpen =
    hud.phase === 'paused' || hud.phase === 'half_time' || hud.phase === 'full_time';

  const showCommentary =
    hud.commentary && Date.now() - hud.commentary.timestamp < 5500 && !isOverlayOpen;

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 sm:p-5">
      {/* TOP HUD BAR */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-Left: Practice Controls or Spacer */}
        <div className="pointer-events-auto min-w-[40px] flex items-center gap-2">
          {hud.mode === 'practice' && (
            <div className="flex flex-wrap items-center gap-1 bg-[#0b1322]/92 border border-slate-800 rounded-lg p-1">
              {(['free_play', 'shooting', 'passing', 'dribbling'] as PracticeDrill[]).map((d) => (
                <button
                  key={d}
                  onClick={() => {
                    soundEngine.playButtonClick();
                    onPracticeDrillChange(d);
                  }}
                  className={`px-2.5 py-1 rounded text-xs font-bold capitalize cursor-pointer ${
                    hud.practiceDrill === d
                      ? 'bg-emerald-500 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {d.replace('_', ' ')}
                </button>
              ))}
              <button
                onClick={() => {
                  soundEngine.playButtonClick();
                  onPracticeReset();
                }}
                className="px-2 py-1 rounded text-xs font-semibold text-amber-400 hover:bg-slate-800 cursor-pointer flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>
          )}
        </div>

        {/* Top-Center: Broadcast Scoreboard */}
        <div className="mx-auto flex flex-col items-center gap-2 pointer-events-auto">
          <div className="flex items-center bg-[#0b1322]/95 border border-slate-700/80 rounded-xl overflow-hidden shadow-xl">
            <div className="flex items-center gap-2.5 px-3 sm:px-4 py-2">
              <span
                className="w-3 h-6 rounded-sm shrink-0"
                style={{ backgroundColor: homeTeam.primaryColor }}
              />
              <span className="font-display font-extrabold text-lg sm:text-xl text-white tracking-wide">
                {homeTeam.shortName}
              </span>
            </div>

            <div className="px-3 sm:px-4 py-1.5 bg-slate-950 flex items-center gap-2.5 border-x border-slate-800">
              <span className="font-display font-extrabold text-2xl sm:text-3xl text-emerald-400 tabular-nums leading-none">
                {hud.homeScore}
              </span>
              <span className="text-slate-600 font-bold">-</span>
              <span className="font-display font-extrabold text-2xl sm:text-3xl text-white tabular-nums leading-none">
                {hud.awayScore}
              </span>
            </div>

            <div className="flex items-center gap-2.5 px-3 sm:px-4 py-2">
              <span className="font-display font-extrabold text-lg sm:text-xl text-white tracking-wide">
                {awayTeam.shortName}
              </span>
              <span
                className="w-3 h-6 rounded-sm shrink-0"
                style={{ backgroundColor: awayTeam.primaryColor }}
              />
            </div>

            {hud.mode !== 'practice' && hud.mode !== 'penalty_shootout' && (
              <div className="px-3 py-2 bg-emerald-500 text-slate-950 font-mono-tabular font-bold text-xs sm:text-sm flex items-center gap-1.5">
                <span>H{hud.half}</span>
                <span>{formatClock(hud.elapsedSeconds, hud.halfDurationSeconds)}</span>
              </div>
            )}

            {hud.mode === 'practice' && (
              <div className="px-3 py-2 bg-amber-400 text-slate-950 font-mono-tabular font-bold text-xs sm:text-sm">
                PTS {hud.practiceScore} · x{hud.practiceStreak}
              </div>
            )}

            {hud.mode === 'penalty_shootout' && hud.penaltyState && (
              <div className="px-3 py-2 bg-sky-400 text-slate-950 font-mono-tabular font-bold text-xs sm:text-sm">
                RD {hud.penaltyState.round}
              </div>
            )}
          </div>

          {/* Dynamic Real-Time Commentary Banner */}
          {showCommentary && hud.commentary && (
            <div
              className={`max-w-xl px-4 py-2 rounded-lg border flex items-center gap-3 shadow-lg transition-all duration-200 ${
                hud.commentary.category === 'goal'
                  ? 'bg-emerald-950/95 border-emerald-400 text-white'
                  : hud.commentary.category === 'card' || hud.commentary.category === 'foul'
                    ? 'bg-amber-950/95 border-amber-400 text-amber-50'
                    : 'bg-[#0b1322]/94 border-slate-700 text-slate-100'
              }`}
            >
              <Mic className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="text-xs sm:text-sm leading-snug">
                <span className="font-mono-tabular font-bold text-emerald-400 mr-2">
                  {hud.commentary.minute}&apos;
                </span>
                <span className="font-display font-bold tracking-wide uppercase text-amber-300 mr-2">
                  {hud.commentary.headline}
                </span>
                <span className="text-slate-100">{hud.commentary.text}</span>
              </div>
            </div>
          )}
        </div>

        {/* Top-Right: Mute & Pause */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            onClick={() => {
              soundEngine.playButtonClick();
              onToggleMute();
            }}
            aria-label={settings.muted ? 'Unmute' : 'Mute'}
            className="p-2.5 rounded-lg bg-[#0b1322]/95 border border-slate-700/80 text-slate-200 hover:text-white cursor-pointer"
          >
            {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>

          <button
            onClick={() => {
              soundEngine.playButtonClick();
              onPause();
            }}
            aria-label="Pause match"
            className="p-2.5 rounded-lg bg-[#0b1322]/95 border border-slate-700/80 text-slate-200 hover:text-white cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* CENTER EVENT BANNER (Goal / Set Piece / Card / Penalty Scorecard) */}
      <div className="my-auto flex flex-col items-center justify-center gap-3">
        {hud.bannerTitle && !isOverlayOpen && (
          <div className="px-7 py-3.5 rounded-xl bg-[#070d18]/95 border border-emerald-500/70 text-center shadow-2xl">
            <div className="font-display font-extrabold text-3xl sm:text-5xl text-emerald-400 tracking-wider leading-none">
              {hud.bannerTitle}
            </div>
            {hud.bannerSubtitle && (
              <div className="text-xs sm:text-sm font-semibold text-white mt-1.5">
                {hud.bannerSubtitle}
              </div>
            )}
          </div>
        )}

        {/* Penalty Shootout Scorecard & Controls */}
        {hud.mode === 'penalty_shootout' && hud.penaltyState && !isOverlayOpen && (
          <div className="pointer-events-auto bg-[#0b1322]/95 border border-slate-700 rounded-xl px-5 py-3 flex flex-col items-center gap-2.5">
            <div className="flex items-center gap-6 text-xs">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-white w-9">{homeTeam.shortName}</span>
                {hud.penaltyState.homeResults.map((r, i) => (
                  <span
                    key={i}
                    className={`w-4 h-4 rounded-full border ${
                      r === 'goal'
                        ? 'bg-emerald-500 border-emerald-400'
                        : r === 'miss'
                          ? 'bg-rose-500 border-rose-400'
                          : 'bg-slate-800 border-slate-600'
                    }`}
                  />
                ))}
              </div>
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-white w-9">{awayTeam.shortName}</span>
                {hud.penaltyState.awayResults.map((r, i) => (
                  <span
                    key={i}
                    className={`w-4 h-4 rounded-full border ${
                      r === 'goal'
                        ? 'bg-emerald-500 border-emerald-400'
                        : r === 'miss'
                          ? 'bg-rose-500 border-rose-400'
                          : 'bg-slate-800 border-slate-600'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="text-xs font-semibold text-amber-300">
              {hud.penaltyState.instruction}
            </div>

            {hud.penaltyState.turn === 'away' && hud.phase === 'penalty_aim' && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => onPenaltyDive(-1)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-xs font-bold text-white cursor-pointer"
                >
                  Dive Left (A)
                </button>
                <button
                  onClick={() => onPenaltyDive(0)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-xs font-bold text-white cursor-pointer"
                >
                  Stay Center (W)
                </button>
                <button
                  onClick={() => onPenaltyDive(1)}
                  className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-xs font-bold text-white cursor-pointer"
                >
                  Dive Right (D)
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* BOTTOM HUD AREA */}
      <div className="flex items-end justify-between gap-4">
        {/* Bottom-Left: Controlled Player + Shot Power OR Virtual Joystick */}
        <div className="flex items-end gap-3">
          {showTouch && !isOverlayOpen && (
            <div
              ref={joyBaseRef}
              onPointerDown={handleJoyPointerDown}
              onPointerMove={handleJoyPointerMove}
              onPointerUp={handleJoyPointerUp}
              onPointerCancel={handleJoyPointerUp}
              className="pointer-events-auto relative w-28 h-28 rounded-full bg-[#0b1322]/85 border-2 border-slate-600/80 touch-none flex items-center justify-center"
            >
              <div
                className="w-12 h-12 rounded-full bg-emerald-500/90 border-2 border-white shadow-lg"
                style={{
                  transform: `translate(${joyKnob.x}px, ${joyKnob.y}px)`,
                }}
              />
            </div>
          )}

          <div className="bg-[#0b1322]/95 border border-slate-800 rounded-xl px-4 py-2.5 min-w-[205px]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono-tabular font-bold text-sm text-emerald-400">
                  #{hud.controlledPlayerNumber}
                </span>
                <span className="font-display font-bold text-lg text-white truncate">
                  {hud.controlledPlayerName}
                </span>
              </div>
              <span className="text-[11px] font-bold text-slate-400">
                {hud.controlledPlayerRole}
              </span>
            </div>

            <div className="mt-1.5 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-400 w-8">STM</span>
                <div className="flex-1 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 rounded-full"
                    style={{ width: `${Math.round(hud.controlledPlayerStamina)}%` }}
                  />
                </div>
              </div>

              {hud.shotPower > 0.02 && (
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold text-amber-400 w-8">PWR</span>
                  <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-400 via-amber-400 to-rose-500"
                      style={{ width: `${Math.round(hud.shotPower * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Bottom-Center Desktop Controls Legend */}
        {!showTouch && (
          <div className="hidden lg:flex items-center gap-4 px-4 py-2 rounded-lg bg-[#0b1322]/90 border border-slate-800 text-xs text-slate-300">
            <span><strong className="text-white">WASD/Arrows</strong> Move</span>
            <span><strong className="text-white">Space</strong> Shoot / Tackle</span>
            <span><strong className="text-white">J</strong> Pass</span>
            <span><strong className="text-white">K</strong> Sprint</span>
            <span><strong className="text-white">L</strong> Switch</span>
          </div>
        )}

        {/* Bottom-Right: Touch Action Buttons */}
        {showTouch && !isOverlayOpen ? (
          <div className="pointer-events-auto grid grid-cols-2 gap-2">
            <button
              onPointerDown={() => onSprintChange(true)}
              onPointerUp={() => onSprintChange(false)}
              onPointerCancel={() => onSprintChange(false)}
              className="w-14 h-14 rounded-full bg-slate-800/95 border border-slate-600 text-xs font-bold text-white active:bg-amber-500 active:text-slate-950 touch-none"
            >
              SPRINT
            </button>
            <button
              onClick={onSwitchPlayer}
              className="w-14 h-14 rounded-full bg-slate-800/95 border border-slate-600 text-xs font-bold text-white active:bg-sky-400 active:text-slate-950 touch-none"
            >
              SWITCH
            </button>
            <button
              onClick={onPass}
              className="w-14 h-14 rounded-full bg-sky-500 border border-white/40 text-xs font-extrabold text-slate-950 active:scale-95 touch-none"
            >
              PASS
            </button>
            <button
              onPointerDown={onShootPress}
              onPointerUp={onShootRelease}
              onPointerCancel={onShootRelease}
              className="w-14 h-14 rounded-full bg-emerald-500 border border-white/50 text-xs font-extrabold text-slate-950 active:scale-95 touch-none"
            >
              SHOOT
            </button>
          </div>
        ) : (
          <div className="hidden sm:block text-xs text-slate-400 bg-[#0b1322]/90 border border-slate-800 rounded-lg px-3 py-2">
            Esc to Pause
          </div>
        )}
      </div>

      {/* HALF-TIME / FULL-TIME / PAUSE OVERLAY */}
      {isOverlayOpen && (
        <div className="fixed inset-0 z-30 bg-[#050912]/88 flex items-center justify-center p-4 pointer-events-auto">
          <div className="w-full max-w-xl rounded-2xl bg-[#0b1322] border border-slate-700 p-6 space-y-5 shadow-2xl">
            <div className="text-center space-y-1">
              <div className="text-xs font-bold uppercase tracking-widest text-emerald-400">
                {hud.phase === 'paused'
                  ? 'Match Paused'
                  : hud.phase === 'half_time'
                    ? 'Half-Time Interval'
                    : 'Full-Time Result'}
              </div>
              <div className="flex items-center justify-center gap-6 py-2">
                <div className="text-right">
                  <div className="font-display font-extrabold text-2xl text-white">
                    {homeTeam.name}
                  </div>
                </div>
                <div className="px-4 py-1.5 rounded-lg bg-slate-950 border border-slate-800 font-display font-extrabold text-4xl text-emerald-400 tabular-nums">
                  {hud.homeScore} - {hud.awayScore}
                </div>
                <div className="text-left">
                  <div className="font-display font-extrabold text-2xl text-white">
                    {awayTeam.name}
                  </div>
                </div>
              </div>
            </div>

            {/* Match Statistics Table */}
            {hud.mode !== 'penalty_shootout' && hud.mode !== 'practice' && (
              <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-2.5 text-xs">
                {[
                  { label: 'Possession', h: `${homePossPct}%`, a: `${awayPossPct}%` },
                  { label: 'Shots (On Target)', h: `${hud.homeStats.shots} (${hud.homeStats.shotsOnTarget})`, a: `${hud.awayStats.shots} (${hud.awayStats.shotsOnTarget})` },
                  { label: 'Pass Accuracy', h: `${homePassAcc}%`, a: `${awayPassAcc}%` },
                  { label: 'Tackles Won', h: `${hud.homeStats.tackles}`, a: `${hud.awayStats.tackles}` },
                  { label: 'Corners', h: `${hud.homeStats.corners}`, a: `${hud.awayStats.corners}` },
                  { label: 'Fouls / Cards', h: `${hud.homeStats.fouls} (${hud.homeStats.yellowCards}Y ${hud.homeStats.redCards}R)`, a: `${hud.awayStats.fouls} (${hud.awayStats.yellowCards}Y ${hud.awayStats.redCards}R)` },
                ].map((row) => (
                  <div key={row.label} className="grid grid-cols-3 items-center py-1 border-b border-slate-800/60 last:border-0">
                    <span className="font-mono-tabular font-bold text-emerald-400">{row.h}</span>
                    <span className="text-center text-slate-400 font-semibold">{row.label}</span>
                    <span className="font-mono-tabular font-bold text-white text-right">{row.a}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {hud.phase === 'paused' && (
                <button
                  onClick={() => {
                    soundEngine.playButtonClick();
                    onResume();
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-lg cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>RESUME</span>
                </button>
              )}

              {hud.phase === 'half_time' && (
                <button
                  onClick={() => {
                    soundEngine.playButtonClick();
                    onResumeSecondHalf();
                  }}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-lg cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>START SECOND HALF</span>
                </button>
              )}

              {hud.phase !== 'half_time' && (
                <button
                  onClick={() => {
                    soundEngine.playButtonClick();
                    onRestart();
                  }}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-display font-bold text-lg cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>PLAY AGAIN</span>
                </button>
              )}

              <button
                onClick={() => {
                  soundEngine.playButtonClick();
                  onQuitToMenu();
                }}
                className="px-5 py-2.5 rounded-lg bg-slate-900 border border-slate-700 hover:border-slate-500 text-slate-200 font-display font-bold text-lg cursor-pointer"
              >
                {hud.mode === 'tournament' || hud.mode === 'career_match' ? 'CONTINUE' : 'MAIN MENU'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
