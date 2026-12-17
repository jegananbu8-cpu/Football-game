import React, { useState } from 'react';
import { ArrowLeft, Check, Crown, Play } from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { assignPlayersToFormation, FORMATIONS, TEAMS } from '../data/teams';
import { FormationId, PlayerData, TeamData } from '../types/game';

interface TeamSelectionModalProps {
  homeTeam: TeamData;
  awayTeam: TeamData;
  homeFormation: FormationId;
  homeCaptainId: string;
  onSelectHomeTeam: (team: TeamData) => void;
  onSelectAwayTeam: (team: TeamData) => void;
  onSelectFormation: (formation: FormationId) => void;
  onSelectCaptain: (playerId: string) => void;
  onBack: () => void;
  onPlayMatch: () => void;
}

const ATTR_LABELS: { key: keyof PlayerData['attributes']; label: string }[] = [
  { key: 'speed', label: 'SPD' },
  { key: 'shooting', label: 'SHT' },
  { key: 'passing', label: 'PAS' },
  { key: 'dribbling', label: 'DRI' },
  { key: 'defence', label: 'DEF' },
  { key: 'stamina', label: 'STA' },
];

export const TeamSelectionModal: React.FC<TeamSelectionModalProps> = ({
  homeTeam,
  awayTeam,
  homeFormation,
  homeCaptainId,
  onSelectHomeTeam,
  onSelectAwayTeam,
  onSelectFormation,
  onSelectCaptain,
  onBack,
  onPlayMatch,
}) => {
  const [pickingFor, setPickingFor] = useState<'home' | 'away'>('home');
  const [inspectedPlayer, setInspectedPlayer] = useState<PlayerData>(
    homeTeam.players.find((p) => p.id === homeCaptainId) || homeTeam.players[0]
  );

  const click = (fn: () => void) => {
    soundEngine.playButtonClick();
    fn();
  };

  const assigned = assignPlayersToFormation(homeTeam.players, homeFormation);

  return (
    <div className="fixed inset-0 z-20 bg-[#070c16]/96 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <button
              onClick={() => click(onBack)}
              className="p-2.5 rounded-lg bg-[#0d1626] border border-slate-800 hover:border-slate-600 text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h2 className="font-display font-extrabold text-3xl text-white leading-none">
                TEAM SELECTION &amp; TACTICS
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Choose your club, opponent, tactical formation, and match captain
              </p>
            </div>
          </div>

          <button
            onClick={() => click(onPlayMatch)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-lg tracking-wide cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>KICK OFF MATCH</span>
          </button>
        </div>

        {/* Team Picker Tabs */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Clubs List */}
          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-center gap-1 p-1 bg-[#0d1626] border border-slate-800 rounded-lg">
              <button
                onClick={() => click(() => setPickingFor('home'))}
                className={`flex-1 py-2 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  pickingFor === 'home'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Your Team: {homeTeam.shortName}
              </button>
              <button
                onClick={() => click(() => setPickingFor('away'))}
                className={`flex-1 py-2 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  pickingFor === 'away'
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Opponent: {awayTeam.shortName}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-2.5">
              {TEAMS.map((team) => {
                const isSelected =
                  pickingFor === 'home' ? team.id === homeTeam.id : team.id === awayTeam.id;
                const isOther =
                  pickingFor === 'home' ? team.id === awayTeam.id : team.id === homeTeam.id;

                return (
                  <button
                    key={team.id}
                    onClick={() =>
                      click(() => {
                        if (pickingFor === 'home') {
                          onSelectHomeTeam(team);
                          setInspectedPlayer(team.players[9] || team.players[0]);
                        } else {
                          onSelectAwayTeam(team);
                        }
                      })
                    }
                    className={`flex items-center justify-between p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/15 border-emerald-500'
                        : 'bg-[#0c1526] border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center font-display font-extrabold text-sm text-white border border-white/15 shrink-0"
                        style={{ backgroundColor: team.primaryColor }}
                      >
                        {team.shortName}
                      </div>
                      <div className="min-w-0">
                        <div className="font-display font-bold text-lg text-white truncate">
                          {team.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {team.city} · {team.defaultFormation} · OVR {team.rating}
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0 text-xs font-bold">
                      {isSelected && (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <Check className="w-4 h-4" />
                          {pickingFor === 'home' ? 'YOU' : 'CPU'}
                        </span>
                      )}
                      {!isSelected && isOther && (
                        <span className="text-slate-500">
                          {pickingFor === 'home' ? 'CPU' : 'YOU'}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Middle: Tactical Pitch Positions & Formation */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-xl bg-[#0c1526] border border-slate-800 p-4">
              <div className="flex items-center justify-between mb-3">
                <span className="font-display font-bold text-lg text-white">
                  FORMATION ({homeTeam.shortName})
                </span>
                <span className="text-xs text-slate-400">Click player to inspect</span>
              </div>

              <div className="flex flex-wrap gap-1.5 mb-4">
                {(Object.keys(FORMATIONS) as FormationId[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => click(() => onSelectFormation(f))}
                    className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors cursor-pointer ${
                      homeFormation === f
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 hover:text-white border border-slate-800'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>

              {/* 2D Tactical Pitch */}
              <div className="relative w-full aspect-[3/4] rounded-lg bg-[#155a30] border-2 border-white/60 overflow-hidden">
                {/* Pitch markings */}
                <div className="absolute inset-x-0 top-1/2 h-px bg-white/40" />
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-20 h-20 rounded-full border border-white/40" />
                <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-14 border-b border-x border-white/40" />
                <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1/2 h-14 border-t border-x border-white/40" />

                {assigned.map(({ player, slot }) => {
                  const leftPct = 50 + slot.x * 40;
                  const topPct = 92 - slot.z * 82;
                  const isCap = player.id === homeCaptainId;
                  const isInspected = inspectedPlayer?.id === player.id;

                  return (
                    <button
                      key={player.id}
                      onClick={() => click(() => setInspectedPlayer(player))}
                      style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer group"
                    >
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white border-2 transition-transform ${
                          isInspected ? 'scale-115 border-amber-400' : 'border-white/80 group-hover:scale-110'
                        }`}
                        style={{
                          backgroundColor:
                            slot.role === 'GK' ? homeTeam.gkColor : homeTeam.primaryColor,
                        }}
                      >
                        {player.number}
                      </div>
                      <span className="mt-0.5 px-1 rounded bg-slate-950/80 text-[10px] font-semibold text-white whitespace-nowrap">
                        {slot.label}
                        {isCap ? ' ©' : ''}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Squad & Player Attributes + Captain */}
          <div className="lg:col-span-3 space-y-4">
            {inspectedPlayer && (
              <div className="rounded-xl bg-[#0c1526] border border-slate-800 p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs text-emerald-400 font-bold">
                      #{inspectedPlayer.number} · {inspectedPlayer.role}
                    </div>
                    <div className="font-display font-bold text-2xl text-white leading-tight">
                      {inspectedPlayer.name}
                    </div>
                  </div>
                  <button
                    onClick={() => click(() => onSelectCaptain(inspectedPlayer.id))}
                    className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md text-xs font-bold cursor-pointer transition-colors ${
                      homeCaptainId === inspectedPlayer.id
                        ? 'bg-amber-400 text-slate-950'
                        : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                    }`}
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>{homeCaptainId === inspectedPlayer.id ? 'Captain' : 'Make Capt'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  {ATTR_LABELS.map(({ key, label }) => {
                    const val = inspectedPlayer.attributes[key];
                    return (
                      <div key={key} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-slate-400 font-semibold">{label}</span>
                          <span className="font-mono-tabular font-bold text-white">{val}</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${val}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="rounded-xl bg-[#0c1526] border border-slate-800 p-3">
              <div className="text-xs font-bold text-slate-400 px-1 pb-2">
                {homeTeam.name} Starting XI
              </div>
              <div className="space-y-1 max-h-72 overflow-y-auto pr-1">
                {homeTeam.players.map((p) => {
                  const isCap = p.id === homeCaptainId;
                  const active = inspectedPlayer?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      onClick={() => click(() => setInspectedPlayer(p))}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                        active
                          ? 'bg-emerald-500/20 text-white border border-emerald-500/50'
                          : 'text-slate-300 hover:bg-slate-800/70'
                      }`}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span className="font-mono-tabular text-slate-400 w-5">{p.number}</span>
                        <span className="font-semibold truncate">{p.name}</span>
                        {isCap && <Crown className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                      </span>
                      <span className="text-slate-400 font-bold">{p.role}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
