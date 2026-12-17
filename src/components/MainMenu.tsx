import React from 'react';
import {
  Briefcase,
  Play,
  Settings,
  Shield,
  Target,
  Trophy,
  User,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import { Difficulty, FormationId, GameScreen, GameSettings, PlayerProfile, TeamData } from '../types/game';

interface MainMenuProps {
  homeTeam: TeamData;
  awayTeam: TeamData;
  homeFormation: FormationId;
  settings: GameSettings;
  profile: PlayerProfile;
  onStartQuickMatch: () => void;
  onStartPenaltyShootout: () => void;
  onStartPractice: () => void;
  onNavigate: (screen: GameScreen) => void;
  onToggleMute: () => void;
  onChangeDifficulty: (d: Difficulty) => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  homeTeam,
  awayTeam,
  homeFormation,
  settings,
  profile,
  onStartQuickMatch,
  onStartPenaltyShootout,
  onStartPractice,
  onNavigate,
  onToggleMute,
  onChangeDifficulty,
}) => {
  const click = (fn: () => void) => {
    soundEngine.unlock();
    soundEngine.playButtonClick();
    fn();
  };

  return (
    <div className="fixed inset-0 z-10 flex flex-col justify-between p-4 sm:p-8 pointer-events-none bg-gradient-to-r from-[#060b14]/92 via-[#070d18]/72 to-[#060b14]/35">
      {/* Top Bar */}
      <header className="flex items-center justify-between gap-4 pointer-events-auto">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-emerald-500 flex items-center justify-center text-slate-950 font-display font-extrabold text-xl tracking-tight">
            UFC
          </div>
          <div>
            <h1 className="font-display font-extrabold text-2xl sm:text-3xl tracking-wide text-white leading-none">
              ULTIMATE FOOTBALL CHAMPIONSHIP
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {profile.managerName} · {profile.wins}W {profile.draws}D {profile.losses}L · {profile.tournamentsWon} Cups
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center bg-[#0d1626] border border-slate-800 rounded-lg p-1">
            {(['easy', 'medium', 'hard'] as Difficulty[]).map((d) => (
              <button
                key={d}
                onClick={() => click(() => onChangeDifficulty(d))}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md capitalize transition-colors cursor-pointer whitespace-nowrap ${
                  settings.difficulty === d
                    ? 'bg-emerald-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {d}
              </button>
            ))}
          </div>

          <button
            onClick={() => click(onToggleMute)}
            aria-label={settings.muted ? 'Unmute audio' : 'Mute audio'}
            className="p-2.5 rounded-lg bg-[#0d1626] border border-slate-800 text-slate-200 hover:border-emerald-500/60 hover:text-white transition-colors cursor-pointer"
          >
            {settings.muted ? <VolumeX className="w-5 h-5" /> : <Volume2 className="w-5 h-5" />}
          </button>

          <button
            onClick={() => click(() => onNavigate('settings'))}
            aria-label="Settings"
            className="p-2.5 rounded-lg bg-[#0d1626] border border-slate-800 text-slate-200 hover:border-emerald-500/60 hover:text-white transition-colors cursor-pointer"
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Grid */}
      <div className="my-auto grid grid-cols-1 lg:grid-cols-12 gap-6 items-end max-w-6xl w-full pointer-events-auto">
        {/* Primary Navigation Column */}
        <div className="lg:col-span-6 space-y-3">
          {/* Primary CTA: Play Match */}
          <button
            onClick={() => click(onStartQuickMatch)}
            className="w-full group flex items-center justify-between px-6 py-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-all duration-150 cursor-pointer shadow-lg shadow-emerald-950/50"
          >
            <div className="flex items-center gap-4 text-left">
              <div className="w-11 h-11 rounded-lg bg-slate-950/15 flex items-center justify-center">
                <Play className="w-6 h-6 fill-current" />
              </div>
              <div>
                <div className="font-display font-extrabold text-2xl tracking-wide leading-none">
                  PLAY MATCH
                </div>
                <div className="text-xs font-semibold text-slate-900/80 mt-1">
                  11v11 Kick-Off · {homeTeam.shortName} vs {awayTeam.shortName} · {homeFormation}
                </div>
              </div>
            </div>
            <span className="font-display font-bold text-sm tracking-wider px-3 py-1 rounded bg-slate-950/15 group-hover:translate-x-0.5 transition-transform">
              KICK OFF
            </span>
          </button>

          {/* Secondary Modes Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={() => click(() => onNavigate('career'))}
              className="flex items-center gap-3.5 px-4 py-3.5 rounded-xl bg-[#0c1526]/95 border border-slate-800 hover:border-emerald-500/70 text-left transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                <Briefcase className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-lg text-white leading-tight">
                  CAREER & MANAGER HUB
                </div>
                <div className="text-xs text-slate-400 truncate">
                  Transfers · Training · Seasons
                </div>
              </div>
            </button>

            <button
              onClick={() => click(() => onNavigate('tournament'))}
              className="flex items-center gap-3.5 px-4 py-3.5 rounded-xl bg-[#0c1526]/95 border border-slate-800 hover:border-emerald-500/70 text-left transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-amber-500/15 text-amber-400 flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-lg text-white leading-tight">
                  TOURNAMENT MODE
                </div>
                <div className="text-xs text-slate-400 truncate">
                  8-Club Knockout Cup
                </div>
              </div>
            </button>

            <button
              onClick={() => click(onStartPenaltyShootout)}
              className="flex items-center gap-3.5 px-4 py-3.5 rounded-xl bg-[#0c1526]/95 border border-slate-800 hover:border-emerald-500/70 text-left transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                <Target className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-lg text-white leading-tight">
                  PENALTY SHOOTOUT
                </div>
                <div className="text-xs text-slate-400 truncate">
                  Strike &amp; Goalkeeper Saves
                </div>
              </div>
            </button>

            <button
              onClick={() => click(onStartPractice)}
              className="flex items-center gap-3.5 px-4 py-3.5 rounded-xl bg-[#0c1526]/95 border border-slate-800 hover:border-emerald-500/70 text-left transition-colors cursor-pointer"
            >
              <div className="w-10 h-10 rounded-lg bg-violet-500/15 text-violet-400 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="font-display font-bold text-lg text-white leading-tight">
                  PRACTICE MODE
                </div>
                <div className="text-xs text-slate-400 truncate">
                  Shooting · Passing · Dribbling
                </div>
              </div>
            </button>
          </div>

          {/* Management & Utility Row */}
          <div className="grid grid-cols-3 gap-3">
            <button
              onClick={() => click(() => onNavigate('team_select'))}
              className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-[#0c1526]/95 border border-slate-800 hover:border-slate-600 text-sm font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Team Selection</span>
            </button>

            <button
              onClick={() => click(() => onNavigate('profile'))}
              className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-[#0c1526]/95 border border-slate-800 hover:border-slate-600 text-sm font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <User className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Profile &amp; Stats</span>
            </button>

            <button
              onClick={() => click(() => onNavigate('settings'))}
              className="flex items-center justify-center gap-2 px-3 py-3 rounded-xl bg-[#0c1526]/95 border border-slate-800 hover:border-slate-600 text-sm font-semibold text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Settings</span>
            </button>
          </div>
        </div>

        {/* Matchup Preview Card */}
        <div className="lg:col-span-5 lg:col-start-8 hidden sm:block">
          <div className="rounded-xl bg-[#0b1322]/95 border border-slate-800 p-5">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-4">
              <span>Selected Matchup</span>
              <span>{settings.matchMinutes} Min · {settings.difficulty.toUpperCase()}</span>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center font-display font-extrabold text-lg text-white border border-white/15 shrink-0"
                  style={{ backgroundColor: homeTeam.primaryColor }}
                >
                  {homeTeam.shortName}
                </div>
                <div className="min-w-0">
                  <div className="font-display font-bold text-xl text-white truncate">
                    {homeTeam.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    OVR {homeTeam.rating} · {homeFormation}
                  </div>
                </div>
              </div>

              <span className="font-display font-extrabold text-xl text-slate-500 shrink-0">
                VS
              </span>

              <div className="flex items-center gap-3 min-w-0 text-right">
                <div className="min-w-0">
                  <div className="font-display font-bold text-xl text-white truncate">
                    {awayTeam.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    OVR {awayTeam.rating} · {awayTeam.defaultFormation}
                  </div>
                </div>
                <div
                  className="w-12 h-12 rounded-lg flex items-center justify-center font-display font-extrabold text-lg text-white border border-white/15 shrink-0"
                  style={{ backgroundColor: awayTeam.primaryColor }}
                >
                  {awayTeam.shortName}
                </div>
              </div>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-xs text-slate-400">
              <span>Controls: WASD / Arrows · Space Shoot · J Pass · K Sprint · L Switch</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="flex items-center justify-between text-xs text-slate-500 pointer-events-auto">
        <span>Match Controls: WASD Move · Space Shoot · J Pass · K Sprint · L Switch Player</span>
        <span className="hidden sm:inline">Touch Joystick Supported on Mobile</span>
      </footer>
    </div>
  );
};
