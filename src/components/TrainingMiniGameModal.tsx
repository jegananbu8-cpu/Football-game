import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, CheckCircle2, Crosshair, X, Zap } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { PlayerAttributes, PlayerData } from '../types/game';

export type MiniGameKind = 'finishing' | 'rondo' | 'reflex';

interface TrainingMiniGameModalProps {
  player: PlayerData;
  kind: MiniGameKind;
  onComplete: (playerId: string, boosts: Partial<PlayerAttributes>) => void;
  onClose: () => void;
}

export const TrainingMiniGameModal: React.FC<TrainingMiniGameModalProps> = ({
  player,
  kind,
  onComplete,
  onClose,
}) => {
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(12);
  const [finished, setFinished] = useState(false);

  // Finishing mini-game target coordinates (%)
  const [targetPos, setTargetPos] = useState({ x: 50, y: 45 });

  // Rondo timing needle (0..100)
  const [needle, setNeedle] = useState(50);
  const [attempts, setAttempts] = useState(0);

  // Reflex sprint direction
  const [promptDir, setPromptDir] = useState<'up' | 'down' | 'left' | 'right'>('up');

  useEffect(() => {
    if (finished) return;
    const t = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          setFinished(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(t);
  }, [finished]);

  useEffect(() => {
    if (kind !== 'rondo' || finished) return;
    let raf = 0;
    const start = performance.now();
    const loop = (now: number) => {
      const val = 50 + Math.sin((now - start) * 0.0055) * 46;
      setNeedle(val);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [kind, finished]);

  const handleFinishingHit = () => {
    if (finished) return;
    soundEngine.playTrainingHit(true);
    setScore((s) => s + 1);
    setTargetPos({
      x: 15 + Math.random() * 70,
      y: 18 + Math.random() * 64,
    });
  };

  const handleRondoTap = () => {
    if (finished) return;
    const inZone = needle >= 38 && needle <= 62;
    soundEngine.playTrainingHit(inZone);
    if (inZone) setScore((s) => s + 1);
    setAttempts((a) => {
      if (a + 1 >= 8) setFinished(true);
      return a + 1;
    });
  };

  const handleReflexPick = (dir: 'up' | 'down' | 'left' | 'right') => {
    if (finished) return;
    const hit = dir === promptDir;
    soundEngine.playTrainingHit(hit);
    if (hit) setScore((s) => s + 1);
    const dirs: ('up' | 'down' | 'left' | 'right')[] = ['up', 'down', 'left', 'right'];
    setPromptDir(dirs[Math.floor(Math.random() * dirs.length)]);
  };

  const computeBoosts = (): Partial<PlayerAttributes> => {
    const tier = score >= 6 ? 3 : score >= 3 ? 2 : 1;
    if (kind === 'finishing') {
      return { shooting: tier, dribbling: Math.max(1, tier - 1) };
    }
    if (kind === 'rondo') {
      return { passing: tier, stamina: Math.max(1, tier - 1) };
    }
    return { speed: tier, defence: Math.max(1, tier - 1) };
  };

  const boosts = computeBoosts();

  return (
    <div className="fixed inset-0 z-40 bg-[#050912]/90 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#0b1322] border border-slate-700 p-6 space-y-5 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-emerald-400">
              Training Drill · {player.name}
            </div>
            <h3 className="font-display font-extrabold text-2xl text-white">
              {kind === 'finishing'
                ? 'FINISHING TARGET RANGE'
                : kind === 'rondo'
                  ? 'PASSING RHYTHM RONDO'
                  : 'REFLEX SPRINT & INTERCEPT'}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg bg-slate-900 text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between text-xs bg-slate-950/70 border border-slate-800 rounded-lg px-4 py-2">
          <span>
            Score: <strong className="font-mono-tabular text-emerald-400">{score}</strong>
          </span>
          <span>
            Time: <strong className="font-mono-tabular text-amber-400">{timeLeft}s</strong>
          </span>
        </div>

        {!finished ? (
          <>
            {kind === 'finishing' && (
              <div className="relative h-56 rounded-xl bg-gradient-to-b from-[#0d1c33] to-[#14532d] border-2 border-white/50 overflow-hidden">
                <div className="absolute inset-x-8 top-6 bottom-8 border-t-4 border-x-4 border-white/80" />
                <button
                  onClick={handleFinishingHit}
                  style={{ left: `${targetPos.x}%`, top: `${targetPos.y}%` }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-12 h-12 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shadow-lg cursor-pointer transition-transform active:scale-90"
                >
                  <Crosshair className="w-6 h-6" />
                </button>
              </div>
            )}

            {kind === 'rondo' && (
              <div className="space-y-4 py-4">
                <p className="text-xs text-slate-300 text-center">
                  Tap PASS NOW when the marker crosses the green sweet spot ({attempts}/8 passes)
                </p>
                <div className="relative h-10 rounded-xl bg-slate-950 border border-slate-700 overflow-hidden">
                  <div
                    className="absolute inset-y-0 bg-emerald-500/35 border-x border-emerald-400"
                    style={{ left: '38%', width: '24%' }}
                  />
                  <div
                    className="absolute inset-y-1 w-2 rounded bg-white shadow"
                    style={{ left: `calc(${needle}% - 4px)` }}
                  />
                </div>
                <button
                  onClick={handleRondoTap}
                  className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-xl cursor-pointer"
                >
                  PASS NOW
                </button>
              </div>
            )}

            {kind === 'reflex' && (
              <div className="space-y-4 py-2 text-center">
                <div className="text-xs text-slate-400">Tap the matching sprint direction</div>
                <div className="w-16 h-16 mx-auto rounded-xl bg-emerald-500/20 border border-emerald-500 text-emerald-400 flex items-center justify-center">
                  {promptDir === 'up' && <ArrowUp className="w-8 h-8" />}
                  {promptDir === 'down' && <ArrowDown className="w-8 h-8" />}
                  {promptDir === 'left' && <ArrowLeft className="w-8 h-8" />}
                  {promptDir === 'right' && <ArrowRight className="w-8 h-8" />}
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {(['left', 'up', 'down', 'right'] as const).map((d) => (
                    <button
                      key={d}
                      onClick={() => handleReflexPick(d)}
                      className="py-3 rounded-xl bg-slate-800 hover:bg-emerald-500 hover:text-slate-950 text-white flex items-center justify-center cursor-pointer"
                    >
                      {d === 'up' && <ArrowUp className="w-5 h-5" />}
                      {d === 'down' && <ArrowDown className="w-5 h-5" />}
                      {d === 'left' && <ArrowLeft className="w-5 h-5" />}
                      {d === 'right' && <ArrowRight className="w-5 h-5" />}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        ) : (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/50 p-5 text-center space-y-3">
            <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
            <div className="font-display font-bold text-2xl text-white">
              DRILL COMPLETE · {score} HITS
            </div>
            <div className="flex items-center justify-center gap-4 text-sm font-bold text-emerald-300">
              {Object.entries(boosts).map(([k, v]) => (
                <span key={k} className="uppercase inline-flex items-center gap-1">
                  <Zap className="w-3.5 h-3.5" />
                  +{v} {k}
                </span>
              ))}
            </div>
            <button
              onClick={() => {
                soundEngine.playButtonClick();
                onComplete(player.id, boosts);
              }}
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-lg cursor-pointer"
            >
              APPLY ATTRIBUTE UPGRADES
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
