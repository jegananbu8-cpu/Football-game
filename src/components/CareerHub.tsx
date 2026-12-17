import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRightLeft,
  Crown,
  Dumbbell,
  Play,
  RotateCcw,
  Trophy,
  Wallet,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { calculatePlayerOvr, calculatePlayerValue, sortCareerStandings } from '../data/career';
import { FORMATIONS, getTeamById, TEAMS } from '../data/teams';
import {
  CareerFixture,
  CareerState,
  FormationId,
  PlayerAttributes,
  PlayerData,
} from '../types/game';
import { MiniGameKind, TrainingMiniGameModal } from './TrainingMiniGameModal';

interface CareerHubProps {
  career: CareerState | null;
  onStartCareer: (teamId: string) => void;
  onResetCareer: () => void;
  onPlayCareerMatch: (fixture: CareerFixture) => void;
  onSimulateMatchday: () => void;
  onStartNextSeason: () => void;
  onBuyPlayer: (player: PlayerData) => void;
  onSellPlayer: (playerId: string) => void;
  onTrainPlayer: (playerId: string, boosts: Partial<PlayerAttributes>) => void;
  onChangeFormation: (f: FormationId) => void;
  onChangeCaptain: (id: string) => void;
  onBack: () => void;
}

type CareerTab = 'overview' | 'transfers' | 'training' | 'finances';

