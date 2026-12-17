import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createCommentary } from '../audio/commentary';
import { soundEngine } from '../audio/soundEngine';
import { assignPlayersToFormation, getTeamById } from '../data/teams';
import {
  CommentaryCategory,
  CommentaryItem,
  Difficulty,
  FormationId,
  GameMode,
  GameSettings,
  MatchHudState,
  PlayerData,
  PlayerRole,
  PracticeDrill,
  SetPieceType,
  TeamData,
  TeamMatchStats,
} from '../types/game';
import {
  BALL_RADIUS,
  GOAL_DEPTH,
  GOAL_HALF_W,
  GOAL_HEIGHT,
  GRAVITY,
  PENALTY_SPOT_DIST,
  PITCH_HALF_L,
  PITCH_HALF_W,
  PLAYER_COLLISION_R,
} from './constants';
import { createPlayerRig, createStadium, PlayerVisualRig, StadiumRig } from './models';
import { createSoccerBallTexture } from './textures';

interface SimPlayer {
  id: string;
  teamSide: 'home' | 'away';
  data: PlayerData;
  role: PlayerRole;
  isCaptain: boolean;
  homePos: THREE.Vector3; // formation anchor when defending/neutral
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  facing: number; // yaw radians
  stamina: number; // 0..100
  stridePhase: number;
  kickAnimTimer: number;
  diveTimer: number;
  diveDir: number; // -1 left, 1 right, 0 center
  celebrateTimer: number;
  yellowCards: number;
  redCarded: boolean;
  rig: PlayerVisualRig;
}

export interface MatchEngineCallbacks {
  onHudUpdate: (state: MatchHudState) => void;
  onMatchFinish: (state: MatchHudState) => void;
}

export interface StartMatchConfig {
  mode: GameMode;
  homeTeam: TeamData;
  awayTeam: TeamData;
  homeFormation: FormationId;
  awayFormation: FormationId;
  homeCaptainId: string;
  awayCaptainId: string;
  practiceDrill?: PracticeDrill;
}

function emptyStats(): TeamMatchStats {
  return {
    goals: 0,
    shots: 0,
    shotsOnTarget: 0,
    passesAttempted: 0,
    passesCompleted: 0,
    tackles: 0,
    fouls: 0,
    yellowCards: 0,
    redCards: 0,
    corners: 0,
    possessionTime: 0,
  };
}

