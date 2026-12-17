import React from 'react';
import { ArrowLeft, RotateCcw } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { PlayerProfile } from '../types/game';

interface ProfileViewProps {
  profile: PlayerProfile;
  onUpdateManagerName: (name: string) => void;
  onResetProfile: () => void;
  onBack: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  onUpdateManagerName,
  onResetProfile,
  onBack,
}) => {
  const click = (fn: () => void) => {
    soundEngine.playButtonClick();
    fn();
  };

  const winRate =
    profile.matchesPlayed > 0
      ? Math.round((profile.wins / profile.matchesPlayed) * 100)
      : 0;

  return (
    <div className="fixed inset-0 z-20 bg-[#070c16]/96 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <button
              onClick={() => click(onBack)}
              className="p-2.5 rounded-lg bg-[#0d1626] border border-slate-800 text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="font-display font-extrabold text-3xl text-white leading-none">
                PLAYER PROFILE &amp; RECORDS
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Career statistics, championship trophies, and recent match history
              </p>
            </div>
          </div>

          <button
            onClick={() => click(onResetProfile)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 border border-slate-800 hover:border-rose-500/50 text-xs font-semibold text-slate-300 cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Reset Stats</span>
          </button>
        </div>

        {/* Manager Name & KPIs */}
        <div className="rounded-xl bg-[#0c1526] border border-slate-800 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-400 block">
                Manager Name
              </label>
              <input
                type="text"
                value={profile.managerName}
                maxLength={24}
                onChange={(e) => onUpdateManagerName(e.target.value)}
                className="px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 text-white font-display font-bold text-xl focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex items-center gap-6 text-center">
              <div>
                <div className="font-display font-extrabold text-3xl text-emerald-400 tabular-nums">
                  {winRate}%
                </div>
                <div className="text-xs text-slate-400">Win Rate</div>
              </div>
              <div>
                <div className="font-display font-extrabold text-3xl text-amber-400 tabular-nums">
                  {profile.tournamentsWon}
                </div>
                <div className="text-xs text-slate-400">Trophies</div>
              </div>
              <div>
                <div className="font-display font-extrabold text-3xl text-sky-400 tabular-nums">
                  {profile.penaltiesWon}
                </div>
                <div className="text-xs text-slate-400">Shootouts Won</div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-slate-800">
            {[
              { label: 'Played', val: profile.matchesPlayed },
              { label: 'Wins', val: profile.wins },
              { label: 'Draws', val: profile.draws },
              { label: 'Losses', val: profile.losses },
              { label: 'Goals F/A', val: `${profile.goalsScored}/${profile.goalsConceded}` },
            ].map((item) => (
              <div key={item.label} className="rounded-lg bg-slate-950/70 p-3 text-center">
                <div className="font-mono-tabular font-bold text-xl text-white">
                  {item.val}
                </div>
                <div className="text-xs text-slate-400">{item.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Match History */}
        <div className="rounded-xl bg-[#0c1526] border border-slate-800 p-5 space-y-3">
          <h3 className="font-display font-bold text-xl text-white">
            RECENT MATCH HISTORY
          </h3>

          {profile.history.length === 0 ? (
            <div className="py-8 text-center text-sm text-slate-400">
              No completed matches yet. Kick off a match to build your championship record.
            </div>
          ) : (
            <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
              {profile.history.map((m) => (
                <div
                  key={m.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-slate-950/70 border border-slate-800 text-xs"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`font-display font-extrabold text-sm w-10 text-center py-0.5 rounded ${
                        m.result === 'win'
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : m.result === 'draw'
                            ? 'bg-amber-500/20 text-amber-400'
                            : 'bg-rose-500/20 text-rose-400'
                      }`}
                    >
                      {m.result.toUpperCase()}
                    </span>
                    <div>
                      <div className="font-semibold text-white">
                        {m.homeTeamName} {m.homeScore} - {m.awayScore} {m.awayTeamName}
                      </div>
                      <div className="text-slate-400">
                        {m.mode.replace('_', ' ')} · {m.difficulty} · {m.date}
                      </div>
                    </div>
                  </div>

                  <div className="font-mono-tabular text-slate-300">
                    Poss {m.possessionPct}% · SOT {m.shotsOnTarget} · Pass {m.passAccuracyPct}%
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
