import { useCallback, useEffect, useRef, useState } from 'react';
import { soundEngine } from './audio/soundEngine';
import { CareerHub } from './components/CareerHub';
import { MainMenu } from './components/MainMenu';
import { MatchHud } from './components/MatchHud';
import { ProfileView } from './components/ProfileView';
import { SettingsModal } from './components/SettingsModal';
import { TeamSelectionModal } from './components/TeamSelectionModal';
import { TournamentView } from './components/TournamentView';
import {
  calculatePlayerValue,
  createNewCareer,
  generateSeasonFixtures,
  generateTransferMarket,
  sortCareerStandings,
} from './data/career';
import {
  DEFAULT_PROFILE,
  loadCareer,
  loadProfile,
  loadSettings,
  loadTournament,
  saveCareer,
  saveProfile,
  saveSettings,
  saveTournament,
} from './data/storage';
import { getTeamById, TEAMS } from './data/teams';
import { MatchEngine, StartMatchConfig } from './game/MatchEngine';
import {
  CareerFixture,
  CareerState,
  FormationId,
  GameMode,
  GameScreen,
  GameSettings,
  MatchHudState,
  PlayerAttributes,
  PlayerData,
  PlayerProfile,
  TeamData,
  TournamentMatch,
  TournamentState,
} from './types/game';

