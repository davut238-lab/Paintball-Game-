import { WeaponId } from './types';

export type ImpactSurface =
  | 'bunker'
  | 'crate'
  | 'barrel'
  | 'concrete'
  | 'rock'
  | 'log'
  | 'wall'
  | 'hit'
  | 'elim';

class PaintballAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = false;
  private windSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private birdTimerId: number | null = null;
  private natureActive: boolean = false;

  constructor() {
    try {
      const saved = window.localStorage.getItem('paintball_arena_muted');
      if (saved === '1') {
        this.muted = true;
      }
    } catch {
      // Ignore storage errors
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      window.localStorage.setItem('paintball_arena_muted', this.muted ? '1' : '0');
    } catch {
      // Ignore storage errors
    }
    if (this.muted) {
      this.teardownAmbienceNodes();
    } else if (this.natureActive) {
      this.unlock();
      this.startAmbienceNodes();
    }
    return this.muted;
  }

  public unlock(): void {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.createNoiseBuffer();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = sampleRate * 1.2;
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    // Slightly pink-weighted noise for realistic pneumatic air & turf rustle
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.85 * b0 + white * 0.15;
      b1 = 0.55 * b1 + white * 0.45;
      data[i] = Math.max(-1, Math.min(1, (white * 0.45 + b1 * 0.35 + b0 * 0.4)));
    }
    this.noiseBuffer = buffer;
  }

  private ensureReady(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      this.unlock();
    }
    if (!this.ctx || this.ctx.state !== 'running') return null;
    return this.ctx;
  }

  /**
   * Realistic electro-pneumatic HPA paintball marker foley:
   * 1) Mechanical bolt transient click
   * 2) Compressed air barrel pop (low resonant thwup)
   * 3) Ported barrel air hiss tail
   */
  public playShot(weapon: WeaponId, isPlayer: boolean): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const vol = isPlayer ? 0.26 : 0.095;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    // 1. Sub-chamber HPA air thwup
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = weapon === 'sniper' ? 'triangle' : 'sine';
    const startFreq =
      weapon === 'sniper'
        ? 290
        : weapon === 'scatter'
          ? 185
          : weapon === 'dual'
            ? 245
            : 225;
    body.frequency.setValueAtTime(startFreq * pitchJitter, now);
    body.frequency.exponentialRampToValueAtTime(48, now + 0.072);

    bodyGain.gain.setValueAtTime(vol * 1.05, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.082);
    body.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    body.start(now);
    body.stop(now + 0.088);

    // 2. Mechanical bolt clack (crisp high-mid snap)
    const bolt = ctx.createOscillator();
    const boltGain = ctx.createGain();
    bolt.type = 'square';
    bolt.frequency.setValueAtTime(1450 * pitchJitter, now);
    bolt.frequency.exponentialRampToValueAtTime(380, now + 0.016);
    boltGain.gain.setValueAtTime(vol * 0.22, now);
    boltGain.gain.exponentialRampToValueAtTime(0.001, now + 0.018);
    bolt.connect(boltGain);
    boltGain.connect(ctx.destination);
    bolt.start(now);
    bolt.stop(now + 0.02);

    // 3. Ported barrel compressed air puff
    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(
      (weapon === 'scatter' ? 1250 : weapon === 'sniper' ? 2400 : 1950) * pitchJitter,
      now
    );
    filter.frequency.exponentialRampToValueAtTime(680, now + 0.065);
    filter.Q.setValueAtTime(1.4, now);

    const airGain = ctx.createGain();
    airGain.gain.setValueAtTime(vol * 0.9, now);
    airGain.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'scatter' ? 0.095 : 0.062));

    air.connect(filter);
    filter.connect(airGain);
    airGain.connect(ctx.destination);
    air.start(now, Math.random() * 0.4);
    air.stop(now + 0.11);
  }

  /**
   * Surface-aware realistic paintball impact:
   * - 'bunker': Hollow PVC vinyl thump + wet gelatin break
   * - 'crate': Solid woody thock + wet gelatin break
   * - 'wall': Hard concrete slap + wet splash
   * - 'hit' / 'elim': Heavy jersey splack + clear elimination confirm
   */
  public playSplat(surface: ImpactSurface, isNearPlayer = true): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const baseVol =
      surface === 'elim'
        ? 0.3
        : surface === 'hit'
          ? 0.23
          : isNearPlayer
            ? 0.13
            : 0.055;

    // 1. Wet gelatin paintball shell burst (*splack*)
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const startCut = surface === 'hit' || surface === 'elim' ? 2100 : 1550;
    filter.frequency.setValueAtTime(startCut * (0.88 + Math.random() * 0.24), now);
    filter.frequency.exponentialRampToValueAtTime(240, now + 0.11);
    filter.Q.setValueAtTime(2.2, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(baseVol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.125);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now, Math.random() * 0.5);
    noise.stop(now + 0.135);

    // 2. Surface acoustic body resonance
    if (surface === 'bunker') {
      // Inflatable PVC hollow drum thump
      const pvc = ctx.createOscillator();
      const pvcGain = ctx.createGain();
      pvc.type = 'sine';
      pvc.frequency.setValueAtTime(145 * (0.92 + Math.random() * 0.16), now);
      pvc.frequency.exponentialRampToValueAtTime(54, now + 0.11);
      pvcGain.gain.setValueAtTime(baseVol * 0.95, now);
      pvcGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      pvc.connect(pvcGain);
      pvcGain.connect(ctx.destination);
      pvc.start(now);
      pvc.stop(now + 0.13);
    } else if (surface === 'crate' || surface === 'log') {
      // Wooden crate or dense pine timber log knock (*thock*)
      const wood = ctx.createOscillator();
      const wGain = ctx.createGain();
      wood.type = 'triangle';
      const startF = surface === 'log' ? 235 : 310;
      wood.frequency.setValueAtTime(startF * (0.9 + Math.random() * 0.2), now);
      wood.frequency.exponentialRampToValueAtTime(surface === 'log' ? 76 : 105, now + 0.065);
      wGain.gain.setValueAtTime(baseVol * 0.88, now);
      wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      wood.connect(wGain);
      wGain.connect(ctx.destination);
      wood.start(now);
      wood.stop(now + 0.08);
    } else if (surface === 'barrel') {
      // Metallic steel drum resonant clang (*bong-tink*)
      const metal = ctx.createOscillator();
      const mGain = ctx.createGain();
      metal.type = 'triangle';
      metal.frequency.setValueAtTime(520 * (0.9 + Math.random() * 0.2), now);
      metal.frequency.exponentialRampToValueAtTime(195, now + 0.14);
      mGain.gain.setValueAtTime(baseVol * 0.9, now);
      mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      metal.connect(mGain);
      mGain.connect(ctx.destination);
      metal.start(now);
      metal.stop(now + 0.17);
    } else if (surface === 'concrete' || surface === 'rock') {
      // Hard granite rock / concrete stone slap
      const stone = ctx.createOscillator();
      const stGain = ctx.createGain();
      stone.type = 'sine';
      const baseRock = surface === 'rock' ? 430 : 380;
      stone.frequency.setValueAtTime(baseRock * (0.9 + Math.random() * 0.2), now);
      stone.frequency.exponentialRampToValueAtTime(115, now + 0.048);
      stGain.gain.setValueAtTime(baseVol * 0.82, now);
      stGain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
      stone.connect(stGain);
      stGain.connect(ctx.destination);
      stone.start(now);
      stone.stop(now + 0.065);
    } else if (surface === 'hit' || surface === 'elim') {
      // Heavy chest/mask thump
      const thud = ctx.createOscillator();
      const tGain = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(175, now);
      thud.frequency.exponentialRampToValueAtTime(48, now + 0.085);
      tGain.gain.setValueAtTime(baseVol * 0.8, now);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      thud.connect(tGain);
      tGain.connect(ctx.destination);
      thud.start(now);
      thud.stop(now + 0.1);
    }

    if (surface === 'elim') {
      const ping = ctx.createOscillator();
      const pGain = ctx.createGain();
      ping.type = 'triangle';
      ping.frequency.setValueAtTime(540, now + 0.025);
      ping.frequency.exponentialRampToValueAtTime(860, now + 0.14);
      pGain.gain.setValueAtTime(0.13, now + 0.025);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
      ping.connect(pGain);
      pGain.connect(ctx.destination);
      ping.start(now + 0.025);
      ping.stop(now + 0.21);
    }
  }

  public playSlide(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.27);
    filter.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.035);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now, Math.random() * 0.3);
    noise.stop(now + 0.3);
  }

  public playFootstep(surface: 'turf' | 'woodland' | 'concrete'): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = surface === 'concrete' ? 920 : surface === 'woodland' ? 560 : 420;
    filter.frequency.setValueAtTime(baseFreq * (0.9 + Math.random() * 0.2), now);
    filter.Q.setValueAtTime(surface === 'concrete' ? 1.8 : 1.1, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.036, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now, Math.random() * 0.6);
    noise.stop(now + 0.065);
  }

  /**
   * Paintball grazing bunker / metal barrel ricochet bounce ("boing-twack").
   */
  public playRicochet(isNearPlayer = true): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = isNearPlayer ? 0.16 : 0.065;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const base = 360 + Math.random() * 140;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 2.15, now + 0.055);
    osc.frequency.exponentialRampToValueAtTime(base * 0.68, now + 0.14);

    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /**
   * Rhythmic enclosed-mask sprint breathing (inhale/exhale filtered pink air).
   */
  public playBreath(intensity: number, exhale: boolean): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const dur = exhale ? 0.34 : 0.28;
    const vol = Math.min(0.11, 0.032 + intensity * 0.065);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(exhale ? 680 : 940, now);
    filter.frequency.exponentialRampToValueAtTime(exhale ? 420 : 640, now + dur);
    filter.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + dur * 0.32);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    noise.start(now, Math.random() * 0.4);
    noise.stop(now + dur + 0.02);
  }

  public playJump(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, now);
    osc.frequency.exponentialRampToValueAtTime(185, now + 0.08);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playLand(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.09);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  /**
   * Realistic paintball pod reload:
   * Flip-lid snap -> cascading gelatin balls rattling into hopper -> lid shut click
   */
  public playReload(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Pod lid open snap
    const snap = ctx.createOscillator();
    const sGain = ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(620, now);
    snap.frequency.exponentialRampToValueAtTime(240, now + 0.03);
    sGain.gain.setValueAtTime(0.09, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    snap.connect(sGain);
    sGain.connect(ctx.destination);
    snap.start(now);
    snap.stop(now + 0.04);

    // 2. Cascading paintballs pouring into plastic hopper
    const rattleTimes = [0.09, 0.14, 0.19, 0.25, 0.31, 0.38];
    rattleTimes.forEach((offset, idx) => {
      const ball = ctx.createOscillator();
      const bGain = ctx.createGain();
      ball.type = 'sine';
      ball.frequency.setValueAtTime(360 + ((idx * 97) % 240), now + offset);
      ball.frequency.exponentialRampToValueAtTime(160, now + offset + 0.025);
      bGain.gain.setValueAtTime(0.045, now + offset);
      bGain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.028);
      ball.connect(bGain);
      bGain.connect(ctx.destination);
      ball.start(now + offset);
      ball.stop(now + offset + 0.03);
    });

    // 3. Hopper lid snap close
    const shut = ctx.createOscillator();
    const shGain = ctx.createGain();
    shut.type = 'square';
    shut.frequency.setValueAtTime(760, now + 0.52);
    shut.frequency.exponentialRampToValueAtTime(310, now + 0.55);
    shGain.gain.setValueAtTime(0.06, now + 0.52);
    shGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    shut.connect(shGain);
    shGain.connect(ctx.destination);
    shut.start(now + 0.52);
    shut.stop(now + 0.57);
  }

  public playPowerUp(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    [523.25, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.11, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.15);
    });
  }

  public playRespawn(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    [392, 587.33].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.1, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.14);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.15);
    });
  }

  public playPurchase(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.095, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.17);
    });
  }

  public playMatchEnd(victory: boolean): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = victory ? [392, 523.25, 659.25, 783.99] : [330, 293.66, 246.94];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = victory ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(victory ? 0.12 : 0.075, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.27);
    });
  }

  /**
   * Subtle procedural woodland ambience: soft pine-needle breeze + occasional distant forest songbirds.
   */
  public startNatureAmbience(): void {
    this.natureActive = true;
    if (this.muted) return;
    this.unlock();
    this.startAmbienceNodes();
  }

  public stopNatureAmbience(): void {
    this.natureActive = false;
    this.teardownAmbienceNodes();
  }

  private startAmbienceNodes(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    if (this.windSource) return;

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(380, ctx.currentTime);
    filter.Q.setValueAtTime(0.85, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.022, ctx.currentTime + 1.2);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.windSource = src;
    this.windGain = gain;

    const scheduleBird = () => {
      if (!this.natureActive || this.muted) return;
      this.playDistantBirdChirp();
      this.birdTimerId = window.setTimeout(scheduleBird, 3600 + Math.random() * 5200);
    };
    this.birdTimerId = window.setTimeout(scheduleBird, 1800 + Math.random() * 2600);
  }

  private teardownAmbienceNodes(): void {
    if (this.birdTimerId !== null) {
      window.clearTimeout(this.birdTimerId);
      this.birdTimerId = null;
    }
    if (this.windSource) {
      try {
        this.windSource.stop();
        this.windSource.disconnect();
      } catch {
        // ignore already stopped
      }
      this.windSource = null;
    }
    if (this.windGain) {
      try {
        this.windGain.disconnect();
      } catch {
        // ignore
      }
      this.windGain = null;
    }
  }

  private playDistantBirdChirp(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const notes = 2 + Math.floor(Math.random() * 2);
    const baseFreq = 2250 + Math.random() * 1150;

    for (let i = 0; i < notes; i++) {
      const start = now + i * 0.13;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(baseFreq * (0.92 + i * 0.08), start);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * (1.28 - i * 0.05), start + 0.055);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.88, start + 0.105);

      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.linearRampToValueAtTime(0.014, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.12);
    }
  }
}

export const paintballAudio = new PaintballAudio();
