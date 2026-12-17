class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private crowdGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceRunning = false;

  private muted = false;
  private masterVolume = 0.75;
  private sfxVolume = 0.85;
  private crowdVolume = 0.6;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.crowdGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.crowdGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureContext();
  }

  public setSettings(opts: {
    muted: boolean;
    masterVolume: number;
    sfxVolume: number;
    crowdVolume: number;
  }) {
    this.muted = opts.muted;
    this.masterVolume = opts.masterVolume;
    this.sfxVolume = opts.sfxVolume;
    this.crowdVolume = opts.crowdVolume;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.crowdGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.masterVolume, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(this.sfxVolume, now, 0.03);
    this.crowdGain.gain.setTargetAtTime(this.crowdVolume, now, 0.03);
  }

  public startAmbience() {
    const ctx = this.ensureContext();
    if (!ctx || !this.crowdGain || this.ambienceRunning) return;

    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Pink-ish noise for stadium crowd murmur
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
      b6 = white * 0.115926;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 520;
    filter.Q.value = 0.7;

    const gain = ctx.createGain();
    gain.gain.value = 0.14;

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.crowdGain);
    noise.start();

    this.ambienceFilter = filter;
    this.ambienceGain = gain;
    this.ambienceRunning = true;
  }

  public setCrowdExcitement(level: number) {
    if (!this.ctx || !this.ambienceGain || !this.ambienceFilter) return;
    const clamped = Math.max(0, Math.min(1, level));
    const now = this.ctx.currentTime;
    this.ambienceGain.gain.setTargetAtTime(0.12 + clamped * 0.25, now, 0.25);
    this.ambienceFilter.frequency.setTargetAtTime(480 + clamped * 520, now, 0.25);
  }

  public playButtonClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playKick(power = 0.7) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const p = Math.max(0.25, Math.min(1.2, power));

    // Low thump
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145 + p * 45, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.11);

    gain.gain.setValueAtTime(0.45 * p, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.14);

    // Crisp leather snap noise
    const bufLen = Math.floor(ctx.sampleRate * 0.04);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.25));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1100;
    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.28 * p, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.sfxGain);
    noise.start(now);
  }

  public playPostHit() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    [580, 1140, 1780].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.24 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45 - i * 0.08);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.48);
    });
  }

  public playWhistle(kind: 'kickoff' | 'foul' | 'fulltime' = 'kickoff') {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;

    const blow = (startOffset: number, dur: number) => {
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();

      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc1.frequency.setValueAtTime(2850, now + startOffset);
      osc2.frequency.setValueAtTime(2980, now + startOffset);

      // Pea-whistle trill
      lfo.frequency.value = 38;
      lfoGain.gain.value = 85;
      lfo.connect(lfoGain);
      lfoGain.connect(osc1.frequency);

      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.linearRampToValueAtTime(0.18, now + startOffset + 0.02);
      gain.gain.setValueAtTime(0.17, now + startOffset + dur - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + startOffset + dur);

      osc1.connect(gain);
      osc2.connect(gain);
      gain.connect(this.sfxGain!);

      osc1.start(now + startOffset);
      osc2.start(now + startOffset);
      lfo.start(now + startOffset);

      osc1.stop(now + startOffset + dur + 0.02);
      osc2.stop(now + startOffset + dur + 0.02);
      lfo.stop(now + startOffset + dur + 0.02);
    };

    if (kind === 'kickoff') {
      blow(0, 0.42);
    } else if (kind === 'foul') {
      blow(0, 0.25);
    } else {
      blow(0, 0.22);
      blow(0.32, 0.22);
      blow(0.64, 0.55);
    }
  }

  public playGoalCheer() {
    const ctx = this.ensureContext();
    if (!ctx || !this.crowdGain || !this.sfxGain) return;
    const now = ctx.currentTime;

    // Swelling stadium roar
    const bufLen = ctx.sampleRate * 2.8;
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(700, now);
    filter.frequency.linearRampToValueAtTime(1200, now + 0.6);
    filter.frequency.linearRampToValueAtTime(650, now + 2.7);
    filter.Q.value = 0.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.55, now + 0.35);
    gain.gain.exponentialRampToValueAtTime(0.01, now + 2.7);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.crowdGain);
    noise.start(now);

    // Victory stadium horn chord (C-E-G)
    [261.63, 329.63, 392.0, 523.25].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + 0.05);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1400;

      g.gain.setValueAtTime(0.001, now + 0.05);
      g.gain.linearRampToValueAtTime(0.045 / (idx * 0.3 + 1), now + 0.18);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.45);

      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + 0.05);
      osc.stop(now + 1.5);
    });
  }

  public playSaveReaction() {
    const ctx = this.ensureContext();
    if (!ctx || !this.crowdGain || !this.sfxGain) return;
    const now = ctx.currentTime;

    // Crowd "oooh!" swell + glove slap
    const bufLen = Math.floor(ctx.sampleRate * 1.1);
    const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = Math.random() * 2 - 1;
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(980, now + 0.28);
    bp.frequency.exponentialRampToValueAtTime(420, now + 1.0);
    bp.Q.value = 1.1;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.36, now + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.005, now + 1.05);

    noise.connect(bp);
    bp.connect(gain);
    gain.connect(this.crowdGain);
    noise.start(now);

    // Glove parry impact
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(65, now + 0.08);
    g.gain.setValueAtTime(0.28, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playCardSting(isRed: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const freqs = isRed ? [220, 185, 146] : [330, 293];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now + idx * 0.11);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 950;
      g.gain.setValueAtTime(0.08, now + idx * 0.11);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.11 + 0.18);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + idx * 0.11);
      osc.stop(now + idx * 0.11 + 0.2);
    });
  }

  public playTrainingHit(success: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const now = ctx.currentTime;
    const notes = success ? [523.25, 659.25, 783.99] : [220, 165];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = success ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + idx * 0.06);
      g.gain.setValueAtTime(0.14, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.18);
    });
  }

  /**
   * Synthesizes a Web Audio broadcast commentator vocal-formant cadence cue
   * + optional Web Speech API narration when enabled and unmuted.
   */
  public speakCommentary(text: string, excitement: 'calm' | 'high' | 'goal', enableVoice = true) {
    const ctx = this.ensureContext();
    if (ctx && this.sfxGain && !this.muted) {
      const now = ctx.currentTime;
      // Broadcast desk chime / formant pulse via Web Audio API
      const notes =
        excitement === 'goal'
          ? [440, 554.37, 659.25, 880]
          : excitement === 'high'
            ? [392, 523.25]
            : [329.63, 392];

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const bp = ctx.createBiquadFilter();
        const g = ctx.createGain();

        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now + idx * 0.055);
        // Formant filter sweep gives subtle broadcast announcer inflection
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(excitement === 'goal' ? 1400 : 1050, now + idx * 0.055);
        bp.Q.value = 2.4;

        g.gain.setValueAtTime(0.001, now + idx * 0.055);
        g.gain.linearRampToValueAtTime(excitement === 'goal' ? 0.07 : 0.04, now + idx * 0.055 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.055 + 0.18);

        osc.connect(bp);
        bp.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now + idx * 0.055);
        osc.stop(now + idx * 0.055 + 0.2);
      });
    }

    if (
      enableVoice &&
      !this.muted &&
      typeof window !== 'undefined' &&
      'speechSynthesis' in window
    ) {
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.rate = excitement === 'goal' ? 1.18 : 1.06;
        utter.pitch = excitement === 'goal' ? 1.15 : 0.98;
        utter.volume = Math.max(0, Math.min(1, this.masterVolume * this.sfxVolume));
        window.speechSynthesis.speak(utter);
      } catch {
        // Ignore speech synthesis failures in headless environments
      }
    }
  }
}

export const soundEngine = new SoundEngine();