function simScore(teamA: TeamData, teamB: TeamData, allowDraw: boolean): [number, number] {
  const diff = (teamA.rating - teamB.rating) * 0.06;
  let a = Math.max(0, Math.round(Math.random() * 2.6 + diff));
  let b = Math.max(0, Math.round(Math.random() * 2.6 - diff));
  if (!allowDraw && a === b) {
    if (Math.random() + diff * 0.5 >= 0.5) a += 1;
    else b += 1;
  }
  return [a, b];
}

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<MatchEngine | null>(null);

  const [screen, setScreen] = useState<GameScreen>('menu');
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [profile, setProfile] = useState<PlayerProfile>(() => loadProfile());
  const [tournament, setTournament] = useState<TournamentState | null>(() => loadTournament());
  const [career, setCareer] = useState<CareerState | null>(() => loadCareer());

  // Team selection state
  const [homeTeam, setHomeTeam] = useState<TeamData>(() => TEAMS[0]);
  const [awayTeam, setAwayTeam] = useState<TeamData>(() => TEAMS[1]);
  const [homeFormation, setHomeFormation] = useState<FormationId>(() => TEAMS[0].defaultFormation);
  const [homeCaptainId, setHomeCaptainId] = useState<string>(() => TEAMS[0].defaultCaptainId);

  // Active match context
  const [activeMatchHome, setActiveMatchHome] = useState<TeamData>(TEAMS[0]);
  const [activeMatchAway, setActiveMatchAway] = useState<TeamData>(TEAMS[1]);
  const activeContextRef = useRef<{
    mode: GameMode;
    tournamentMatchId?: string;
    careerFixtureId?: string;
    lastConfig?: StartMatchConfig;
  }>({ mode: 'quick_match' });

  const [hud, setHud] = useState<MatchHudState | null>(null);

  const recordCompletedMatch = useCallback(
    (finalHud: MatchHudState) => {
      const ctx = activeContextRef.current;
      if (finalHud.mode === 'practice') return;

      const hTeam = activeMatchHome;
      const aTeam = activeMatchAway;
      const totalPoss = finalHud.homeStats.possessionTime + finalHud.awayStats.possessionTime;
      const possPct =
        totalPoss > 0.5 ? Math.round((finalHud.homeStats.possessionTime / totalPoss) * 100) : 50;
      const passAcc =
        finalHud.homeStats.passesAttempted > 0
          ? Math.round(
              (finalHud.homeStats.passesCompleted / finalHud.homeStats.passesAttempted) * 100
            )
          : 0;

      const result: 'win' | 'draw' | 'loss' =
        finalHud.homeScore > finalHud.awayScore
          ? 'win'
          : finalHud.homeScore === finalHud.awayScore
            ? 'draw'
            : 'loss';

      setProfile((prev) => {
        const next: PlayerProfile = {
          ...prev,
          matchesPlayed: prev.matchesPlayed + 1,
          wins: prev.wins + (result === 'win' ? 1 : 0),
          draws: prev.draws + (result === 'draw' ? 1 : 0),
          losses: prev.losses + (result === 'loss' ? 1 : 0),
          goalsScored: prev.goalsScored + finalHud.homeScore,
          goalsConceded: prev.goalsConceded + finalHud.awayScore,
          penaltiesWon:
            prev.penaltiesWon +
            (finalHud.mode === 'penalty_shootout' && result === 'win' ? 1 : 0),
          history: [
            {
              id: `m_${Date.now()}`,
              date: new Date().toLocaleDateString(),
              mode: finalHud.mode,
              homeTeamId: hTeam.id,
              homeTeamName: hTeam.name,
              awayTeamId: aTeam.id,
              awayTeamName: aTeam.name,
              homeScore: finalHud.homeScore,
              awayScore: finalHud.awayScore,
              result,
              possessionPct: possPct,
              shotsOnTarget: finalHud.homeStats.shotsOnTarget,
              passAccuracyPct: passAcc,
              difficulty: settings.difficulty,
            },
            ...prev.history,
          ].slice(0, 25),
        };
        saveProfile(next);
        return next;
      });

      // Advance Tournament if applicable
      if (finalHud.mode === 'tournament' && ctx.tournamentMatchId) {
        setTournament((prev) => {
          if (!prev) return prev;
          const userWon = finalHud.homeScore >= finalHud.awayScore;
          const userTeamId = prev.userTeamId;
          const matches = prev.matches.map((m) => ({ ...m }));
          const target = matches.find((m) => m.id === ctx.tournamentMatchId);
          if (target) {
            const userIsHome = target.homeTeamId === userTeamId;
            target.homeScore = userIsHome ? finalHud.homeScore : finalHud.awayScore;
            target.awayScore = userIsHome ? finalHud.awayScore : finalHud.homeScore;
            if (target.homeScore === target.awayScore) {
              if (userIsHome) target.homeScore += 1;
              else target.awayScore += 1;
            }
            target.winnerId = userWon
              ? userTeamId
              : userIsHome
                ? target.awayTeamId
                : target.homeTeamId;
          }

          // Simulate remaining matches in current round
          matches
            .filter((m) => m.round === prev.currentRound && m.winnerId === null && m.homeTeamId && m.awayTeamId)
            .forEach((m) => {
              const [hs, as] = simScore(getTeamById(m.homeTeamId!), getTeamById(m.awayTeamId!), false);
              m.homeScore = hs;
              m.awayScore = as;
              m.winnerId = hs > as ? m.homeTeamId : m.awayTeamId;
            });

          // Populate next round
          let nextRound = prev.currentRound;
          let championTeamId = prev.championTeamId;

          if (prev.currentRound === 'quarter') {
            const q = matches.filter((m) => m.round === 'quarter');
            const s = matches.filter((m) => m.round === 'semi');
            s[0].homeTeamId = q[0].winnerId;
            s[0].awayTeamId = q[1].winnerId;
            s[1].homeTeamId = q[2].winnerId;
            s[1].awayTeamId = q[3].winnerId;
            nextRound = 'semi';
          } else if (prev.currentRound === 'semi') {
            const s = matches.filter((m) => m.round === 'semi');
            const f = matches.find((m) => m.round === 'final')!;
            f.homeTeamId = s[0].winnerId;
            f.awayTeamId = s[1].winnerId;
            nextRound = 'final';
          } else if (prev.currentRound === 'final') {
            const f = matches.find((m) => m.round === 'final')!;
            championTeamId = f.winnerId;
            nextRound = 'complete';
            if (championTeamId === userTeamId) {
              setProfile((p) => {
                const up = { ...p, tournamentsWon: p.tournamentsWon + 1 };
                saveProfile(up);
                return up;
              });
            }
          }

          const updated: TournamentState = {
            ...prev,
            currentRound: nextRound,
            championTeamId,
            matches,
          };
          saveTournament(updated);
          return updated;
        });
      }

      // Advance Career Mode matchday if applicable
      if (finalHud.mode === 'career_match' && ctx.careerFixtureId) {
        setCareer((prev) => {
          if (!prev) return prev;
          return applyCareerMatchdayResults(
            prev,
            ctx.careerFixtureId!,
            finalHud.homeScore,
            finalHud.awayScore
          );
        });
      }
    },
    [activeMatchHome, activeMatchAway, settings.difficulty]
  );

  // Keep latest callback ref for engine
  const recordMatchRef = useRef(recordCompletedMatch);
  recordMatchRef.current = recordCompletedMatch;

  // Mount Three.js engine once
  useEffect(() => {
    const el = canvasMountRef.current;
    if (!el) return;

    const engine = new MatchEngine(el, settings, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onMatchFinish: (finalHud) => recordMatchRef.current(finalHud),
    });
    engineRef.current = engine;
    engine.updateSettings(settings);

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync settings to engine & storage
  useEffect(() => {
    saveSettings(settings);
    engineRef.current?.updateSettings(settings);
  }, [settings]);

  // Escape key pause toggle during match
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' && screen === 'match') {
        if (hud?.phase === 'paused') {
          engineRef.current?.resumeMatch();
        } else {
          engineRef.current?.pauseMatch();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, hud?.phase]);

  const launchMatch = (
    config: StartMatchConfig,
    extra: { tournamentMatchId?: string; careerFixtureId?: string } = {}
  ) => {
    setActiveMatchHome(config.homeTeam);
    setActiveMatchAway(config.awayTeam);
    activeContextRef.current = {
      mode: config.mode,
      tournamentMatchId: extra.tournamentMatchId,
      careerFixtureId: extra.careerFixtureId,
      lastConfig: config,
    };
    setScreen('match');
    engineRef.current?.startMatch(config);
  };

  const startQuickMatch = () => {
    launchMatch({
      mode: 'quick_match',
      homeTeam,
      awayTeam,
      homeFormation,
      awayFormation: awayTeam.defaultFormation,
      homeCaptainId,
      awayCaptainId: awayTeam.defaultCaptainId,
    });
  };

  const startPenaltyShootout = () => {
    launchMatch({
      mode: 'penalty_shootout',
      homeTeam,
      awayTeam,
      homeFormation,
      awayFormation: awayTeam.defaultFormation,
      homeCaptainId,
      awayCaptainId: awayTeam.defaultCaptainId,
    });
  };

  const startPractice = () => {
    launchMatch({
      mode: 'practice',
      homeTeam,
      awayTeam,
      homeFormation,
      awayFormation: awayTeam.defaultFormation,
      homeCaptainId,
      awayCaptainId: awayTeam.defaultCaptainId,
      practiceDrill: 'free_play',
    });
  };

  const handleStartNewTournament = (userTeamId: string) => {
    const others = TEAMS.filter((t) => t.id !== userTeamId).sort(() => Math.random() - 0.5);
    const ordered = [getTeamById(userTeamId), ...others];
    const next: TournamentState = {
      active: true,
      userTeamId,
      currentRound: 'quarter',
      championTeamId: null,
      matches: [
        { id: 'q1', round: 'quarter', homeTeamId: ordered[0].id, awayTeamId: ordered[1].id, homeScore: null, awayScore: null, winnerId: null },
        { id: 'q2', round: 'quarter', homeTeamId: ordered[2].id, awayTeamId: ordered[3].id, homeScore: null, awayScore: null, winnerId: null },
        { id: 'q3', round: 'quarter', homeTeamId: ordered[4].id, awayTeamId: ordered[5].id, homeScore: null, awayScore: null, winnerId: null },
        { id: 'q4', round: 'quarter', homeTeamId: ordered[6].id, awayTeamId: ordered[7].id, homeScore: null, awayScore: null, winnerId: null },
        { id: 's1', round: 'semi', homeTeamId: null, awayTeamId: null, homeScore: null, awayScore: null, winnerId: null },
        { id: 's2', round: 'semi', homeTeamId: null, awayTeamId: null, homeScore: null, awayScore: null, winnerId: null },
        { id: 'f1', round: 'final', homeTeamId: null, awayTeamId: null, homeScore: null, awayScore: null, winnerId: null },
      ],
    };
    setTournament(next);
    saveTournament(next);
  };

  const handlePlayTournamentMatch = (match: TournamentMatch) => {
    if (!tournament || !match.homeTeamId || !match.awayTeamId) return;
    const userIsHome = match.homeTeamId === tournament.userTeamId;
    const userT = getTeamById(tournament.userTeamId);
    const oppT = getTeamById(userIsHome ? match.awayTeamId : match.homeTeamId);

    launchMatch(
      {
        mode: 'tournament',
        homeTeam: userT,
        awayTeam: oppT,
        homeFormation: userT.id === homeTeam.id ? homeFormation : userT.defaultFormation,
        awayFormation: oppT.defaultFormation,
        homeCaptainId: userT.id === homeTeam.id ? homeCaptainId : userT.defaultCaptainId,
        awayCaptainId: oppT.defaultCaptainId,
      },
      { tournamentMatchId: match.id }
    );
  };

  // Career Mode helpers
  const applyCareerMatchdayResults = (
    prev: CareerState,
    userFixtureId: string | null,
    userHomeGoals?: number,
    userAwayGoals?: number
  ): CareerState => {
    const md = prev.currentMatchday;
    const standingsMap = new Map(prev.standings.map((s) => [s.teamId, { ...s }]));
    let income = 0;
    let outcomeLabel = '';
    let bonusCredits = 1;

    const fixtures = prev.fixtures.map((f) => {
      if (f.matchday !== md || f.played) return f;

      let hs: number;
      let as: number;
      if (userFixtureId && f.id === userFixtureId && userHomeGoals !== undefined && userAwayGoals !== undefined) {
        const userIsHome = f.homeTeamId === prev.clubTeamId;
        hs = userIsHome ? userHomeGoals : userAwayGoals;
        as = userIsHome ? userAwayGoals : userHomeGoals;
      } else {
        [hs, as] = simScore(getTeamById(f.homeTeamId), getTeamById(f.awayTeamId), true);
      }

      const hRow = standingsMap.get(f.homeTeamId)!;
      const aRow = standingsMap.get(f.awayTeamId)!;
      hRow.played += 1;
      aRow.played += 1;
      hRow.gf += hs;
      hRow.ga += as;
      aRow.gf += as;
      aRow.ga += hs;

      if (hs > as) {
        hRow.won += 1;
        hRow.points += 3;
        aRow.lost += 1;
      } else if (hs < as) {
        aRow.won += 1;
        aRow.points += 3;
        hRow.lost += 1;
      } else {
        hRow.drawn += 1;
        aRow.drawn += 1;
        hRow.points += 1;
        aRow.points += 1;
      }

      if (f.homeTeamId === prev.clubTeamId || f.awayTeamId === prev.clubTeamId) {
        const uGoals = f.homeTeamId === prev.clubTeamId ? hs : as;
        const oGoals = f.homeTeamId === prev.clubTeamId ? as : hs;
        if (uGoals > oGoals) {
          income = 2.5;
          bonusCredits = 2;
          outcomeLabel = `Matchday ${md} Win Bonus & Gate Receipts`;
        } else if (uGoals === oGoals) {
          income = 1.2;
          outcomeLabel = `Matchday ${md} Draw Gate Receipts`;
        } else {
          income = 0.7;
          outcomeLabel = `Matchday ${md} Gate Receipts`;
        }
      }

      return { ...f, homeScore: hs, awayScore: as, played: true };
    });

    const nextMd = md + 1;
    // Transfer window stays open for matchdays 1..3 and reopens after matchday 7
    const transferWindowOpen = nextMd <= 3 || nextMd > 7;

    const nextState: CareerState = {
      ...prev,
      budget: Math.round((prev.budget + income) * 10) / 10,
      currentMatchday: nextMd,
      transferWindowOpen,
      trainingCredits: prev.trainingCredits + bonusCredits,
      standings: Array.from(standingsMap.values()),
      fixtures,
      ledger: income > 0
        ? [
            {
              id: `md_${md}_${Date.now()}`,
              season: prev.season,
              label: outcomeLabel,
              amount: income,
            },
            ...prev.ledger,
          ]
        : prev.ledger,
    };

    saveCareer(nextState);
    return nextState;
  };

  const handlePlayCareerMatch = (fixture: CareerFixture) => {
    if (!career) return;
    const baseClub = getTeamById(career.clubTeamId);
    const userTeam: TeamData = {
      ...baseClub,
      defaultFormation: career.formation,
      defaultCaptainId: career.captainId,
      players: career.squad,
    };
    const oppId =
      fixture.homeTeamId === career.clubTeamId ? fixture.awayTeamId : fixture.homeTeamId;
    const oppTeam = getTeamById(oppId);

    launchMatch(
      {
        mode: 'career_match',
        homeTeam: userTeam,
        awayTeam: oppTeam,
        homeFormation: career.formation,
        awayFormation: oppTeam.defaultFormation,
        homeCaptainId: career.captainId,
        awayCaptainId: oppTeam.defaultCaptainId,
      },
      { careerFixtureId: fixture.id }
    );
  };

  const handleStartNextCareerSeason = () => {
    if (!career) return;
    const sorted = sortCareerStandings(career.standings);
    const pos = sorted.findIndex((s) => s.teamId === career.clubTeamId) + 1;
    const pts = sorted.find((s) => s.teamId === career.clubTeamId)?.points ?? 0;
    const champId = sorted[0]?.teamId ?? career.clubTeamId;
    const prizeMoney = pos === 1 ? 18.0 : pos <= 3 ? 11.0 : 6.0;
    const nextSeason = career.season + 1;

    if (pos === 1) {
      setProfile((p) => {
        const up = { ...p, tournamentsWon: p.tournamentsWon + 1 };
        saveProfile(up);
        return up;
      });
    }

    const next: CareerState = {
      ...career,
      season: nextSeason,
      budget: Math.round((career.budget + prizeMoney) * 10) / 10,
      transferWindowOpen: true,
      currentMatchday: 1,
      trainingCredits: career.trainingCredits + 3,
      marketPool: generateTransferMarket(nextSeason),
      standings: TEAMS.map((t) => ({
        teamId: t.id,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        gf: 0,
        ga: 0,
        points: 0,
      })),
      fixtures: generateSeasonFixtures(TEAMS.map((t) => t.id)),
      seasonHistory: [
        ...career.seasonHistory,
        {
          season: career.season,
          position: pos,
          points: pts,
          championTeamId: champId,
          prizeMoney,
        },
      ],
      ledger: [
        {
          id: `s${nextSeason}_prize`,
          season: career.season,
          label: `Season ${career.season} Position #${pos} Prize Money`,
          amount: prizeMoney,
        },
        ...career.ledger,
      ],
    };

    setCareer(next);
    saveCareer(next);
  };

  const handleBuyCareerPlayer = (player: PlayerData) => {
    if (!career || !career.transferWindowOpen) return;
    const price = player.marketValue ?? calculatePlayerValue(player);
    if (career.budget < price) return;

    const signed: PlayerData = {
      ...player,
      id: `${career.clubTeamId}_signed_${Date.now()}`,
      marketValue: price,
    };

    const next: CareerState = {
      ...career,
      budget: Math.round((career.budget - price) * 10) / 10,
      squad: [signed, ...career.squad],
      marketPool: career.marketPool.filter((m) => m.id !== player.id),
      ledger: [
        {
          id: `buy_${Date.now()}`,
          season: career.season,
          label: `Signed ${player.name} (${player.role})`,
          amount: -price,
        },
        ...career.ledger,
      ],
    };
    setCareer(next);
    saveCareer(next);
  };

  const handleSellCareerPlayer = (playerId: string) => {
    if (!career || !career.transferWindowOpen || career.squad.length <= 11) return;
    const target = career.squad.find((p) => p.id === playerId);
    if (!target) return;
    const val = target.marketValue ?? calculatePlayerValue(target);
    const remaining = career.squad.filter((p) => p.id !== playerId);

    const next: CareerState = {
      ...career,
      budget: Math.round((career.budget + val) * 10) / 10,
      squad: remaining,
      captainId: career.captainId === playerId ? remaining[0].id : career.captainId,
      ledger: [
        {
          id: `sell_${Date.now()}`,
          season: career.season,
          label: `Sold ${target.name} (${target.role})`,
          amount: val,
        },
        ...career.ledger,
      ],
    };
    setCareer(next);
    saveCareer(next);
  };

  const handleTrainCareerPlayer = (playerId: string, boosts: Partial<PlayerAttributes>) => {
    if (!career || career.trainingCredits <= 0) return;
    const clamp = (v: number) => Math.min(99, v);

    const updatedSquad = career.squad.map((p) => {
      if (p.id !== playerId) return p;
      const nextAttrs: PlayerAttributes = {
        speed: clamp(p.attributes.speed + (boosts.speed || 0)),
        shooting: clamp(p.attributes.shooting + (boosts.shooting || 0)),
        passing: clamp(p.attributes.passing + (boosts.passing || 0)),
        dribbling: clamp(p.attributes.dribbling + (boosts.dribbling || 0)),
        defence: clamp(p.attributes.defence + (boosts.defence || 0)),
        stamina: clamp(p.attributes.stamina + (boosts.stamina || 0)),
      };
      const updated = { ...p, attributes: nextAttrs };
      updated.marketValue = calculatePlayerValue(updated);
      return updated;
    });

    const next: CareerState = {
      ...career,
      trainingCredits: career.trainingCredits - 1,
      squad: updatedSquad,
    };
    setCareer(next);
    saveCareer(next);
  };

  const returnFromMatch = () => {
    const mode = activeContextRef.current.mode;
    engineRef.current?.setMenuIdle();
    if (mode === 'tournament') setScreen('tournament');
    else if (mode === 'career_match') setScreen('career');
    else setScreen('menu');
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#070c16]">
      {/* Dedicated Three.js WebGL Mount Container */}
      <div ref={canvasMountRef} className="fixed inset-0 z-0" />

      {screen === 'menu' && (
        <MainMenu
          homeTeam={homeTeam}
          awayTeam={awayTeam}
          homeFormation={homeFormation}
          settings={settings}
          profile={profile}
          onStartQuickMatch={startQuickMatch}
          onStartPenaltyShootout={startPenaltyShootout}
          onStartPractice={startPractice}
          onNavigate={setScreen}
          onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
          onChangeDifficulty={(d) => setSettings((s) => ({ ...s, difficulty: d }))}
        />
      )}

      {screen === 'team_select' && (
        <TeamSelectionModal
          homeTeam={homeTeam}
          awayTeam={awayTeam}
          homeFormation={homeFormation}
          homeCaptainId={homeCaptainId}
          onSelectHomeTeam={(t) => {
            setHomeTeam(t);
            setHomeFormation(t.defaultFormation);
            setHomeCaptainId(t.defaultCaptainId);
            if (t.id === awayTeam.id) {
              setAwayTeam(TEAMS.find((o) => o.id !== t.id) || TEAMS[1]);
            }
          }}
          onSelectAwayTeam={(t) => {
            setAwayTeam(t);
            if (t.id === homeTeam.id) {
              const alt = TEAMS.find((o) => o.id !== t.id) || TEAMS[0];
              setHomeTeam(alt);
              setHomeFormation(alt.defaultFormation);
              setHomeCaptainId(alt.defaultCaptainId);
            }
          }}
          onSelectFormation={setHomeFormation}
          onSelectCaptain={setHomeCaptainId}
          onBack={() => setScreen('menu')}
          onPlayMatch={startQuickMatch}
        />
      )}

      {screen === 'tournament' && (
        <TournamentView
          tournament={tournament}
          defaultUserTeam={homeTeam}
          onStartNewTournament={handleStartNewTournament}
          onPlayTournamentMatch={handlePlayTournamentMatch}
          onResetTournament={() => {
            setTournament(null);
            saveTournament(null);
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'career' && (
        <CareerHub
          career={career}
          onStartCareer={(teamId) => {
            const c = createNewCareer(teamId);
            setCareer(c);
            saveCareer(c);
          }}
          onResetCareer={() => {
            setCareer(null);
            saveCareer(null);
          }}
          onPlayCareerMatch={handlePlayCareerMatch}
          onSimulateMatchday={() => {
            setCareer((prev) => (prev ? applyCareerMatchdayResults(prev, null) : prev));
          }}
          onStartNextSeason={handleStartNextCareerSeason}
          onBuyPlayer={handleBuyCareerPlayer}
          onSellPlayer={handleSellCareerPlayer}
          onTrainPlayer={handleTrainCareerPlayer}
          onChangeFormation={(f) => {
            if (!career) return;
            const next = { ...career, formation: f };
            setCareer(next);
            saveCareer(next);
          }}
          onChangeCaptain={(id) => {
            if (!career) return;
            const next = { ...career, captainId: id };
            setCareer(next);
            saveCareer(next);
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'settings' && (
        <SettingsModal
          settings={settings}
          onUpdate={setSettings}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'profile' && (
        <ProfileView
          profile={profile}
          onUpdateManagerName={(name) => {
            setProfile((p) => {
              const next = { ...p, managerName: name };
              saveProfile(next);
              return next;
            });
          }}
          onResetProfile={() => {
            setProfile(DEFAULT_PROFILE);
            saveProfile(DEFAULT_PROFILE);
          }}
          onBack={() => setScreen('menu')}
        />
      )}

      {screen === 'match' && hud && (
        <MatchHud
          hud={hud}
          homeTeam={activeMatchHome}
          awayTeam={activeMatchAway}
          settings={settings}
          onPause={() => engineRef.current?.pauseMatch()}
          onResume={() => engineRef.current?.resumeMatch()}
          onResumeSecondHalf={() => engineRef.current?.resumeSecondHalf()}
          onRestart={() => {
            if (activeContextRef.current.lastConfig) {
              engineRef.current?.startMatch(activeContextRef.current.lastConfig);
            }
          }}
          onQuitToMenu={returnFromMatch}
          onToggleMute={() => setSettings((s) => ({ ...s, muted: !s.muted }))}
          onJoystickMove={(x, y) => engineRef.current?.setTouchJoystick(x, y)}
          onSprintChange={(active) => engineRef.current?.setTouchSprint(active)}
          onShootPress={() => engineRef.current?.triggerShootPress()}
          onShootRelease={() => engineRef.current?.triggerShootRelease()}
          onPass={() => engineRef.current?.triggerPass()}
          onSwitchPlayer={() => engineRef.current?.triggerSwitchPlayer()}
          onPenaltyDive={(dir) => engineRef.current?.triggerPenaltyDive(dir)}
          onPracticeDrillChange={(d) => engineRef.current?.setPracticeDrill(d)}
          onPracticeReset={() => engineRef.current?.resetPracticeBall()}
        />
      )}
    </div>
  );
}