export const CareerHub: React.FC<CareerHubProps> = ({
  career,
  onStartCareer,
  onResetCareer,
  onPlayCareerMatch,
  onSimulateMatchday,
  onStartNextSeason,
  onBuyPlayer,
  onSellPlayer,
  onTrainPlayer,
  onChangeFormation,
  onChangeCaptain,
  onBack,
}) => {
  const [tab, setTab] = useState<CareerTab>('overview');
  const [activeTraining, setActiveTraining] = useState<{
    player: PlayerData;
    kind: MiniGameKind;
  } | null>(null);

  const click = (fn: () => void) => {
    soundEngine.playButtonClick();
    fn();
  };

  if (!career || !career.active) {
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
                CAREER MODE &amp; MANAGER HUB
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Take charge of a club across multiple seasons, manage budgets, buy/sell stars, and train your squad
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {TEAMS.map((team) => (
              <button
                key={team.id}
                onClick={() => click(() => onStartCareer(team.id))}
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
                      {team.city} · OVR {team.rating} · €42.0M Budget
                    </div>
                  </div>
                </div>
                <span className="text-xs font-bold text-emerald-400">MANAGE</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const club = getTeamById(career.clubTeamId);
  const sortedStandings = sortCareerStandings(career.standings);
  const seasonComplete = career.currentMatchday > 7;
  const userNextFixture = !seasonComplete
    ? career.fixtures.find(
        (f) =>
          f.matchday === career.currentMatchday &&
          !f.played &&
          (f.homeTeamId === career.clubTeamId || f.awayTeamId === career.clubTeamId)
      )
    : undefined;

  const championId = sortedStandings[0]?.teamId;

  return (
    <div className="fixed inset-0 z-20 bg-[#070c16]/96 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <button
              onClick={() => click(onBack)}
              className="p-2.5 rounded-lg bg-[#0d1626] border border-slate-800 text-slate-200 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div
              className="w-11 h-11 rounded-lg flex items-center justify-center font-display font-extrabold text-white border border-white/15"
              style={{ backgroundColor: club.primaryColor }}
            >
              {club.shortName}
            </div>
            <div>
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl text-white leading-none">
                {club.name} · SEASON {career.season}
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Budget <strong className="text-emerald-400 font-mono-tabular">€{career.budget.toFixed(1)}M</strong> ·{' '}
                Matchday {Math.min(7, career.currentMatchday)}/7 ·{' '}
                {career.transferWindowOpen ? 'Transfer Window Open' : 'Transfer Window Closed'} ·{' '}
                {career.trainingCredits} Training Credits
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {userNextFixture && (
              <button
                onClick={() => click(() => onPlayCareerMatch(userNextFixture))}
                className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-lg cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>PLAY MATCHDAY {career.currentMatchday}</span>
              </button>
            )}
            {seasonComplete && (
              <button
                onClick={() => click(onStartNextSeason)}
                className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-lg cursor-pointer"
              >
                <Trophy className="w-4 h-4" />
                <span>START SEASON {career.season + 1}</span>
              </button>
            )}
            <button
              onClick={() => click(onResetCareer)}
              className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-600 text-slate-300 cursor-pointer"
              title="Reset Career"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#0c1526] border border-slate-800 rounded-xl w-fit">
          {(
            [
              { id: 'overview', label: 'League & Fixtures', icon: Trophy },
              { id: 'transfers', label: 'Transfer Market', icon: ArrowRightLeft },
              { id: 'training', label: 'Squad & Training', icon: Dumbbell },
              { id: 'finances', label: 'Club Finances', icon: Wallet },
            ] as const
          ).map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => click(() => setTab(id))}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: LEAGUE STANDINGS & FIXTURES */}
        {tab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-xl bg-[#0c1526] border border-slate-800 p-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-display font-bold text-xl text-white">
                  CHAMPIONSHIP TABLE
                </h3>
                {seasonComplete && championId && (
                  <span className="text-xs font-bold text-amber-400">
                    Champions: {getTeamById(championId).name}
                  </span>
                )}
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead>
                    <tr className="text-slate-400 border-b border-slate-800">
                      <th className="py-2 pr-2">#</th>
                      <th className="py-2">Club</th>
                      <th className="py-2 text-center">P</th>
                      <th className="py-2 text-center">W</th>
                      <th className="py-2 text-center">D</th>
                      <th className="py-2 text-center">L</th>
                      <th className="py-2 text-center">GD</th>
                      <th className="py-2 text-right">PTS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedStandings.map((row, idx) => {
                      const t = getTeamById(row.teamId);
                      const isUser = t.id === career.clubTeamId;
                      return (
                        <tr
                          key={row.teamId}
                          className={`border-b border-slate-800/60 last:border-0 ${
                            isUser ? 'bg-emerald-500/12 text-white font-semibold' : 'text-slate-300'
                          }`}
                        >
                          <td className="py-2.5 pr-2 font-mono-tabular">{idx + 1}</td>
                          <td className="py-2.5 flex items-center gap-2">
                            <span
                              className="w-2.5 h-2.5 rounded-sm shrink-0"
                              style={{ backgroundColor: t.primaryColor }}
                            />
                            <span>{t.name}</span>
                          </td>
                          <td className="py-2.5 text-center font-mono-tabular">{row.played}</td>
                          <td className="py-2.5 text-center font-mono-tabular">{row.won}</td>
                          <td className="py-2.5 text-center font-mono-tabular">{row.drawn}</td>
                          <td className="py-2.5 text-center font-mono-tabular">{row.lost}</td>
                          <td className="py-2.5 text-center font-mono-tabular">{row.gf - row.ga}</td>
                          <td className="py-2.5 text-right font-mono-tabular font-bold text-emerald-400">
                            {row.points}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="lg:col-span-5 space-y-4">
              <div className="rounded-xl bg-[#0c1526] border border-slate-800 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-bold text-xl text-white">
                    {seasonComplete
                      ? 'SEASON COMPLETE'
                      : `MATCHDAY ${career.currentMatchday} FIXTURES`}
                  </h3>
                  {!seasonComplete && (
                    <button
                      onClick={() => click(onSimulateMatchday)}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                    >
                      Quick Sim Matchday
                    </button>
                  )}
                </div>

                {!seasonComplete ? (
                  <div className="space-y-2">
                    {career.fixtures
                      .filter((f) => f.matchday === career.currentMatchday)
                      .map((f) => {
                        const h = getTeamById(f.homeTeamId);
                        const a = getTeamById(f.awayTeamId);
                        const isUser =
                          h.id === career.clubTeamId || a.id === career.clubTeamId;
                        return (
                          <div
                            key={f.id}
                            className={`flex items-center justify-between px-3 py-2.5 rounded-lg border text-xs ${
                              isUser
                                ? 'bg-emerald-500/12 border-emerald-500/50 text-white'
                                : 'bg-slate-950/60 border-slate-800 text-slate-300'
                            }`}
                          >
                            <span className="font-semibold truncate w-2/5">{h.name}</span>
                            <span className="font-mono-tabular font-bold text-emerald-400">
                              {f.played ? `${f.homeScore} - ${f.awayScore}` : 'VS'}
                            </span>
                            <span className="font-semibold truncate w-2/5 text-right">{a.name}</span>
                          </div>
                        );
                      })}
                  </div>
                ) : (
                  <div className="text-sm text-slate-300 space-y-2">
                    <p>
                      Season {career.season} has concluded. Advance to Season {career.season + 1} to collect prize money, refresh the transfer market, and defend your standing.
                    </p>
                  </div>
                )}
              </div>

              {career.seasonHistory.length > 0 && (
                <div className="rounded-xl bg-[#0c1526] border border-slate-800 p-4 space-y-2">
                  <div className="font-display font-bold text-lg text-white">
                    MULTI-SEASON RECORD
                  </div>
                  {career.seasonHistory.map((sh) => (
                    <div
                      key={sh.season}
                      className="flex items-center justify-between text-xs py-1.5 border-b border-slate-800/60 last:border-0"
                    >
                      <span className="text-slate-300 font-semibold">
                        Season {sh.season} · #{sh.position} ({sh.points} pts)
                      </span>
                      <span className="font-mono-tabular text-emerald-400">
                        +€{sh.prizeMoney.toFixed(1)}M
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: TRANSFER MARKET (BUY & SELL) */}
        {tab === 'transfers' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Market Pool: Sign Players */}
            <div className="lg:col-span-7 rounded-xl bg-[#0c1526] border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-xl text-white">
                  TRANSFER MARKET · SIGN PLAYERS
                </h3>
                <span
                  className={`text-xs font-bold ${
                    career.transferWindowOpen ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {career.transferWindowOpen
                    ? `Available Budget: €${career.budget.toFixed(1)}M`
                    : 'Window Closed (Reopens Matchday 1 or Season End)'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[460px] overflow-y-auto pr-1">
                {career.marketPool.map((p) => {
                  const price = p.marketValue ?? calculatePlayerValue(p);
                  const ovr = calculatePlayerOvr(p);
                  const canAfford = career.transferWindowOpen && career.budget >= price;
                  return (
                    <div
                      key={p.id}
                      className="rounded-xl bg-slate-950/70 border border-slate-800 p-3 flex flex-col justify-between gap-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs text-emerald-400 font-bold">
                            {p.role} · OVR {ovr} · Age {p.age ?? 24}
                          </div>
                          <div className="font-display font-bold text-lg text-white">
                            {p.name}
                          </div>
                        </div>
                        <div className="font-mono-tabular font-bold text-sm text-amber-400">
                          €{price.toFixed(1)}M
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-[11px] text-slate-400 font-mono-tabular">
                        <span>SPD {p.attributes.speed}</span>
                        <span>SHT {p.attributes.shooting}</span>
                        <span>PAS {p.attributes.passing}</span>
                        <span>DRI {p.attributes.dribbling}</span>
                        <span>DEF {p.attributes.defence}</span>
                        <span>STA {p.attributes.stamina}</span>
                      </div>

                      <button
                        disabled={!canAfford}
                        onClick={() => click(() => onBuyPlayer(p))}
                        className={`w-full py-2 rounded-lg text-xs font-bold transition-colors ${
                          canAfford
                            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {!career.transferWindowOpen
                          ? 'Window Closed'
                          : career.budget < price
                            ? 'Insufficient Budget'
                            : `Sign for €${price.toFixed(1)}M`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Squad List: Sell Players */}
            <div className="lg:col-span-5 rounded-xl bg-[#0c1526] border border-slate-800 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-display font-bold text-xl text-white">
                  SELL SQUAD PLAYERS ({career.squad.length})
                </h3>
                <span className="text-xs text-slate-400">Min 11 players required</span>
              </div>

              <div className="space-y-2 max-h-[460px] overflow-y-auto pr-1">
                {career.squad.map((p) => {
                  const val = p.marketValue ?? calculatePlayerValue(p);
                  const ovr = calculatePlayerOvr(p);
                  const canSell = career.transferWindowOpen && career.squad.length > 11;
                  return (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg bg-slate-950/70 border border-slate-800"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white truncate">
                          #{p.number} {p.name}
                        </div>
                        <div className="text-xs text-slate-400">
                          {p.role} · OVR {ovr} · Value €{val.toFixed(1)}M
                        </div>
                      </div>
                      <button
                        disabled={!canSell}
                        onClick={() => click(() => onSellPlayer(p.id))}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold shrink-0 ${
                          canSell
                            ? 'bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/40 cursor-pointer'
                            : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        Sell €{val.toFixed(1)}M
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: SQUAD, TACTICS & TRAINING MINI-GAMES */}
        {tab === 'training' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl bg-[#0c1526] border border-slate-800 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-400 mr-2">Formation:</span>
                {(Object.keys(FORMATIONS) as FormationId[]).map((f) => (
                  <button
                    key={f}
                    onClick={() => click(() => onChangeFormation(f))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      career.formation === f
                        ? 'bg-emerald-500 text-slate-950'
                        : 'bg-slate-900 text-slate-300 border border-slate-800'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className="text-xs font-bold text-amber-400">
                Training Credits Remaining: {career.trainingCredits} (Win matches to earn more)
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {career.squad.map((p) => {
                const isCap = p.id === career.captainId;
                const ovr = calculatePlayerOvr(p);
                return (
                  <div
                    key={p.id}
                    className="rounded-xl bg-[#0c1526] border border-slate-800 p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-emerald-400">
                          #{p.number} · {p.role} · OVR {ovr}
                        </div>
                        <div className="font-display font-bold text-xl text-white">
                          {p.name}
                        </div>
                      </div>
                      <button
                        onClick={() => click(() => onChangeCaptain(p.id))}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded text-xs font-bold cursor-pointer ${
                          isCap
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-slate-800 text-slate-300 hover:text-white'
                        }`}
                      >
                        <Crown className="w-3.5 h-3.5" />
                        <span>{isCap ? 'Captain' : 'Set Capt'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-6 gap-1.5 text-center text-[11px] font-mono-tabular">
                      <div className="bg-slate-950 rounded p-1.5">
                        <div className="text-slate-500">SPD</div>
                        <div className="font-bold text-white">{p.attributes.speed}</div>
                      </div>
                      <div className="bg-slate-950 rounded p-1.5">
                        <div className="text-slate-500">SHT</div>
                        <div className="font-bold text-white">{p.attributes.shooting}</div>
                      </div>
                      <div className="bg-slate-950 rounded p-1.5">
                        <div className="text-slate-500">PAS</div>
                        <div className="font-bold text-white">{p.attributes.passing}</div>
                      </div>
                      <div className="bg-slate-950 rounded p-1.5">
                        <div className="text-slate-500">DRI</div>
                        <div className="font-bold text-white">{p.attributes.dribbling}</div>
                      </div>
                      <div className="bg-slate-950 rounded p-1.5">
                        <div className="text-slate-500">DEF</div>
                        <div className="font-bold text-white">{p.attributes.defence}</div>
                      </div>
                      <div className="bg-slate-950 rounded p-1.5">
                        <div className="text-slate-500">STA</div>
                        <div className="font-bold text-white">{p.attributes.stamina}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { kind: 'finishing', label: 'Finishing Drill' },
                          { kind: 'rondo', label: 'Passing Rondo' },
                          { kind: 'reflex', label: 'Sprint & Def' },
                        ] as const
                      ).map((d) => (
                        <button
                          key={d.kind}
                          disabled={career.trainingCredits <= 0}
                          onClick={() =>
                            click(() => setActiveTraining({ player: p, kind: d.kind }))
                          }
                          className={`py-2 px-2 rounded-lg text-xs font-bold transition-colors ${
                            career.trainingCredits > 0
                              ? 'bg-emerald-500/15 hover:bg-emerald-500 text-emerald-300 hover:text-slate-950 border border-emerald-500/40 cursor-pointer'
                              : 'bg-slate-900 text-slate-600 border border-slate-800 cursor-not-allowed'
                          }`}
                        >
                          {d.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: FINANCES & LEDGER */}
        {tab === 'finances' && (
          <div className="rounded-xl bg-[#0c1526] border border-slate-800 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs text-slate-400">Club Transfer &amp; Operations Balance</div>
                <div className="font-display font-extrabold text-4xl text-emerald-400 tabular-nums">
                  €{career.budget.toFixed(1)}M
                </div>
              </div>
              <div className="text-right text-xs text-slate-400">
                <div>Matchday Win Bonus: +€2.5M</div>
                <div>Season Champion Prize: +€18.0M</div>
              </div>
            </div>

            <div className="space-y-1.5 max-h-96 overflow-y-auto pr-1">
              {career.ledger.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between px-3 py-2.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs"
                >
                  <span className="text-slate-200">
                    <span className="text-slate-500 mr-2">S{item.season}</span>
                    {item.label}
                  </span>
                  <span
                    className={`font-mono-tabular font-bold ${
                      item.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {item.amount >= 0 ? '+' : ''}€{item.amount.toFixed(1)}M
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {activeTraining && (
        <TrainingMiniGameModal
          player={activeTraining.player}
          kind={activeTraining.kind}
          onClose={() => setActiveTraining(null)}
          onComplete={(playerId, boosts) => {
            onTrainPlayer(playerId, boosts);
            setActiveTraining(null);
          }}
        />
      )}
    </div>
  );
};