// Reusable module-scope math objects (zero GC inside render loop)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _camLookCurrent = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export class MatchEngine {
  private container: HTMLElement;
  private callbacks: MatchEngineCallbacks;
  private settings: GameSettings;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private isSoftwareGl = false;
  private frameId = 0;
  private clock = new THREE.Clock();
  private disposed = false;

  private stadium!: StadiumRig;
  private ballGroup!: THREE.Group;
  private ballMesh!: THREE.Mesh;
  private ballShadow!: THREE.Mesh;
  private ballPos = new THREE.Vector3(0, BALL_RADIUS, 0);
  private ballVel = new THREE.Vector3(0, 0, 0);
  private lastTouchSide: 'home' | 'away' = 'home';
  private lastTouchPlayer: SimPlayer | null = null;
  private ballOwner: SimPlayer | null = null;
  private pickupCooldown = 0;

  // Penalty & Practice visual aids
  private aimMarker!: THREE.Mesh;
  private practiceTarget!: THREE.Mesh;
  private practiceTargetPos = new THREE.Vector3(0, 0.05, -24);

  // Actors
  private players: SimPlayer[] = [];
  private controlledPlayer: SimPlayer | null = null;

  // Match state
  private config: StartMatchConfig | null = null;
  private phase: MatchHudState['phase'] = 'menu_idle';
  private prePausePhase: MatchHudState['phase'] = 'playing';
  private mode: GameMode = 'quick_match';
  private half: 1 | 2 = 1;
  private elapsedSeconds = 0;
  private halfDurationSeconds = 90;
  private homeScore = 0;
  private awayScore = 0;
  private homeStats: TeamMatchStats = emptyStats();
  private awayStats: TeamMatchStats = emptyStats();

  private phaseTimer = 0;
  private bannerTitle: string | null = null;
  private bannerSubtitle: string | null = null;
  private setPieceLabel: string | null = null;
  private pendingSetPiece: {
    type: SetPieceType;
    team: 'home' | 'away';
    spot: THREE.Vector3;
  } | null = null;

  // Commentary
  private latestCommentary: CommentaryItem | null = null;
  private lastCommentaryTime = 0;

  // Penalty Shootout state
  private penaltyRound = 1;
  private penaltyTurn: 'home' | 'away' = 'home';
  private penaltyHomeResults: ('goal' | 'miss' | 'pending')[] = ['pending', 'pending', 'pending', 'pending', 'pending'];
  private penaltyAwayResults: ('goal' | 'miss' | 'pending')[] = ['pending', 'pending', 'pending', 'pending', 'pending'];
  private penaltyHomeScore = 0;
  private penaltyAwayScore = 0;
  private penaltyAimX = 0; // -1..1
  private penaltyUserDive: -1 | 0 | 1 = 0;
  private penaltyShotResolved = false;

  // Practice state
  private practiceDrill: PracticeDrill = 'free_play';
  private practiceScore = 0;
  private practiceStreak = 0;

  // Input state
  private keys = new Set<string>();
  private joyX = 0;
  private joyY = 0;
  private touchSprint = false;
  private isChargingShot = false;
  private shotCharge = 0;
  private hudEmitAccum = 0;
  private tackleCooldown = 0;
  private aiShotCooldown = 0;

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    callbacks: MatchEngineCallbacks
  ) {
    this.container = container;
    this.settings = settings;
    this.callbacks = callbacks;
    this.initScene();
    this.bindEvents();
    this.startLoop();
  }

  private initScene() {
    this.isSoftwareGl = (() => {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2)
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyBg = new THREE.Color(0x07101f);
    this.scene.background = skyBg;
    this.scene.fog = new THREE.FogExp2(0x07101f, 0.0042);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 420);
    this.camera.position.set(28, 22, 34);
    this.camera.lookAt(0, 0, 0);

    // Studio environment reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmremGenerator.fromScene(
      new RoomEnvironment(),
      0.04
    ).texture;
    pmremGenerator.dispose();

    // Balanced Stadium Lighting Rig (Key + Hemisphere Fill + Rim)
    const hemi = new THREE.HemisphereLight(0x93c5fd, 0x0f2e1c, 0.85);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff5e4, 2.2);
    keyLight.position.set(36, 54, 28);
    keyLight.castShadow = !this.isSoftwareGl;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 10;
    keyLight.shadow.camera.far = 150;
    keyLight.shadow.camera.left = -58;
    keyLight.shadow.camera.right = 58;
    keyLight.shadow.camera.top = 58;
    keyLight.shadow.camera.bottom = -58;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    this.scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xbae6fd, 0.9);
    rimLight.position.set(-40, 32, -38);
    this.scene.add(rimLight);

    // Build 3D Stadium
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.stadium = createStadium(maxAniso);
    this.scene.add(this.stadium.root);

    // Build Soccer Ball
    this.ballGroup = new THREE.Group();
    const ballTex = createSoccerBallTexture(maxAniso);
    const ballMat = new THREE.MeshStandardMaterial({
      map: ballTex,
      roughness: 0.36,
      metalness: 0.08,
    });
    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(BALL_RADIUS, 24, 20),
      ballMat
    );
    this.ballMesh.castShadow = true;
    this.ballGroup.add(this.ballMesh);
    this.scene.add(this.ballGroup);

    // Ball ground shadow
    this.ballShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.85),
      new THREE.MeshBasicMaterial({
        map: this.stadium.shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.6,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
    );
    this.ballShadow.rotation.x = -Math.PI / 2;
    this.ballShadow.position.y = 0.02;
    this.scene.add(this.ballShadow);

    // Penalty aim target ring
    this.aimMarker = new THREE.Mesh(
      new THREE.RingGeometry(0.28, 0.42, 24),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.9,
      })
    );
    this.aimMarker.position.set(0, 1.15, -PITCH_HALF_L + 0.1);
    this.aimMarker.visible = false;
    this.scene.add(this.aimMarker);

    // Practice drill ground target
    this.practiceTarget = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.5, 32),
      new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
      })
    );
    this.practiceTarget.rotation.x = -Math.PI / 2;
    this.practiceTarget.position.copy(this.practiceTargetPos);
    this.practiceTarget.visible = false;
    this.scene.add(this.practiceTarget);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Spawn idle showcase teams for Menu background
    const defaultHome = getTeamById('apex_united');
    const defaultAway = getTeamById('crimson_dynamo');
    this.spawnTeams({
      mode: 'quick_match',
      homeTeam: defaultHome,
      awayTeam: defaultAway,
      homeFormation: defaultHome.defaultFormation,
      awayFormation: defaultAway.defaultFormation,
      homeCaptainId: defaultHome.defaultCaptainId,
      awayCaptainId: defaultAway.defaultCaptainId,
    });
    this.phase = 'menu_idle';
  }

  private bindEvents() {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
  };

  private handleResize = () => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (this.phase !== 'menu_idle') {
        e.preventDefault();
      }
    }

    if (e.repeat) return;
    this.keys.add(code);
    soundEngine.unlock();

    if (this.phase === 'menu_idle') return;

    if (code === 'Space') {
      this.onShootPress();
    } else if (code === 'KeyJ') {
      this.onPassPress();
    } else if (code === 'KeyL') {
      this.onSwitchPlayer();
    }
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
    if (e.code === 'Space') {
      this.onShootRelease();
    }
  };

  public updateSettings(settings: GameSettings) {
    this.settings = settings;
    soundEngine.setSettings({
      muted: settings.muted,
      masterVolume: settings.masterVolume,
      sfxVolume: settings.sfxVolume,
      crowdVolume: settings.crowdVolume,
    });
  }

  public setTouchJoystick(x: number, y: number) {
    this.joyX = Math.max(-1, Math.min(1, x));
    this.joyY = Math.max(-1, Math.min(1, y));
  }

  public setTouchSprint(active: boolean) {
    this.touchSprint = active;
  }

  public triggerShootPress() {
    soundEngine.unlock();
    this.onShootPress();
  }

  public triggerShootRelease() {
    this.onShootRelease();
  }

  public triggerPass() {
    soundEngine.unlock();
    this.onPassPress();
  }

  public triggerSwitchPlayer() {
    soundEngine.unlock();
    this.onSwitchPlayer();
  }

  public triggerPenaltyDive(dir: -1 | 0 | 1) {
    if (this.phase === 'penalty_aim' && this.penaltyTurn === 'away') {
      this.penaltyUserDive = dir;
    }
  }

  public setPracticeDrill(drill: PracticeDrill) {
    this.practiceDrill = drill;
    this.practiceScore = 0;
    this.practiceStreak = 0;
    this.setupPracticeScenario();
    this.emitHud();
  }

  public resetPracticeBall() {
    if (this.mode === 'practice') {
      this.setupPracticeScenario();
      this.emitHud();
    }
  }

  public setMenuIdle() {
    this.phase = 'menu_idle';
    this.aimMarker.visible = false;
    this.practiceTarget.visible = false;
    this.bannerTitle = null;
    this.bannerSubtitle = null;
    soundEngine.setCrowdExcitement(0.1);
  }

  public pauseMatch() {
    if (
      this.phase === 'playing' ||
      this.phase === 'kickoff' ||
      this.phase === 'set_piece' ||
      this.phase === 'practice' ||
      this.phase === 'penalty_aim'
    ) {
      this.prePausePhase = this.phase;
      this.phase = 'paused';
      this.emitHud();
    }
  }

  public resumeMatch() {
    if (this.phase === 'paused') {
      this.phase = this.prePausePhase;
      this.emitHud();
    }
  }

  public resumeSecondHalf() {
    if (this.phase !== 'half_time') return;
    this.half = 2;
    this.elapsedSeconds = this.halfDurationSeconds;
    this.resetForKickoff('away');
    this.phase = 'kickoff';
    this.phaseTimer = 1.25;
    this.bannerTitle = 'SECOND HALF';
    this.bannerSubtitle = `${this.config?.awayTeam.shortName} Kick-Off`;
    soundEngine.playWhistle('kickoff');
    this.triggerCommentary('kickoff', {
      teamName: this.config?.awayTeam.name,
    });
    this.emitHud();
  }

  public startMatch(config: StartMatchConfig) {
    soundEngine.unlock();
    soundEngine.startAmbience();
    this.config = config;
    this.mode = config.mode;
    this.half = 1;
    this.elapsedSeconds = 0;
    this.halfDurationSeconds = (this.settings.matchMinutes * 60) / 2;
    this.homeScore = 0;
    this.awayScore = 0;
    this.homeStats = emptyStats();
    this.awayStats = emptyStats();
    this.bannerTitle = null;
    this.bannerSubtitle = null;
    this.setPieceLabel = null;
    this.pendingSetPiece = null;
    this.latestCommentary = null;
    this.isChargingShot = false;
    this.shotCharge = 0;
    this.aimMarker.visible = false;
    this.practiceTarget.visible = false;

    this.spawnTeams(config);

    if (config.mode === 'penalty_shootout') {
      this.startPenaltyShootout();
    } else if (config.mode === 'practice') {
      this.practiceDrill = config.practiceDrill || 'free_play';
      this.practiceScore = 0;
      this.practiceStreak = 0;
      this.phase = 'practice';
      this.setupPracticeScenario();
    } else {
      this.resetForKickoff('home');
      this.phase = 'kickoff';
      this.phaseTimer = 1.35;
      this.bannerTitle = 'KICK-OFF';
      this.bannerSubtitle = `${config.homeTeam.name} vs ${config.awayTeam.name}`;
      soundEngine.playWhistle('kickoff');
      this.triggerCommentary('kickoff', {
        teamName: config.homeTeam.name,
      });
    }

    this.emitHud();
  }

  private clearPlayers() {
    this.players.forEach((p) => {
      this.scene.remove(p.rig.root);
    });
    this.players = [];
    this.controlledPlayer = null;
  }

  private spawnTeams(config: StartMatchConfig) {
    this.clearPlayers();

    const spawnSide = (
      side: 'home' | 'away',
      team: TeamData,
      formation: FormationId,
      captainId: string
    ) => {
      const assigned = assignPlayersToFormation(team.players, formation);
      assigned.forEach(({ player, slot }) => {
        const isGoalie = slot.role === 'GK';
        const isCaptain = player.id === captainId;
        const rig = createPlayerRig({
          primaryColor: isGoalie ? team.gkColor : team.primaryColor,
          secondaryColor: team.secondaryColor,
          skinColor: player.skinColor,
          hairColor: player.hairColor,
          isGoalie,
          isCaptain,
          shadowTex: this.stadium.shadowTex,
        });

        // Home defends +Z (own goal at +PITCH_HALF_L), attacks -Z
        // Away defends -Z (own goal at -PITCH_HALF_L), attacks +Z
        const x = slot.x * (PITCH_HALF_W - 3.5);
        const z =
          side === 'home'
            ? PITCH_HALF_L - slot.z * PITCH_HALF_L
            : -PITCH_HALF_L + slot.z * PITCH_HALF_L;

        const homePos = new THREE.Vector3(x, 0, z);
        rig.root.position.copy(homePos);
        this.scene.add(rig.root);

        this.players.push({
          id: `${side}_${player.id}`,
          teamSide: side,
          data: player,
          role: slot.role,
          isCaptain,
          homePos,
          pos: homePos.clone(),
          vel: new THREE.Vector3(),
          facing: side === 'home' ? Math.PI : 0,
          stamina: 100,
          stridePhase: Math.random() * Math.PI * 2,
          kickAnimTimer: 0,
          diveTimer: 0,
          diveDir: 0,
          celebrateTimer: 0,
          yellowCards: 0,
          redCarded: false,
          rig,
        });
      });
    };

    spawnSide('home', config.homeTeam, config.homeFormation, config.homeCaptainId);
    spawnSide('away', config.awayTeam, config.awayFormation, config.awayCaptainId);

    this.selectControlledPlayer(
      this.players.find((p) => p.teamSide === 'home' && p.role === 'FWD') ||
        this.players.find((p) => p.teamSide === 'home' && p.role !== 'GK') ||
        this.players[0]
    );
  }

  private selectControlledPlayer(p: SimPlayer | null) {
    if (this.controlledPlayer) {
      this.controlledPlayer.rig.selectionRing.visible = false;
    }
    this.controlledPlayer = p;
    if (p) {
      p.rig.selectionRing.visible = true;
    }
  }

  private resetForKickoff(kickingSide: 'home' | 'away') {
    this.ballOwner = null;
    this.ballPos.set(0, BALL_RADIUS, 0);
    this.ballVel.set(0, 0, 0);
    this.pickupCooldown = 0.25;
    this.lastTouchSide = kickingSide;

    let kickerAssigned = false;
    this.players.forEach((p) => {
      if (p.redCarded) {
        p.rig.root.visible = false;
        return;
      }
      p.vel.set(0, 0, 0);
      p.diveTimer = 0;
      p.celebrateTimer = 0;
      p.rig.bodyGroup.rotation.set(0, 0, 0);
      p.rig.bodyGroup.position.set(0, 0, 0);

      if (!kickerAssigned && p.teamSide === kickingSide && p.role === 'FWD') {
        p.pos.set(0, 0, kickingSide === 'home' ? 1.4 : -1.4);
        kickerAssigned = true;
        if (kickingSide === 'home') {
          this.selectControlledPlayer(p);
        }
      } else {
        // Keep players in their own half at kickoff
        const z =
          p.teamSide === 'home'
            ? Math.max(2.5, p.homePos.z)
            : Math.min(-2.5, p.homePos.z);
        p.pos.set(p.homePos.x, 0, z);
      }
      p.facing = p.teamSide === 'home' ? Math.PI : 0;
      p.rig.root.position.copy(p.pos);
    });

    if (kickingSide !== 'home') {
      const nearestHome = this.findNearestPlayer('home', this.ballPos, true);
      if (nearestHome) this.selectControlledPlayer(nearestHome);
    }
  }

  private setupPracticeScenario() {
    this.ballOwner = null;
    this.ballVel.set(0, 0, 0);
    this.pickupCooldown = 0.1;

    // Position home players and only keep away GK for crisp drills
    this.players.forEach((p) => {
      p.vel.set(0, 0, 0);
      p.diveTimer = 0;
      p.celebrateTimer = 0;
      p.rig.bodyGroup.rotation.set(0, 0, 0);

      if (p.teamSide === 'away' && p.role !== 'GK') {
        p.rig.root.visible = this.practiceDrill === 'free_play';
        p.pos.copy(p.homePos);
      } else {
        p.rig.root.visible = true;
        p.pos.copy(p.homePos);
      }
      p.rig.root.position.copy(p.pos);
    });

    const striker =
      this.players.find((p) => p.teamSide === 'home' && p.role === 'FWD') ||
      this.players[9];
    if (striker) {
      striker.pos.set(0, 0, -18);
      striker.facing = Math.PI;
      striker.rig.root.position.copy(striker.pos);
      this.selectControlledPlayer(striker);
    }
    this.ballPos.set(0, BALL_RADIUS, -19.2);

    if (this.practiceDrill === 'passing' || this.practiceDrill === 'dribbling') {
      this.practiceTarget.visible = true;
      this.movePracticeTarget();
    } else {
      this.practiceTarget.visible = false;
    }

    this.bannerTitle = 'PRACTICE MODE';
    this.bannerSubtitle =
      this.practiceDrill === 'shooting'
        ? 'Strike past the keeper to build your streak'
        : this.practiceDrill === 'passing'
          ? 'Pass into the highlighted target zone'
          : this.practiceDrill === 'dribbling'
            ? 'Dribble through the golden target zones'
            : 'Free pitch training — test shooting, passing & movement';
    this.phaseTimer = 2.4;
  }

  private movePracticeTarget() {
    const x = (Math.random() - 0.5) * (PITCH_HALF_W * 1.2);
    const z = -6 - Math.random() * 28;
    this.practiceTargetPos.set(x, 0.05, z);
    this.practiceTarget.position.copy(this.practiceTargetPos);
  }

  private startPenaltyShootout() {
    this.penaltyRound = 1;
    this.penaltyTurn = 'home';
    this.penaltyHomeResults = ['pending', 'pending', 'pending', 'pending', 'pending'];
    this.penaltyAwayResults = ['pending', 'pending', 'pending', 'pending', 'pending'];
    this.penaltyHomeScore = 0;
    this.penaltyAwayScore = 0;
    this.setupPenaltyKick();
  }

  private setupPenaltyKick() {
    this.ballOwner = null;
    this.ballVel.set(0, 0, 0);
    this.ballPos.set(0, BALL_RADIUS, -PITCH_HALF_L + PENALTY_SPOT_DIST);
    this.penaltyAimX = 0;
    this.penaltyUserDive = 0;
    this.penaltyShotResolved = false;
    this.isChargingShot = false;
    this.shotCharge = 0;

    // Hide everyone except taker and GK
    const taker =
      this.players.find((p) => p.teamSide === this.penaltyTurn && p.role === 'FWD') ||
      this.players.find((p) => p.teamSide === this.penaltyTurn && p.role !== 'GK')!;
    const gkSide = this.penaltyTurn === 'home' ? 'away' : 'home';
    const gk = this.players.find((p) => p.teamSide === gkSide && p.role === 'GK')!;

    this.players.forEach((p) => {
      p.vel.set(0, 0, 0);
      p.diveTimer = 0;
      p.rig.bodyGroup.rotation.set(0, 0, 0);
      p.rig.root.visible = p === taker || p === gk;
    });

    taker.pos.set(0, 0, -PITCH_HALF_L + PENALTY_SPOT_DIST + 2.6);
    taker.facing = Math.PI;
    taker.rig.root.position.copy(taker.pos);

    gk.pos.set(0, 0, -PITCH_HALF_L + 0.55);
    gk.facing = 0;
    gk.rig.root.position.copy(gk.pos);

    this.selectControlledPlayer(this.penaltyTurn === 'home' ? taker : gk);
    this.aimMarker.visible = this.penaltyTurn === 'home';
    this.aimMarker.position.set(0, 1.15, -PITCH_HALF_L + 0.12);

    this.phase = 'penalty_aim';
    this.phaseTimer = this.penaltyTurn === 'away' ? 1.85 : 0;
    soundEngine.playWhistle('kickoff');
  }

  private getMatchMinute(): number {
    const totalMatchDuration = this.halfDurationSeconds * 2;
    if (totalMatchDuration <= 0) return 1;
    return Math.max(1, Math.min(90, Math.round((this.elapsedSeconds / totalMatchDuration) * 90)));
  }

  private triggerCommentary(
    category: CommentaryCategory,
    opts: {
      playerName?: string;
      teamName?: string;
      opponentName?: string;
      detail?: string;
    } = {}
  ) {
    const now = performance.now();
    // Avoid overlapping calm lines too quickly; high-impact moments always fire
    if (
      category !== 'goal' &&
      category !== 'save' &&
      category !== 'card' &&
      category !== 'halftime' &&
      category !== 'fulltime' &&
      now - this.lastCommentaryTime < 2200
    ) {
      return;
    }
    this.lastCommentaryTime = now;
    this.latestCommentary = createCommentary(
      category,
      {
        minute: this.getMatchMinute(),
        homeScore: this.homeScore,
        awayScore: this.awayScore,
        ...opts,
      },
      this.settings.commentaryVoice
    );
  }

  private getDifficultyParams(): {
    reaction: number;
    speedMul: number;
    accuracy: number;
    gkReach: number;
  } {
    const d: Difficulty = this.settings.difficulty;
    if (d === 'easy') {
      return { reaction: 0.72, speedMul: 0.82, accuracy: 0.72, gkReach: 0.78 };
    }
    if (d === 'hard') {
      return { reaction: 1.18, speedMul: 1.06, accuracy: 0.94, gkReach: 1.15 };
    }
    return { reaction: 0.96, speedMul: 0.94, accuracy: 0.84, gkReach: 0.96 };
  }

  private onShootPress() {
    if (this.phase === 'penalty_aim') {
      if (this.penaltyTurn === 'home') {
        this.isChargingShot = true;
        this.shotCharge = 0.2;
      }
      return;
    }

    if (this.phase !== 'playing' && this.phase !== 'practice') return;

    if (this.ballOwner && this.ballOwner.teamSide === 'home') {
      this.isChargingShot = true;
      this.shotCharge = 0.22;
    } else if (this.controlledPlayer) {
      // Defending lunge / tackle attempt
      this.attemptTackle(this.controlledPlayer);
    }
  }

  private onShootRelease() {
    if (!this.isChargingShot) return;
    this.isChargingShot = false;
    const power = Math.max(0.25, Math.min(1, this.shotCharge));
    this.shotCharge = 0;

    if (this.phase === 'penalty_aim' && this.penaltyTurn === 'home') {
      this.executePenaltyShot(power);
      return;
    }

    if (
      (this.phase === 'playing' || this.phase === 'practice') &&
      this.ballOwner &&
      this.ballOwner.teamSide === 'home'
    ) {
      this.kickShot(this.ballOwner, power);
    }
  }

  private onPassPress() {
    if (this.phase !== 'playing' && this.phase !== 'practice') return;
    if (this.ballOwner && this.ballOwner.teamSide === 'home') {
      this.executePass(this.ballOwner);
    } else if (this.controlledPlayer) {
      this.attemptTackle(this.controlledPlayer);
    }
  }

  private onSwitchPlayer() {
    if (this.phase !== 'playing' && this.phase !== 'practice') return;
    if (this.ballOwner && this.ballOwner.teamSide === 'home') return;

    const candidates = this.players
      .filter((p) => p.teamSide === 'home' && !p.redCarded && p !== this.controlledPlayer && p.role !== 'GK')
      .sort((a, b) => a.pos.distanceToSquared(this.ballPos) - b.pos.distanceToSquared(this.ballPos));

    if (candidates.length > 0) {
      this.selectControlledPlayer(candidates[0]);
      soundEngine.playButtonClick();
    }
  }

  private executePenaltyShot(power: number) {
    this.aimMarker.visible = false;
    const taker = this.players.find((p) => p.teamSide === this.penaltyTurn && p.rig.root.visible && p.role !== 'GK');
    const gkSide = this.penaltyTurn === 'home' ? 'away' : 'home';
    const gk = this.players.find((p) => p.teamSide === gkSide && p.role === 'GK');
    if (!taker || !gk) return;

    taker.kickAnimTimer = 0.35;
    const targetX = this.penaltyAimX * (GOAL_HALF_W - 0.35);
    const targetY = 0.4 + power * 1.85;
    const speed = 22 + power * 14;

    const dir = _v1.set(targetX - this.ballPos.x, targetY - this.ballPos.y, -PITCH_HALF_L - this.ballPos.z).normalize();
    this.ballVel.copy(dir).multiplyScalar(speed);
    this.lastTouchSide = this.penaltyTurn;
    this.lastTouchPlayer = taker;
    soundEngine.playKick(0.85 + power * 0.3);

    // GK Dive decision
    let diveChoice: -1 | 0 | 1;
    if (this.penaltyTurn === 'home') {
      const diff = this.getDifficultyParams();
      const guessCorrect = Math.random() < (0.28 * diff.gkReach);
      if (guessCorrect) {
        diveChoice = targetX < -0.8 ? -1 : targetX > 0.8 ? 1 : 0;
      } else {
        const opts: (-1 | 0 | 1)[] = [-1, 0, 1];
        diveChoice = opts[Math.floor(Math.random() * opts.length)];
      }
    } else {
      diveChoice = this.penaltyUserDive;
    }

    gk.diveDir = diveChoice;
    gk.diveTimer = 0.9;
    this.phase = 'penalty_flight';
    this.phaseTimer = 1.6;
  }

  private getInputVector(): { ix: number; iz: number; sprint: boolean } {
    let ix = this.joyX;
    let iz = this.joyY;

    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iz -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iz += 1;

    const len = Math.hypot(ix, iz);
    if (len > 1) {
      ix /= len;
      iz /= len;
    }
    const sprint = this.touchSprint || this.keys.has('KeyK') || this.keys.has('ShiftLeft');
    return { ix, iz, sprint };
  }

  private kickShot(shooter: SimPlayer, power: number) {
    const stats = shooter.teamSide === 'home' ? this.homeStats : this.awayStats;
    stats.shots += 1;

    const shootSkill = shooter.data.attributes.shooting / 100;
    const goalZ = shooter.teamSide === 'home' ? -PITCH_HALF_L : PITCH_HALF_L;

    // Combine input aim with goal direction
    const { ix } = shooter.teamSide === 'home' ? this.getInputVector() : { ix: 0 };
    const aimOffset =
      shooter.teamSide === 'home'
        ? ix * (GOAL_HALF_W * 0.88) + (Math.random() - 0.5) * (1.2 - shootSkill)
        : (Math.random() - 0.5) * (GOAL_HALF_W * 1.45);

    const targetX = THREE.MathUtils.clamp(aimOffset, -GOAL_HALF_W - 1.2, GOAL_HALF_W + 1.2);
    if (Math.abs(targetX) <= GOAL_HALF_W + 0.15) {
      stats.shotsOnTarget += 1;
    }

    const dist = Math.hypot(targetX - this.ballPos.x, goalZ - this.ballPos.z);
    const speed = (20 + power * 15) * (0.85 + shootSkill * 0.25);
    const flightTime = dist / Math.max(12, speed);
    const targetY = Math.min(GOAL_HEIGHT * 0.92, 0.35 + power * 1.75);
    const vy = (targetY - this.ballPos.y + 0.5 * GRAVITY * flightTime * flightTime * 0.45) / Math.max(0.25, flightTime);

    _v1.set(targetX - this.ballPos.x, 0, goalZ - this.ballPos.z).normalize();
    this.ballVel.set(_v1.x * speed, THREE.MathUtils.clamp(vy, 2.2, 11.5), _v1.z * speed);

    this.ballOwner = null;
    this.pickupCooldown = 0.28;
    this.lastTouchSide = shooter.teamSide;
    this.lastTouchPlayer = shooter;
    shooter.kickAnimTimer = 0.32;

    soundEngine.playKick(0.75 + power * 0.4);
    soundEngine.setCrowdExcitement(0.8);

    // Trigger opposing goalkeeper dive reaction if shot is threatening
    const oppSide = shooter.teamSide === 'home' ? 'away' : 'home';
    const oppGk = this.players.find((p) => p.teamSide === oppSide && p.role === 'GK');
    if (oppGk && dist < 36) {
      const dx = targetX - oppGk.pos.x;
      oppGk.diveDir = dx < -0.5 ? -1 : dx > 0.5 ? 1 : 0;
      oppGk.diveTimer = 0.75;
    }

    if (Math.abs(targetX) > GOAL_HALF_W) {
      this.triggerCommentary('shot', {
        playerName: shooter.data.name,
        teamName: this.getTeamName(shooter.teamSide),
      });
    }
  }

  private executePass(passer: SimPlayer) {
    const stats = passer.teamSide === 'home' ? this.homeStats : this.awayStats;
    stats.passesAttempted += 1;

    const { ix, iz } = passer.teamSide === 'home' ? this.getInputVector() : { ix: 0, iz: 0 };
    const hasDir = Math.hypot(ix, iz) > 0.2;
    const aimDir = _v1.set(
      hasDir ? ix : Math.sin(passer.facing),
      0,
      hasDir ? iz : Math.cos(passer.facing)
    ).normalize();

    let bestTarget: SimPlayer | null = null;
    let bestScore = -Infinity;

    this.players.forEach((cand) => {
      if (cand === passer || cand.teamSide !== passer.teamSide || cand.redCarded) return;
      const toCand = _v2.copy(cand.pos).sub(passer.pos);
      const dist = toCand.length();
      if (dist < 2 || dist > 54) return;
      toCand.divideScalar(dist);
      const align = aimDir.dot(toCand);
      const score = align * 2.2 - dist * 0.032 + (cand.role === 'FWD' ? 0.25 : 0);
      if (score > bestScore) {
        bestScore = score;
        bestTarget = cand;
      }
    });

    const passSkill = passer.data.attributes.passing / 100;
    const dir = _v2;
    let speed = 17;

    if (bestTarget) {
      const target = bestTarget as SimPlayer;
      const leadPos = target.pos.clone().addScaledVector(target.vel, 0.32);
      dir.copy(leadPos).sub(passer.pos);
      dir.y = 0;
      const dist = dir.length();
      dir.normalize();
      speed = THREE.MathUtils.clamp(11 + dist * 0.58, 12, 26) * (0.88 + passSkill * 0.2);

      if (passer.teamSide === 'home' && target.role !== 'GK') {
        this.selectControlledPlayer(target);
      }
    } else {
      dir.copy(aimDir);
      speed = 18;
    }

    this.ballVel.set(dir.x * speed, 1.35, dir.z * speed);
    this.ballOwner = null;
    this.pickupCooldown = 0.22;
    this.lastTouchSide = passer.teamSide;
    this.lastTouchPlayer = passer;
    passer.kickAnimTimer = 0.26;
    soundEngine.playKick(0.55);
  }

  private attemptTackle(tackler: SimPlayer) {
    if (this.tackleCooldown > 0 || !this.ballOwner || this.ballOwner.teamSide === tackler.teamSide) {
      return;
    }
    const dist = tackler.pos.distanceTo(this.ballOwner.pos);
    if (dist > 1.95) return;

    this.tackleCooldown = 0.65;
    tackler.kickAnimTimer = 0.28;
    const victim = this.ballOwner;
    const defSkill = tackler.data.attributes.defence / 100;
    const dribSkill = victim.data.attributes.dribbling / 100;

    // Check if tackling from behind for foul probability
    const toVictim = _v1.copy(victim.pos).sub(tackler.pos).normalize();
    const victimForward = _v2.set(Math.sin(victim.facing), 0, Math.cos(victim.facing));
    const fromBehind = toVictim.dot(victimForward) > 0.55;

    const foulChance = fromBehind ? 0.24 - defSkill * 0.1 : 0.07;
    if (this.mode !== 'practice' && Math.random() < foulChance) {
      this.commitFoul(tackler, victim);
      return;
    }

    if (Math.random() < 0.62 + (defSkill - dribSkill) * 0.35) {
      const stats = tackler.teamSide === 'home' ? this.homeStats : this.awayStats;
      stats.tackles += 1;
      this.ballOwner = tackler;
      this.lastTouchSide = tackler.teamSide;
      this.lastTouchPlayer = tackler;
      this.pickupCooldown = 0.22;
      soundEngine.playKick(0.45);
      if (tackler.teamSide === 'home') {
        this.selectControlledPlayer(tackler);
      }
      this.triggerCommentary('tackle', {
        playerName: tackler.data.name,
        teamName: this.getTeamName(tackler.teamSide),
      });
    }
  }

  private commitFoul(offender: SimPlayer, victim: SimPlayer) {
    const offStats = offender.teamSide === 'home' ? this.homeStats : this.awayStats;
    offStats.fouls += 1;
    soundEngine.playWhistle('foul');

    const cardRoll = Math.random();
    if (cardRoll < 0.45) {
      offender.yellowCards += 1;
      offStats.yellowCards += 1;
      if (offender.yellowCards >= 2) {
        offender.redCarded = true;
        offStats.redCards += 1;
        offender.rig.root.visible = false;
        soundEngine.playCardSting(true);
        this.bannerTitle = 'RED CARD!';
        this.bannerSubtitle = `${offender.data.name} sent off (2nd Yellow)`;
        this.triggerCommentary('card', {
          playerName: offender.data.name,
          detail: 'Red Card',
        });
      } else {
        soundEngine.playCardSting(false);
        this.bannerTitle = 'YELLOW CARD';
        this.bannerSubtitle = `${offender.data.name} booked for late challenge`;
        this.triggerCommentary('card', {
          playerName: offender.data.name,
          detail: 'Yellow Card',
        });
      }
    } else {
      this.triggerCommentary('foul', {
        playerName: offender.data.name,
        teamName: this.getTeamName(victim.teamSide),
      });
    }

    this.triggerSetPiece('free_kick', victim.teamSide, victim.pos.clone());
  }

  private triggerSetPiece(type: SetPieceType, team: 'home' | 'away', spot: THREE.Vector3) {
    if (this.mode === 'practice') {
      this.setupPracticeScenario();
      return;
    }

    this.ballOwner = null;
    this.ballVel.set(0, 0, 0);
    this.isChargingShot = false;
    this.shotCharge = 0;

    spot.x = THREE.MathUtils.clamp(spot.x, -PITCH_HALF_W + 0.4, PITCH_HALF_W - 0.4);
    spot.z = THREE.MathUtils.clamp(spot.z, -PITCH_HALF_L + 0.4, PITCH_HALF_L - 0.4);
    this.ballPos.set(spot.x, BALL_RADIUS, spot.z);

    if (type === 'corner') {
      const stats = team === 'home' ? this.homeStats : this.awayStats;
      stats.corners += 1;
    }

    const labelMap: Record<SetPieceType, string> = {
      throw_in: 'THROW-IN',
      corner: 'CORNER KICK',
      goal_kick: 'GOAL KICK',
      free_kick: 'FREE KICK',
    };

    const teamName = this.getTeamName(team);
    this.setPieceLabel = `${labelMap[type]} · ${teamName}`;
    if (!this.bannerTitle) {
      this.bannerTitle = labelMap[type];
      this.bannerSubtitle = teamName;
    }
    this.pendingSetPiece = { type, team, spot: spot.clone() };
    this.phase = 'set_piece';
    this.phaseTimer = 1.15;

    this.triggerCommentary('set_piece', {
      teamName,
      detail: labelMap[type].toLowerCase(),
    });
  }

  private executeSetPiece() {
    if (!this.pendingSetPiece) {
      this.phase = 'playing';
      return;
    }

    const { type, team, spot } = this.pendingSetPiece;
    this.pendingSetPiece = null;
    this.setPieceLabel = null;
    this.bannerTitle = null;
    this.bannerSubtitle = null;

    const taker =
      type === 'goal_kick'
        ? this.players.find((p) => p.teamSide === team && p.role === 'GK')!
        : this.findNearestPlayer(team, spot, true)!;

    if (taker) {
      taker.pos.set(spot.x, 0, spot.z);
      taker.rig.root.position.copy(taker.pos);
      if (team === 'home' && taker.role !== 'GK') {
        this.selectControlledPlayer(taker);
      }

      if (type === 'corner') {
        const goalZ = team === 'home' ? -PITCH_HALF_L + 8 : PITCH_HALF_L - 8;
        const dir = _v1.set(-spot.x * 0.85, 4.2, goalZ - spot.z).normalize();
        this.ballVel.copy(dir).multiplyScalar(19);
        taker.kickAnimTimer = 0.3;
        soundEngine.playKick(0.75);
      } else if (type === 'goal_kick') {
        const dirZ = team === 'home' ? -1 : 1;
        this.ballVel.set((Math.random() - 0.5) * 8, 6.2, dirZ * 21);
        taker.kickAnimTimer = 0.32;
        soundEngine.playKick(0.85);
      } else {
        // Throw-in or free kick: pass cleanly to open teammate
        this.ballOwner = taker;
        this.executePass(taker);
      }
    }

    this.lastTouchSide = team;
    this.pickupCooldown = 0.25;
    this.phase = 'playing';
  }

  private getTeamName(side: 'home' | 'away'): string {
    if (!this.config) return side === 'home' ? 'Home' : 'Away';
    return side === 'home' ? this.config.homeTeam.name : this.config.awayTeam.name;
  }

  private findNearestPlayer(
    side: 'home' | 'away',
    point: THREE.Vector3,
    excludeGk = false
  ): SimPlayer | null {
    let best: SimPlayer | null = null;
    let bestDist = Infinity;
    for (const p of this.players) {
      if (p.teamSide !== side || p.redCarded) continue;
      if (excludeGk && p.role === 'GK') continue;
      const d = p.pos.distanceToSquared(point);
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  private startLoop() {
    const tick = () => {
      if (this.disposed) return;
      const rawDt = this.clock.getDelta();
      const dt = Math.min(rawDt, 0.05);

      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private update(dt: number) {
    const elapsedTotal = this.clock.elapsedTime;
    this.updateStadiumAtmosphere(elapsedTotal, dt);

    if (this.phase === 'menu_idle') {
      // Majestic stadium flyover for Main Menu
      const angle = elapsedTotal * 0.14;
      this.camera.position.set(
        Math.cos(angle) * 44,
        21 + Math.sin(elapsedTotal * 0.3) * 3,
        Math.sin(angle) * 52
      );
      this.camera.lookAt(0, 2, 0);
      return;
    }

    if (
      this.phase === 'paused' ||
      this.phase === 'half_time' ||
      this.phase === 'full_time'
    ) {
      return;
    }

    if (this.tackleCooldown > 0) this.tackleCooldown -= dt;
    if (this.pickupCooldown > 0) this.pickupCooldown -= dt;
    if (this.aiShotCooldown > 0) this.aiShotCooldown -= dt;

    if (this.isChargingShot) {
      this.shotCharge = Math.min(1, this.shotCharge + dt * 1.45);
    }

    if (this.phase === 'kickoff') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'playing';
        this.bannerTitle = null;
        this.bannerSubtitle = null;
      }
      this.updateCamera(dt);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum > 0.1) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'goal_celebration') {
      this.phaseTimer -= dt;
      this.updateBallPhysics(dt, false);
      this.players.forEach((p) => {
        if (p.celebrateTimer > 0) {
          p.celebrateTimer -= dt;
          p.rig.bodyGroup.position.y = Math.abs(Math.sin(elapsedTotal * 9)) * 0.45;
          p.rig.leftArmPivot.rotation.x = -2.7;
          p.rig.rightArmPivot.rotation.x = -2.7;
        }
      });
      this.updateCamera(dt);
      if (this.phaseTimer <= 0) {
        this.bannerTitle = null;
        this.bannerSubtitle = null;
        const kickoffSide = this.lastTouchSide === 'home' ? 'away' : 'home';
        // After a goal, team that conceded kicks off
        this.resetForKickoff(kickoffSide);
        this.phase = 'kickoff';
        this.phaseTimer = 1.05;
        soundEngine.playWhistle('kickoff');
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum > 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.phase === 'set_piece') {
      this.phaseTimer -= dt;
      this.updateCamera(dt);
      if (this.phaseTimer <= 0) {
        this.executeSetPiece();
      }
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum > 0.08) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (
      this.phase === 'penalty_aim' ||
      this.phase === 'penalty_flight' ||
      this.phase === 'penalty_result'
    ) {
      this.updatePenaltyShootout(dt, elapsedTotal);
      this.hudEmitAccum += dt;
      if (this.hudEmitAccum > 0.06) {
        this.hudEmitAccum = 0;
        this.emitHud();
      }
      return;
    }

    // Active Match or Practice loop
    if (this.phase === 'playing') {
      this.elapsedSeconds += dt;
      if (this.ballOwner) {
        if (this.ballOwner.teamSide === 'home') this.homeStats.possessionTime += dt;
        else this.awayStats.possessionTime += dt;
      }

      if (this.half === 1 && this.elapsedSeconds >= this.halfDurationSeconds) {
        this.phase = 'half_time';
        soundEngine.playWhistle('fulltime');
        this.triggerCommentary('halftime');
        this.emitHud();
        return;
      }
      if (this.half === 2 && this.elapsedSeconds >= this.halfDurationSeconds * 2) {
        this.phase = 'full_time';
        soundEngine.playWhistle('fulltime');
        this.triggerCommentary('fulltime');
        this.emitHud();
        this.callbacks.onMatchFinish(this.buildHudState());
        return;
      }
    } else if (this.phase === 'practice' && this.phaseTimer > 0) {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.bannerTitle = null;
        this.bannerSubtitle = null;
      }
    }

    this.updatePlayers(dt);
    this.resolvePlayerCollisions();
    this.updateBallPhysics(dt, true);
    this.updateCamera(dt);

    // Emit HUD at ~18Hz for crisp UI without React churn
    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.055) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private updateStadiumAtmosphere(time: number, dt: number) {
    // Flutter corner flags
    this.stadium.cornerFlags.forEach((flag, i) => {
      flag.rotation.y = Math.sin(time * 5 + i) * 0.25;
    });

    // Subtle crowd wave & goal excitement jump
    const excitement = this.phase === 'goal_celebration' ? 1 : 0.12;
    if (this.phase === 'goal_celebration' || Math.floor(time * 12) !== Math.floor((time - dt) * 12)) {
      const base = this.stadium.spectatorBasePositions;
      const count = this.stadium.spectatorCount;
      // Update a subset or all cleanly
      for (let i = 0; i < count; i += 2) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const bz = base[i * 3 + 2];
        const jump = Math.max(0, Math.sin(time * (4 + excitement * 6) + i * 0.7)) * (0.06 + excitement * 0.34);
        _dummy.position.set(bx, by + jump, bz);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.stadium.spectators.setMatrixAt(i, _dummy.matrix);
      }
      this.stadium.spectators.instanceMatrix.needsUpdate = true;
    }
  }

  private updatePenaltyShootout(dt: number, elapsed: number) {
    const gkSide = this.penaltyTurn === 'home' ? 'away' : 'home';
    const gk = this.players.find((p) => p.teamSide === gkSide && p.role === 'GK');

    if (this.phase === 'penalty_aim') {
      if (this.penaltyTurn === 'home') {
        const { ix } = this.getInputVector();
        this.penaltyAimX = THREE.MathUtils.clamp(this.penaltyAimX + ix * dt * 1.45, -1, 1);
        this.aimMarker.position.x = this.penaltyAimX * (GOAL_HALF_W - 0.35);
        this.aimMarker.position.y = 0.65 + this.shotCharge * 1.5;
      } else {
        // AI penalty countdown
        const { ix } = this.getInputVector();
        if (ix < -0.3) this.penaltyUserDive = -1;
        else if (ix > 0.3) this.penaltyUserDive = 1;

        this.phaseTimer -= dt;
        if (this.phaseTimer <= 0) {
          const diff = this.getDifficultyParams();
          this.penaltyAimX = (Math.random() * 2 - 1) * diff.accuracy;
          this.executePenaltyShot(0.55 + Math.random() * 0.4);
        }
      }
    } else if (this.phase === 'penalty_flight') {
      this.phaseTimer -= dt;
      this.ballVel.y -= GRAVITY * 0.45 * dt;
      this.ballPos.addScaledVector(this.ballVel, dt);
      this.ballGroup.position.copy(this.ballPos);
      this.ballShadow.position.set(this.ballPos.x, 0.02, this.ballPos.z);

      if (gk && gk.diveTimer > 0) {
        gk.diveTimer -= dt;
        gk.pos.x = THREE.MathUtils.damp(gk.pos.x, gk.diveDir * 2.35, 7.5, dt);
        gk.rig.root.position.copy(gk.pos);
        gk.rig.bodyGroup.rotation.z = THREE.MathUtils.damp(
          gk.rig.bodyGroup.rotation.z,
          -gk.diveDir * 1.15,
          10,
          dt
        );
        gk.rig.bodyGroup.position.y = Math.sin((1 - gk.diveTimer) * Math.PI) * 0.55;
      }

      // Check GK save
      if (
        gk &&
        !this.penaltyShotResolved &&
        Math.abs(this.ballPos.z - gk.pos.z) < 0.75 &&
        Math.abs(this.ballPos.x - gk.pos.x) < 1.15 &&
        this.ballPos.y < GOAL_HEIGHT
      ) {
        this.penaltyShotResolved = true;
        this.ballVel.set(gk.diveDir * 6, 3, 9);
        soundEngine.playSaveReaction();
        this.triggerCommentary('save', { playerName: gk.data.name });
        this.recordPenaltyOutcome(false, 'SAVED!');
      } else if (
        !this.penaltyShotResolved &&
        this.ballPos.z <= -PITCH_HALF_L - 0.15
      ) {
        this.penaltyShotResolved = true;
        const onTarget =
          Math.abs(this.ballPos.x) < GOAL_HALF_W - 0.1 &&
          this.ballPos.y < GOAL_HEIGHT - 0.05 &&
          this.ballPos.y > 0;
        if (onTarget) {
          soundEngine.playGoalCheer();
          this.triggerCommentary('goal', {
            teamName: this.getTeamName(this.penaltyTurn),
          });
          this.recordPenaltyOutcome(true, 'GOAL!');
        } else {
          soundEngine.playPostHit();
          this.recordPenaltyOutcome(false, 'MISSED!');
        }
      } else if (!this.penaltyShotResolved && this.phaseTimer <= 0) {
        this.penaltyShotResolved = true;
        this.recordPenaltyOutcome(false, 'MISSED!');
      }
    } else if (this.phase === 'penalty_result') {
      this.phaseTimer -= dt;
      this.ballPos.addScaledVector(this.ballVel, dt);
      this.ballVel.multiplyScalar(0.95);
      if (this.ballPos.y < BALL_RADIUS) {
        this.ballPos.y = BALL_RADIUS;
        this.ballVel.y = 0;
      }
      this.ballGroup.position.copy(this.ballPos);

      if (this.phaseTimer <= 0) {
        this.bannerTitle = null;
        this.bannerSubtitle = null;
        this.advancePenaltyTurn();
      }
    }

    // Smooth penalty camera behind taker
    _camTarget.set(0, 4.4, -PITCH_HALF_L + PENALTY_SPOT_DIST + 9.2);
    _camLookTarget.set(0, 1.3, -PITCH_HALF_L - 1);
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTarget.x, 5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTarget.y, 5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTarget.z, 5, dt);
    _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-6 * dt));
    this.camera.lookAt(_camLookCurrent);
    void elapsed;
  }

  private recordPenaltyOutcome(scored: boolean, label: string) {
    const idx = this.penaltyRound - 1;
    if (this.penaltyTurn === 'home') {
      while (this.penaltyHomeResults.length <= idx) this.penaltyHomeResults.push('pending');
      this.penaltyHomeResults[idx] = scored ? 'goal' : 'miss';
      if (scored) {
        this.penaltyHomeScore += 1;
        this.homeScore = this.penaltyHomeScore;
      }
    } else {
      while (this.penaltyAwayResults.length <= idx) this.penaltyAwayResults.push('pending');
      this.penaltyAwayResults[idx] = scored ? 'goal' : 'miss';
      if (scored) {
        this.penaltyAwayScore += 1;
        this.awayScore = this.penaltyAwayScore;
      }
    }

    this.bannerTitle = label;
    this.bannerSubtitle = `${this.penaltyHomeScore} - ${this.penaltyAwayScore}`;
    this.phase = 'penalty_result';
    this.phaseTimer = 1.65;
  }

  private advancePenaltyTurn() {
    // Check early win in best of 5
    const homeRemaining = Math.max(0, 5 - this.penaltyHomeResults.filter((r) => r !== 'pending').length);
    const awayRemaining = Math.max(0, 5 - this.penaltyAwayResults.filter((r) => r !== 'pending').length);
    const homeDone = this.penaltyHomeResults.filter((r) => r !== 'pending').length;
    const awayDone = this.penaltyAwayResults.filter((r) => r !== 'pending').length;

    if (this.penaltyRound <= 5) {
      if (
        this.penaltyHomeScore > this.penaltyAwayScore + awayRemaining ||
        this.penaltyAwayScore > this.penaltyHomeScore + homeRemaining
      ) {
        this.finishPenaltyShootout();
        return;
      }
    }

    if (this.penaltyTurn === 'home') {
      this.penaltyTurn = 'away';
    } else {
      if (homeDone >= 5 && awayDone >= 5 && this.penaltyHomeScore !== this.penaltyAwayScore) {
        this.finishPenaltyShootout();
        return;
      }
      this.penaltyTurn = 'home';
      this.penaltyRound += 1;
    }
    this.setupPenaltyKick();
  }

  private finishPenaltyShootout() {
    this.phase = 'full_time';
    soundEngine.playWhistle('fulltime');
    this.triggerCommentary('fulltime');
    this.emitHud();
    this.callbacks.onMatchFinish(this.buildHudState());
  }

  private updatePlayers(dt: number) {
    const diff = this.getDifficultyParams();
    const { ix, iz, sprint } = this.getInputVector();

    const homeNearest = this.findNearestPlayer('home', this.ballPos, true);
    const awayNearest = this.findNearestPlayer('away', this.ballPos, true);

    for (const p of this.players) {
      if (p.redCarded || !p.rig.root.visible) continue;

      // Kick / dive recovery timers
      if (p.kickAnimTimer > 0) p.kickAnimTimer = Math.max(0, p.kickAnimTimer - dt);
      if (p.diveTimer > 0) {
        p.diveTimer = Math.max(0, p.diveTimer - dt);
        p.pos.x = THREE.MathUtils.clamp(
          p.pos.x + p.diveDir * 5.2 * dt,
          -GOAL_HALF_W - 0.5,
          GOAL_HALF_W + 0.5
        );
        p.rig.bodyGroup.rotation.z = THREE.MathUtils.damp(
          p.rig.bodyGroup.rotation.z,
          -p.diveDir * 1.15,
          12,
          dt
        );
        p.rig.bodyGroup.position.y = Math.sin((p.diveTimer / 0.75) * Math.PI) * 0.45;
        p.rig.root.position.copy(p.pos);
        continue;
      } else {
        p.rig.bodyGroup.rotation.z = THREE.MathUtils.damp(p.rig.bodyGroup.rotation.z, 0, 10, dt);
        p.rig.bodyGroup.position.y = THREE.MathUtils.damp(p.rig.bodyGroup.position.y, 0, 10, dt);
      }

      const baseSpeed = 6.2 + (p.data.attributes.speed / 100) * 3.1;
      let moveX = 0;
      let moveZ = 0;
      let targetSpeed = 0;

      if (p === this.controlledPlayer && p.role !== 'GK') {
        // Human-controlled player
        const mag = Math.hypot(ix, iz);
        if (mag > 0.08) {
          const canSprint = sprint && p.stamina > 6;
          if (canSprint) {
            const drainRate = 24 - (p.data.attributes.stamina / 100) * 10;
            p.stamina = Math.max(0, p.stamina - drainRate * dt);
          } else {
            p.stamina = Math.min(100, p.stamina + 12 * dt);
          }
          const dribbleMul = this.ballOwner === p ? 0.9 + (p.data.attributes.dribbling / 100) * 0.08 : 1;
          targetSpeed = baseSpeed * (canSprint ? 1.38 : 1.0) * dribbleMul;
          moveX = (ix / mag) * targetSpeed;
          moveZ = (iz / mag) * targetSpeed;
        } else {
          p.stamina = Math.min(100, p.stamina + 16 * dt);
        }
      } else if (p.role === 'GK') {
        // Goalkeeper AI
        const ownGoalZ = p.teamSide === 'home' ? PITCH_HALF_L - 2.4 : -PITCH_HALF_L + 2.4;
        const trackX = THREE.MathUtils.clamp(this.ballPos.x * 0.45, -GOAL_HALF_W + 0.3, GOAL_HALF_W - 0.3);
        const ballThreat =
          p.teamSide === 'home' ? this.ballPos.z > PITCH_HALF_L - 14 : this.ballPos.z < -PITCH_HALF_L + 14;
        const desiredZ = ballThreat
          ? THREE.MathUtils.lerp(ownGoalZ, this.ballPos.z, 0.25)
          : ownGoalZ;

        _v1.set(trackX - p.pos.x, 0, desiredZ - p.pos.z);
        const dist = _v1.length();
        if (dist > 0.2) {
          _v1.divideScalar(dist);
          const gkSpeed = 6.2 * (p.teamSide === 'away' ? diff.gkReach : 1);
          moveX = _v1.x * gkSpeed;
          moveZ = _v1.z * gkSpeed;
        }
        p.facing = p.teamSide === 'home' ? Math.PI : 0;

        // If GK catches/controls the ball, distribute quickly
        if (this.ballOwner === p && this.pickupCooldown <= 0) {
          this.executePass(p);
        }
      } else {
        // Outfield AI (Teammates & Opponents)
        p.stamina = Math.min(100, p.stamina + 8 * dt);
        const isAway = p.teamSide === 'away';
        const aiScale = isAway ? diff.speedMul : 0.96;

        if (this.ballOwner === p) {
          // AI ball carrier: dribble toward opponent goal, pass or shoot
          const oppGoalZ = isAway ? PITCH_HALF_L : -PITCH_HALF_L;
          const distToGoal = Math.abs(oppGoalZ - p.pos.z);

          if (distToGoal < 24 && this.aiShotCooldown <= 0) {
            this.aiShotCooldown = 1.6;
            this.kickShot(p, 0.68 + Math.random() * 0.28);
          } else {
            // Check for nearby opponent pressure -> pass
            const nearestOpp = this.findNearestPlayer(isAway ? 'home' : 'away', p.pos, true);
            if (nearestOpp && nearestOpp.pos.distanceTo(p.pos) < 3.4 && Math.random() < 0.06 * diff.reaction) {
              this.executePass(p);
            } else {
              _v1.set((0 - p.pos.x) * 0.35, 0, oppGoalZ - p.pos.z).normalize();
              moveX = _v1.x * baseSpeed * 0.9 * aiScale;
              moveZ = _v1.z * baseSpeed * 0.9 * aiScale;
            }
          }
        } else {
          // Off-ball movement
          const isChaser =
            (p === awayNearest && (!this.ballOwner || this.ballOwner.teamSide === 'home')) ||
            (p === homeNearest && !this.ballOwner && p !== this.controlledPlayer);

          if (isChaser && this.mode !== 'practice') {
            _v1.copy(this.ballPos).sub(p.pos);
            _v1.y = 0;
            const d = _v1.length();
            if (d > 0.2) {
              _v1.divideScalar(d);
              const pressSpeed = baseSpeed * 0.96 * aiScale;
              moveX = _v1.x * pressSpeed;
              moveZ = _v1.z * pressSpeed;
            }
            if (isAway && this.ballOwner?.teamSide === 'home' && d < 1.5 && Math.random() < 0.045 * diff.reaction) {
              this.attemptTackle(p);
            }
          } else {
            // Shift formation anchor dynamically with ball
            const attackShift =
              this.ballOwner?.teamSide === p.teamSide
                ? p.teamSide === 'home'
                  ? -12
                  : 12
                : p.teamSide === 'home'
                  ? 5
                  : -5;
            const targetX = THREE.MathUtils.clamp(p.homePos.x + this.ballPos.x * 0.32, -PITCH_HALF_W + 3, PITCH_HALF_W - 3);
            const targetZ = THREE.MathUtils.clamp(
              p.homePos.z + (this.ballPos.z * 0.28) + attackShift,
              -PITCH_HALF_L + 4,
              PITCH_HALF_L - 4
            );
            _v1.set(targetX - p.pos.x, 0, targetZ - p.pos.z);
            const dist = _v1.length();
            if (dist > 1.0) {
              _v1.divideScalar(dist);
              const jogSpeed = baseSpeed * Math.min(0.88, dist * 0.22) * aiScale;
              moveX = _v1.x * jogSpeed;
              moveZ = _v1.z * jogSpeed;
            }
          }
        }
      }

      // Smooth velocity damping
      p.vel.x = THREE.MathUtils.damp(p.vel.x, moveX, 12, dt);
      p.vel.z = THREE.MathUtils.damp(p.vel.z, moveZ, 12, dt);

      p.pos.x = THREE.MathUtils.clamp(p.pos.x + p.vel.x * dt, -PITCH_HALF_W - 2, PITCH_HALF_W + 2);
      p.pos.z = THREE.MathUtils.clamp(p.pos.z + p.vel.z * dt, -PITCH_HALF_L - 2, PITCH_HALF_L + 2);

      const speedNow = Math.hypot(p.vel.x, p.vel.z);
      if (speedNow > 0.35 && p.role !== 'GK') {
        const targetYaw = Math.atan2(p.vel.x, p.vel.z);
        // Shortest angular interpolation
        let deltaYaw = targetYaw - p.facing;
        while (deltaYaw > Math.PI) deltaYaw -= Math.PI * 2;
        while (deltaYaw < -Math.PI) deltaYaw += Math.PI * 2;
        p.facing += deltaYaw * (1 - Math.exp(-12 * dt));
      }

      // Procedural running & kicking limb animations
      this.animatePlayerLimbs(p, speedNow, dt);

      p.rig.root.position.copy(p.pos);
      p.rig.root.rotation.y = p.facing;
    }

    // Auto-switch to closest home player when defending and no one has ball
    if (
      this.mode !== 'practice' &&
      (!this.ballOwner || this.ballOwner.teamSide === 'away') &&
      this.controlledPlayer &&
      homeNearest &&
      homeNearest.pos.distanceTo(this.ballPos) + 5.5 < this.controlledPlayer.pos.distanceTo(this.ballPos)
    ) {
      this.selectControlledPlayer(homeNearest);
    }
  }

  private animatePlayerLimbs(p: SimPlayer, speed: number, dt: number) {
    if (p.kickAnimTimer > 0) {
      const k = Math.sin((p.kickAnimTimer / 0.32) * Math.PI);
      p.rig.rightLegPivot.rotation.x = -k * 1.15;
      p.rig.leftLegPivot.rotation.x = k * 0.35;
      p.rig.leftArmPivot.rotation.x = -k * 0.7;
      p.rig.rightArmPivot.rotation.x = k * 0.5;
      return;
    }

    if (speed > 0.35) {
      p.stridePhase += speed * dt * 1.65;
      const swing = Math.sin(p.stridePhase) * Math.min(0.85, speed * 0.095);
      p.rig.leftLegPivot.rotation.x = swing;
      p.rig.rightLegPivot.rotation.x = -swing;
      p.rig.leftArmPivot.rotation.x = -swing * 0.75;
      p.rig.rightArmPivot.rotation.x = swing * 0.75;
      p.rig.bodyGroup.position.y = Math.abs(Math.cos(p.stridePhase)) * 0.06;
    } else {
      p.rig.leftLegPivot.rotation.x = THREE.MathUtils.damp(p.rig.leftLegPivot.rotation.x, 0, 10, dt);
      p.rig.rightLegPivot.rotation.x = THREE.MathUtils.damp(p.rig.rightLegPivot.rotation.x, 0, 10, dt);
      p.rig.leftArmPivot.rotation.x = THREE.MathUtils.damp(p.rig.leftArmPivot.rotation.x, 0, 10, dt);
      p.rig.rightArmPivot.rotation.x = THREE.MathUtils.damp(p.rig.rightArmPivot.rotation.x, 0, 10, dt);
      p.rig.bodyGroup.position.y = THREE.MathUtils.damp(p.rig.bodyGroup.position.y, 0, 10, dt);
    }
  }

  private resolvePlayerCollisions() {
    const minDist = PLAYER_COLLISION_R * 2;
    for (let i = 0; i < this.players.length; i++) {
      const a = this.players[i];
      if (a.redCarded || !a.rig.root.visible) continue;
      for (let j = i + 1; j < this.players.length; j++) {
        const b = this.players[j];
        if (b.redCarded || !b.rig.root.visible) continue;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < minDist * minDist && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const overlap = (minDist - d) * 0.5;
          const nx = dx / d;
          const nz = dz / d;
          a.pos.x -= nx * overlap;
          a.pos.z -= nz * overlap;
          b.pos.x += nx * overlap;
          b.pos.z += nz * overlap;
        }
      }
    }
  }

  private updateBallPhysics(dt: number, checkGameplayEvents: boolean) {
    if (this.ballOwner && checkGameplayEvents) {
      // Smooth dribbling ahead of ball owner's cleats
      const fwdX = Math.sin(this.ballOwner.facing);
      const fwdZ = Math.cos(this.ballOwner.facing);
      const targetX = this.ballOwner.pos.x + fwdX * 0.72;
      const targetZ = this.ballOwner.pos.z + fwdZ * 0.72;

      this.ballPos.x = THREE.MathUtils.damp(this.ballPos.x, targetX, 24, dt);
      this.ballPos.z = THREE.MathUtils.damp(this.ballPos.z, targetZ, 24, dt);
      this.ballPos.y = BALL_RADIUS;
      this.ballVel.set(this.ballOwner.vel.x, 0, this.ballOwner.vel.z);

      // Rotate ball visually with dribble speed
      const speed = Math.hypot(this.ballOwner.vel.x, this.ballOwner.vel.z);
      this.ballMesh.rotation.x += speed * dt * 2.5;
    } else {
      // Free-flight / rolling ball physics
      this.ballVel.y -= GRAVITY * dt;
      this.ballPos.addScaledVector(this.ballVel, dt);

      // Ground bounce & rolling friction
      if (this.ballPos.y <= BALL_RADIUS) {
        this.ballPos.y = BALL_RADIUS;
        if (this.ballVel.y < -1.4) {
          this.ballVel.y = -this.ballVel.y * 0.58;
        } else {
          this.ballVel.y = 0;
        }
        const friction = Math.exp(-1.55 * dt);
        this.ballVel.x *= friction;
        this.ballVel.z *= friction;
      } else {
        // Air drag
        const drag = Math.exp(-0.22 * dt);
        this.ballVel.x *= drag;
        this.ballVel.z *= drag;
      }

      this.ballMesh.rotation.x += this.ballVel.z * dt * 3.5;
      this.ballMesh.rotation.z -= this.ballVel.x * dt * 3.5;

      // Goalpost & Crossbar collisions
      if (checkGameplayEvents) {
        this.checkGoalpostCollisions();
      }
    }

    // Clamp inside goal net back during celebrations
    if (this.phase === 'goal_celebration') {
      this.ballPos.x = THREE.MathUtils.clamp(this.ballPos.x, -GOAL_HALF_W + BALL_RADIUS, GOAL_HALF_W - BALL_RADIUS);
      const maxZ = PITCH_HALF_L + GOAL_DEPTH - BALL_RADIUS;
      this.ballPos.z = THREE.MathUtils.clamp(this.ballPos.z, -maxZ, maxZ);
      this.ballVel.multiplyScalar(0.92);
    }

    this.ballGroup.position.copy(this.ballPos);
    this.ballShadow.position.set(this.ballPos.x, 0.02, this.ballPos.z);
    const heightScale = Math.max(0.45, 1 - this.ballPos.y * 0.14);
    this.ballShadow.scale.setScalar(heightScale);

    if (!checkGameplayEvents) return;

    // Practice drill target checks
    if (this.mode === 'practice' && (this.practiceDrill === 'passing' || this.practiceDrill === 'dribbling')) {
      const distTarget = Math.hypot(
        this.ballPos.x - this.practiceTargetPos.x,
        this.ballPos.z - this.practiceTargetPos.z
      );
      if (distTarget < 1.6) {
        this.practiceScore += 100;
        this.practiceStreak += 1;
        soundEngine.playTrainingHit(true);
        this.movePracticeTarget();
      }
    }

    // Ball pickup / interception check
    if (!this.ballOwner && this.pickupCooldown <= 0) {
      for (const p of this.players) {
        if (p.redCarded || !p.rig.root.visible) continue;
        const d = Math.hypot(p.pos.x - this.ballPos.x, p.pos.z - this.ballPos.z);
        const reach = p.role === 'GK' ? 1.35 : 0.95;
        if (d < reach && this.ballPos.y < (p.role === 'GK' ? 2.1 : 1.35)) {
          const speed = this.ballVel.length();
          if (p.role === 'GK' && speed > 14 && p.teamSide !== this.lastTouchSide) {
            soundEngine.playSaveReaction();
            this.triggerCommentary('save', { playerName: p.data.name });
          }

          // Pass completion tracking
          if (this.lastTouchSide === p.teamSide && this.lastTouchPlayer && this.lastTouchPlayer !== p) {
            const s = p.teamSide === 'home' ? this.homeStats : this.awayStats;
            s.passesCompleted += 1;
          }

          this.ballOwner = p;
          this.lastTouchSide = p.teamSide;
          this.lastTouchPlayer = p;
          if (p.teamSide === 'home' && p.role !== 'GK') {
            this.selectControlledPlayer(p);
          }
          break;
        }
      }
    }

    // Goal Detection
    if (
      Math.abs(this.ballPos.z) >= PITCH_HALF_L + BALL_RADIUS * 0.35 &&
      Math.abs(this.ballPos.x) < GOAL_HALF_W - 0.08 &&
      this.ballPos.y < GOAL_HEIGHT - 0.05
    ) {
      const scoringSide: 'home' | 'away' = this.ballPos.z < 0 ? 'home' : 'away';
      this.handleGoalScored(scoringSide);
      return;
    }

    // Out of bounds: Touchline (Throw-in) or Endline (Corner / Goal Kick)
    if (Math.abs(this.ballPos.x) > PITCH_HALF_W + BALL_RADIUS) {
      const awardedTo = this.lastTouchSide === 'home' ? 'away' : 'home';
      this.triggerSetPiece(
        'throw_in',
        awardedTo,
        new THREE.Vector3(
          Math.sign(this.ballPos.x) * (PITCH_HALF_W - 0.4),
          0,
          this.ballPos.z
        )
      );
      return;
    }

    if (Math.abs(this.ballPos.z) > PITCH_HALF_L + BALL_RADIUS) {
      const crossedHomeEnd = this.ballPos.z > 0;
      const defendingSide: 'home' | 'away' = crossedHomeEnd ? 'home' : 'away';
      if (this.lastTouchSide === defendingSide) {
        // Corner kick for attacking team
        const attackingSide = defendingSide === 'home' ? 'away' : 'home';
        this.triggerSetPiece(
          'corner',
          attackingSide,
          new THREE.Vector3(
            Math.sign(this.ballPos.x || 1) * (PITCH_HALF_W - 0.5),
            0,
            Math.sign(this.ballPos.z) * (PITCH_HALF_L - 0.5)
          )
        );
      } else {
        // Goal kick for defending team
        this.triggerSetPiece(
          'goal_kick',
          defendingSide,
          new THREE.Vector3(
            0,
            0,
            Math.sign(this.ballPos.z) * (PITCH_HALF_L - 5.2)
          )
        );
      }
    }
  }

  private checkGoalpostCollisions() {
    const postRadius = 0.12 + BALL_RADIUS;
    [-PITCH_HALF_L, PITCH_HALF_L].forEach((zLine) => {
      if (Math.abs(this.ballPos.z - zLine) > postRadius) return;

      // Left & Right posts
      [-GOAL_HALF_W, GOAL_HALF_W].forEach((px) => {
        if (this.ballPos.y <= GOAL_HEIGHT) {
          const dx = this.ballPos.x - px;
          const dz = this.ballPos.z - zLine;
          const d = Math.hypot(dx, dz);
          if (d < postRadius && d > 0.001) {
            const nx = dx / d;
            const nz = dz / d;
            this.ballPos.x = px + nx * postRadius;
            this.ballPos.z = zLine + nz * postRadius;
            const dot = this.ballVel.x * nx + this.ballVel.z * nz;
            if (dot < 0) {
              this.ballVel.x -= 1.85 * dot * nx;
              this.ballVel.z -= 1.85 * dot * nz;
              soundEngine.playPostHit();
              this.triggerCommentary('post', {
                playerName: this.lastTouchPlayer?.data.name,
                teamName: this.getTeamName(this.lastTouchSide),
              });
            }
          }
        }
      });

      // Crossbar
      if (Math.abs(this.ballPos.x) <= GOAL_HALF_W) {
        const dy = this.ballPos.y - GOAL_HEIGHT;
        const dz = this.ballPos.z - zLine;
        const d = Math.hypot(dy, dz);
        if (d < postRadius && d > 0.001) {
          const ny = dy / d;
          const nz = dz / d;
          this.ballPos.y = GOAL_HEIGHT + ny * postRadius;
          this.ballPos.z = zLine + nz * postRadius;
          const dot = this.ballVel.y * ny + this.ballVel.z * nz;
          if (dot < 0) {
            this.ballVel.y -= 1.85 * dot * ny;
            this.ballVel.z -= 1.85 * dot * nz;
            soundEngine.playPostHit();
            this.triggerCommentary('post', {
              playerName: this.lastTouchPlayer?.data.name,
              teamName: this.getTeamName(this.lastTouchSide),
            });
          }
        }
      }
    });
  }

  private handleGoalScored(scoringSide: 'home' | 'away') {
    soundEngine.playGoalCheer();
    soundEngine.setCrowdExcitement(1.0);

    if (this.mode === 'practice') {
      this.practiceScore += 150;
      this.practiceStreak += 1;
      soundEngine.playTrainingHit(true);
      this.bannerTitle = 'GREAT FINISH!';
      this.bannerSubtitle = `Streak: ${this.practiceStreak}`;
      this.phaseTimer = 1.6;
      this.setupPracticeScenario();
      return;
    }

    if (scoringSide === 'home') {
      this.homeScore += 1;
      this.homeStats.goals += 1;
    } else {
      this.awayScore += 1;
      this.awayStats.goals += 1;
    }

    const scorerName =
      this.lastTouchSide === scoringSide && this.lastTouchPlayer
        ? this.lastTouchPlayer.data.name
        : this.getTeamName(scoringSide);

    this.players.forEach((p) => {
      if (p.teamSide === scoringSide && p.role !== 'GK') {
        p.celebrateTimer = 2.6;
      }
    });

    this.lastTouchSide = scoringSide;
    this.ballOwner = null;
    this.isChargingShot = false;
    this.shotCharge = 0;

    this.bannerTitle = 'GOAL!';
    this.bannerSubtitle = `${scorerName} · ${this.getTeamName(scoringSide)}`;
    this.phase = 'goal_celebration';
    this.phaseTimer = 2.5;

    this.triggerCommentary('goal', {
      playerName: scorerName,
      teamName: this.getTeamName(scoringSide),
    });
  }

  private updateCamera(dt: number) {
    const camMode = this.settings.cameraMode;
    const bx = this.ballPos.x;
    const bz = this.ballPos.z;

    if (this.phase === 'goal_celebration') {
      _camTarget.set(bx * 0.5 + 10, 6.5, bz + (bz < 0 ? 14 : -14));
      _camLookTarget.set(bx, 1.2, bz);
    } else if (camMode === 'action') {
      _camTarget.set(bx * 0.72, 15.5, bz + 19.5);
      _camLookTarget.set(bx * 0.85, 0.8, bz - 5);
    } else if (camMode === 'end_to_end') {
      _camTarget.set(bx * 0.45, 19.5, bz + 25);
      _camLookTarget.set(bx * 0.65, 0.6, bz - 7);
    } else {
      // Broadcast angled tactical view (upfield is always -Z, right is +X)
      _camTarget.set(bx * 0.58 + 15, 22.5, bz + 25.5);
      _camLookTarget.set(bx * 0.75, 0.5, bz - 4.5);
    }

    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTarget.x, 4.5, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTarget.y, 4.5, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTarget.z, 4.5, dt);
    _camLookCurrent.lerp(_camLookTarget, 1 - Math.exp(-6.5 * dt));
    this.camera.lookAt(_camLookCurrent);
  }

  private buildHudState(): MatchHudState {
    const cp = this.controlledPlayer;
    return {
      phase: this.phase,
      mode: this.mode,
      half: this.half,
      elapsedSeconds: this.elapsedSeconds,
      halfDurationSeconds: this.halfDurationSeconds,
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      homeStats: { ...this.homeStats },
      awayStats: { ...this.awayStats },
      controlledPlayerName: cp ? cp.data.name : '-',
      controlledPlayerNumber: cp ? cp.data.number : 0,
      controlledPlayerRole: cp ? cp.role : 'MID',
      controlledPlayerStamina: cp ? cp.stamina : 100,
      shotPower: this.shotCharge,
      bannerTitle: this.bannerTitle,
      bannerSubtitle: this.bannerSubtitle,
      setPieceLabel: this.setPieceLabel,
      commentary: this.latestCommentary,
      penaltyState:
        this.mode === 'penalty_shootout'
          ? {
              round: this.penaltyRound,
              turn: this.penaltyTurn,
              homeResults: [...this.penaltyHomeResults],
              awayResults: [...this.penaltyAwayResults],
              homeScore: this.penaltyHomeScore,
              awayScore: this.penaltyAwayScore,
              instruction:
                this.penaltyTurn === 'home'
                  ? 'Aim with A / D, hold & release SPACE (or Shoot) to strike!'
                  : 'Keeper! Press A (Left), W (Center), or D (Right) to dive!',
              aimX: this.penaltyAimX,
            }
          : null,
      practiceDrill: this.practiceDrill,
      practiceScore: this.practiceScore,
      practiceStreak: this.practiceStreak,
    };
  }

  private emitHud() {
    this.callbacks.onHudUpdate(this.buildHudState());
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
