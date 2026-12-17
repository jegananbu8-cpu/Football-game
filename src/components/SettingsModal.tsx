import React from 'react';
import { ArrowLeft, Volume2, VolumeX } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { CameraMode, Difficulty, GameSettings } from '../types/game';

interface SettingsModalProps {
  settings: GameSettings;
  onUpdate: (next: GameSettings) => void;
  onBack: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  settings,
  onUpdate,
  onBack,
}) => {
  const click = (fn: () => void) => {
    soundEngine.playButtonClick();
    fn();
  };

  return (
    <div className="fixed inset-0 z-20 bg-[#070c16]/96 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
          <button
            onClick={() => click(onBack)}
            className="p-2.5 rounded-lg bg-[#0d1626] border border-slate-800 text-slate-200 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h2 className="font-display font-extrabold text-3xl text-white leading-none">
              GAME SETTINGS
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Match rules, AI difficulty, camera angle, and Web Audio sound controls
            </p>
          </div>
        </div>

        {/* Gameplay Settings */}
        <div className="rounded-xl bg-[#0c1526] border border-slate-800 p-5 space-y-5">
          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              AI Difficulty
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
                <button
                  key={d}
                  onClick={() => click(() => onUpdate({ ...settings, difficulty: d }))}
                  className={`py-2.5 rounded-lg text-sm font-bold capitalize cursor-pointer ${
                    settings.difficulty === d
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 border border-slate-800'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Match Duration (2 Halves Total)
            </div>
            <div className="grid grid-cols-3 gap-2">
              {([2, 3, 5] as const).map((m) => (
                <button
                  key={m}
                  onClick={() => click(() => onUpdate({ ...settings, matchMinutes: m }))}
                  className={`py-2.5 rounded-lg text-sm font-bold cursor-pointer ${
                    settings.matchMinutes === m
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 border border-slate-800'
                  }`}
                >
                  {m} Minutes
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              3D Camera Angle
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'broadcast', label: 'Broadcast' },
                  { id: 'action', label: 'Dynamic Action' },
                  { id: 'end_to_end', label: 'End-to-End' },
                ] as { id: CameraMode; label: string }[]
              ).map((c) => (
                <button
                  key={c.id}
                  onClick={() => click(() => onUpdate({ ...settings, cameraMode: c.id }))}
                  className={`py-2.5 rounded-lg text-sm font-bold cursor-pointer ${
                    settings.cameraMode === c.id
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 border border-slate-800'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              On-Screen Touch Controls
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'always', 'off'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => click(() => onUpdate({ ...settings, showTouchControls: t }))}
                  className={`py-2.5 rounded-lg text-sm font-bold capitalize cursor-pointer ${
                    settings.showTouchControls === t
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-slate-900 text-slate-300 border border-slate-800'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Audio Settings */}
        <div className="rounded-xl bg-[#0c1526] border border-slate-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-display font-bold text-xl text-white">
                AUDIO &amp; COMMENTARY
              </div>
              <div className="text-xs text-slate-400">
                Web Audio stadium crowd, referee whistles, ball kicks, and live commentary
              </div>
            </div>
            <button
              onClick={() => click(() => onUpdate({ ...settings, muted: !settings.muted }))}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
                settings.muted
                  ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  : 'bg-emerald-500 text-slate-950'
              }`}
            >
              {settings.muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{settings.muted ? 'Muted' : 'Sound Active'}</span>
            </button>
          </div>

          {[
            { key: 'masterVolume' as const, label: 'Master Volume' },
            { key: 'sfxVolume' as const, label: 'SFX & Whistles' },
            { key: 'crowdVolume' as const, label: 'Stadium Crowd' },
          ].map(({ key, label }) => (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">{label}</span>
                <span className="font-mono-tabular text-emerald-400 font-bold">
                  {Math.round(settings[key] * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(settings[key] * 100)}
                onChange={(e) =>
                  onUpdate({ ...settings, [key]: Number(e.target.value) / 100 })
                }
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          ))}

          <div className="flex items-center justify-between pt-2 border-t border-slate-800">
            <span className="text-xs font-semibold text-slate-300">
              Spoken Voice Commentary (Speech Synthesis + Audio Cues)
            </span>
            <button
              onClick={() =>
                click(() =>
                  onUpdate({ ...settings, commentaryVoice: !settings.commentaryVoice })
                )
              }
              className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                settings.commentaryVoice
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-800 text-slate-300'
              }`}
            >
              {settings.commentaryVoice ? 'Enabled' : 'Text Only'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
