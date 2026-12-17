import React from 'react';
import { ArrowLeft, Play, RotateCcw, Trophy } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { getTeamById, TEAMS } from '../data/teams';
import { TeamData, TournamentMatch, TournamentState } from '../types/game';

interface TournamentViewProps {
  tournament: TournamentState | null;
  defaultUserTeam: TeamData;
  onStartNewTournament: (userTeamId: string) => void;
  onPlayTournamentMatch: (match: TournamentMatch) => void;
  onResetTournament: () => void;
  onBack: () => void;
}

export const TournamentView: React.FC<TournamentViewProps> = ({
  tournament,
  defaultUserTeam,
  onStartNewTournament,
  onPlayTournamentMatch,
  onResetTournament,
  onBack,
}) => {
  const click = (fn: () => void) => {
    soundEngine.playButtonClick();
    fn();
  };

  if (!tournament || !tournament.active) {
    return (
      <div className="fixed inset-0 z-20 bg-[#070c16]/96 overflow-y-auto p-4 sm:p-6">
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
            <button
              onClick={() => click(onBack)}
              className="p-2.5 rounded-lg bg-[#0d1626] border border-slate-800 text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="font-display font-extrabold text-3xl text-white leading-none">
                CHAMPIONSHIP KNOCKOUT CUP
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Select a club to enter the 8-team knockout tournament
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TEAMS.map((team) => (
              <button
                key={team.id}
                onClick={() => click(() => onStartNewTournament(team.id))}
                className="flex items-center justify-between p-4 rounded-xl bg-[#0c1526] border border-slate-800 hover:border-emerald-500 transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-lg flex items-center justify-center font-display font-extrabold text-white border border-white/15"
                    style={{ backgroundColor: team.primaryColor }}
                  >
                    {team.shortName}
                  </div>
                  <div>
                    <div className="font-display font-bold text-xl text-white">
                      {team.name}
                    </div>
                    <div className="text-xs text-slate-400">
                      {team.city} · OVR {team.rating}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-400">
                  {team.id === defaultUserTeam.id ? 'START' : 'ENTER'}
                </span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const quarters = tournament.matches.filter((m) => m.round === 'quarter');
  const semis = tournament.matches.filter((m) => m.round === 'semi');
  const finalMatch = tournament.matches.find((m) => m.round === 'final');

  const nextUserMatch = tournament.matches.find(
    (m) =>
      m.winnerId === null &&
      (m.homeTeamId === tournament.userTeamId || m.awayTeamId === tournament.userTeamId)
  );

  const champion = tournament.championTeamId ? getTeamById(tournament.championTeamId) : null;

  const renderMatchCard = (m: TournamentMatch) => {
    const h = m.homeTeamId ? getTeamById(m.homeTeamId) : null;
    const a = m.awayTeamId ? getTeamById(m.awayTeamId) : null;
    const isUser =
      m.homeTeamId === tournament.userTeamId || m.awayTeamId === tournament.userTeamId;

    return (
      <div
        key={m.id}
        className={`rounded-xl p-3 border ${
          isUser ? 'bg-emerald-500/10 border-emerald-500/60' : 'bg-[#0c1526] border-slate-800'
        }`}
      >
        <div className="flex items-center justify-between text-xs py-1">
          <span className="font-semibold text-white truncate">
            {h ? h.name : 'TBD'}
          </span>
          <span className="font-mono-tabular font-bold text-emerald-400 ml-2">
            {m.homeScore !== null ? m.homeScore : '-'}
          </span>
        </div>
        <div className="flex items-center justify-between text-xs py-1 border-t border-slate-800/70">
          <span className="font-semibold text-white truncate">
            {a ? a.name : 'TBD'}
          </span>
          <span className="font-mono-tabular font-bold text-emerald-400 ml-2">
            {m.awayScore !== null ? m.awayScore : '-'}
          </span>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-20 bg-[#070c16]/96 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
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
                KNOCKOUT BRACKET
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Managing {getTeamById(tournament.userTeamId).name} · Round:{' '}
                <span className="uppercase text-emerald-400 font-bold">
                  {tournament.currentRound}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            {nextUserMatch && (
              <button
                onClick={() => click(() => onPlayTournamentMatch(nextUserMatch))}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>PLAY NEXT MATCH</span>
              </button>
            )}
            <button
              onClick={() => click(onResetTournament)}
              className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>New Cup</span>
            </button>
          </div>
        </div>

        {champion && (
          <div className="rounded-xl bg-amber-500/15 border border-amber-400/70 p-5 flex items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center">
                <Trophy className="w-7 h-7" />
              </div>
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Tournament Champions
                </div>
                <div className="font-display font-extrabold text-3xl text-white">
                  {champion.name}
                </div>
              </div>
            </div>
            <button
              onClick={() => click(onResetTournament)}
              className="px-4 py-2 rounded-lg bg-amber-400 text-slate-950 font-display font-bold text-base cursor-pointer"
            >
              DEFEND TITLE
            </button>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Quarter-Finals
            </div>
            {quarters.map(renderMatchCard)}
          </div>

          <div className="space-y-6">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Semi-Finals
            </div>
            {semis.map(renderMatchCard)}
          </div>

          <div className="space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
              Championship Final
            </div>
            {finalMatch && renderMatchCard(finalMatch)}
          </div>
        </div>
      </div>
    </div>
  );
};
