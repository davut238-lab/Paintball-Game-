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

export type SpatialPos = [number, number, number];

class PaintballAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private indoorReverbBuffer: AudioBuffer | null = null;
  private outdoorReverbBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private convolver: ConvolverNode | null = null;
  private reverbReturn: GainNode | null = null;
  private isIndoorSpace: boolean = false;
  private muted: boolean = false;
  private windSource: AudioBufferSourceNode | null = null;
  private windGain: GainNode | null = null;
  private birdTimerId: number | null = null;
  private natureActive: boolean = false;
  private musicActive: boolean = false;
  private musicDucked: boolean = false;
  private musicBus: GainNode | null = null;
  private musicReverbSend: GainNode | null = null;
  private musicTimerId: number | null = null;
  private musicNextNoteTime: number = 0;
  private musicStep: number = 0;
  private boatActive: boolean = false;
  private boatOsc: OscillatorNode | null = null;
  private boatOsc2: OscillatorNode | null = null;
  private boatGain: GainNode | null = null;
  private boatWaterSrc: AudioBufferSourceNode | null = null;
  private boatWaterFilter: BiquadFilterNode | null = null;
  private boatWaterGain: GainNode | null = null;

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
      this.teardownActionMusicNodes(true);
      this.teardownBoatNodes();
    } else {
      this.unlock();
      if (this.natureActive) {
        this.startAmbienceNodes();
      }
      if (this.musicActive) {
        this.startActionMusicNodes();
      }
      if (this.boatActive) {
        this.startBoatNodes();
      }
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
      this.initReverbBus();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx
        .resume()
        .then(() => this.onContextRunning())
        .catch(() => {});
    } else if (this.ctx.state === 'running') {
      this.onContextRunning();
    }
  }

  private onContextRunning(): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    if (this.natureActive && !this.windSource) {
      this.startAmbienceNodes();
    }
    if (this.musicActive && this.musicTimerId === null) {
      this.startActionMusicNodes();
    }
    if (this.boatActive && !this.boatOsc) {
      this.startBoatNodes();
    }
  }

  /**
   * Switch real-time convolution acoustics between cavernous indoor concrete warehouse
   * and open-air woodland slapback reverb.
   */
  public setAcousticSpace(isIndoor: boolean): void {
    this.isIndoorSpace = isIndoor;
    if (!this.ctx || !this.convolver || !this.reverbReturn) return;
    const targetBuf = isIndoor ? this.indoorReverbBuffer : this.outdoorReverbBuffer;
    if (targetBuf && this.convolver.buffer !== targetBuf) {
      this.convolver.buffer = targetBuf;
    }
    this.reverbReturn.gain.setTargetAtTime(isIndoor ? 0.56 : 0.2, this.ctx.currentTime, 0.08);
  }

  /**
   * Sync Web Audio 3D AudioListener every frame to the player's camera position & facing basis
   * so headphones convey accurate directional PannerNode gunshot & impact positioning.
   */
  public updateListener(
    px: number,
    py: number,
    pz: number,
    fwdX: number,
    fwdY: number,
    fwdZ: number,
    upX: number,
    upY: number,
    upZ: number
  ): void {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const listener = this.ctx.listener;
    try {
      if (listener.positionX) {
        // Direct .value assignment avoids unbounded AudioParam automation timeline buildup!
        listener.positionX.value = px;
        listener.positionY.value = py;
        listener.positionZ.value = pz;
        listener.forwardX.value = fwdX;
        listener.forwardY.value = fwdY;
        listener.forwardZ.value = fwdZ;
        listener.upX.value = upX;
        listener.upY.value = upY;
        listener.upZ.value = upZ;
      } else {
        // Legacy Safari / older Web Audio fallback
        (listener as unknown as { setPosition: (x: number, y: number, z: number) => void }).setPosition(
          px,
          py,
          pz
        );
        (
          listener as unknown as {
            setOrientation: (
              fx: number,
              fy: number,
              fz: number,
              ux: number,
              uy: number,
              uz: number
            ) => void;
          }
        ).setOrientation(fwdX, fwdY, fwdZ, upX, upY, upZ);
      }
    } catch {
      // Ignore unsupported listener parameter updates
    }
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * 1.4);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    // Slightly pink-weighted noise for realistic pneumatic air, footsteps & turf rustle
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.85 * b0 + white * 0.15;
      b1 = 0.55 * b1 + white * 0.45;
      data[i] = Math.max(-1, Math.min(1, white * 0.45 + b1 * 0.35 + b0 * 0.4));
    }
    this.noiseBuffer = buffer;
  }

  private createReverbImpulse(durationSec: number, decay: number, earlyReflections: boolean): AudioBuffer | null {
    if (!this.ctx) return null;
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * durationSec);
    const ir = this.ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = ir.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const env = Math.pow(1 - t, decay);
        const white = Math.random() * 2 - 1;
        // Progressive high-frequency air/wall absorption as tail decays
        const smooth = 0.25 + t * 0.62;
        lp = lp * smooth + white * (1 - smooth);
        data[i] = lp * env * 0.72;
      }
      if (earlyReflections) {
        // Distinct hard concrete warehouse wall & ceiling early reflections
        const tapMs = ch === 0 ? [14, 29, 47, 71, 108] : [18, 34, 53, 79, 118];
        tapMs.forEach((ms, idx) => {
          const sampleIdx = Math.floor((ms / 1000) * sr);
          if (sampleIdx < len) {
            data[sampleIdx] += (0.58 - idx * 0.09) * (idx % 2 === 0 ? 1 : -1);
          }
        });
      }
    }
    return ir;
  }

  private initReverbBus(): void {
    if (!this.ctx) return;
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.94;
    this.masterGain.connect(this.ctx.destination);

    this.indoorReverbBuffer = this.createReverbImpulse(1.55, 2.55, true);
    this.outdoorReverbBuffer = this.createReverbImpulse(0.45, 3.8, false);

    this.convolver = this.ctx.createConvolver();
    this.convolver.buffer = this.isIndoorSpace
      ? this.indoorReverbBuffer
      : this.outdoorReverbBuffer;

    // Gentle high-pass on reverb tail so low-end stays tight and punchy
    const reverbHp = this.ctx.createBiquadFilter();
    reverbHp.type = 'highpass';
    reverbHp.frequency.value = 180;

    this.reverbReturn = this.ctx.createGain();
    this.reverbReturn.gain.value = this.isIndoorSpace ? 0.56 : 0.2;

    this.convolver.connect(reverbHp);
    reverbHp.connect(this.reverbReturn);
    this.reverbReturn.connect(this.masterGain);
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
   * Routes a sound source through a 3D HRTF PannerNode (when spatialPos is provided)
   * and feeds both the dry master output and the real-time ConvolverNode reverb bus.
   */
  private routeOutput(
    ctx: AudioContext,
    sourceOut: AudioNode,
    spatialPos?: SpatialPos,
    reverbAmount = 0.32
  ): void {
    const dest = this.masterGain ?? ctx.destination;
    let busNode: AudioNode = sourceOut;
    let panner: PannerNode | null = null;
    let sendGain: GainNode | null = null;

    if (spatialPos && typeof ctx.createPanner === 'function') {
      panner = ctx.createPanner();
      panner.panningModel = 'HRTF';
      panner.distanceModel = 'inverse';
      panner.refDistance = 3.8;
      panner.maxDistance = 62;
      panner.rolloffFactor = 1.15;
      if (panner.positionX) {
        panner.positionX.value = spatialPos[0];
        panner.positionY.value = spatialPos[1];
        panner.positionZ.value = spatialPos[2];
      } else {
        panner.setPosition(spatialPos[0], spatialPos[1], spatialPos[2]);
      }
      sourceOut.connect(panner);
      busNode = panner;
    }

    busNode.connect(dest);

    if (this.convolver && reverbAmount > 0.01) {
      sendGain = ctx.createGain();
      sendGain.gain.value = reverbAmount * (this.isIndoorSpace ? 1.15 : 0.65);
      busNode.connect(sendGain);
      sendGain.connect(this.convolver);
    }

    // Disconnect short-lived spatial PannerNode & sendGain after transient playback finishes so HRTF nodes never pile up
    window.setTimeout(() => {
      try {
        sourceOut.disconnect();
        panner?.disconnect();
        sendGain?.disconnect();
      } catch {
        // Already disconnected
      }
    }, 750);
  }

  /**
   * Realistic electro-pneumatic HPA paintball marker foley with 3D directional panning & warehouse reverb:
   * 1) Mechanical bolt transient click
   * 2) Compressed air barrel pop (low resonant thwup)
   * 3) Ported barrel air hiss tail
   */
  public playShot(weapon: WeaponId, isPlayer: boolean, spatialPos?: SpatialPos): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    // Spatialized remote bots use higher source gain because inverse-distance PannerNode attenuates realistically
    const vol = isPlayer ? 0.27 : spatialPos ? 0.34 : 0.1;
    const pitchJitter = 0.94 + Math.random() * 0.12;

    const mixBus = ctx.createGain();
    mixBus.gain.value = 1.0;
    this.routeOutput(
      ctx,
      mixBus,
      isPlayer ? undefined : spatialPos,
      this.isIndoorSpace ? 0.65 : 0.28
    );

    // 1. Heavy low-end tactical chamber punch tailored per weapon class
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type =
      weapon === 'sniper' || weapon === 'rail'
        ? 'sawtooth'
        : weapon === 'lmg'
          ? 'square'
          : 'triangle';
    const startFreq =
      weapon === 'rail'
        ? 310
        : weapon === 'sniper'
          ? 240
          : weapon === 'scatter'
            ? 145
            : weapon === 'lmg'
              ? 162
              : weapon === 'smg'
                ? 235
                : weapon === 'burst'
                  ? 215
                  : weapon === 'dual'
                    ? 205
                    : 185;
    const bodyDur =
      weapon === 'smg' ? 0.068 : weapon === 'lmg' ? 0.125 : weapon === 'rail' ? 0.12 : 0.095;
    body.frequency.setValueAtTime(startFreq * pitchJitter, now);
    body.frequency.exponentialRampToValueAtTime(weapon === 'rail' ? 54 : 36, now + bodyDur);

    const bodyLp = ctx.createBiquadFilter();
    bodyLp.type = 'lowpass';
    bodyLp.frequency.setValueAtTime(
      weapon === 'rail'
        ? 1450
        : weapon === 'sniper'
          ? 920
          : weapon === 'smg'
            ? 560
            : weapon === 'lmg'
              ? 760
              : 680,
      now
    );

    const bodyVolMult = weapon === 'smg' ? 0.92 : weapon === 'lmg' ? 1.36 : 1.28;
    bodyGain.gain.setValueAtTime(vol * bodyVolMult, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + bodyDur + 0.018);
    body.connect(bodyLp);
    bodyLp.connect(bodyGain);
    bodyGain.connect(mixBus);
    body.start(now);
    body.stop(now + bodyDur + 0.022);

    // 2. Mechanical bolt-carrier snap (or magnetic induction ping for Apex MK-II Rail DMR)
    const bolt = ctx.createOscillator();
    const boltGain = ctx.createGain();
    bolt.type = weapon === 'rail' ? 'sine' : 'square';
    bolt.frequency.setValueAtTime(
      (weapon === 'rail' ? 2350 : weapon === 'smg' ? 1900 : 1620) * pitchJitter,
      now
    );
    bolt.frequency.exponentialRampToValueAtTime(
      weapon === 'rail' ? 680 : 420,
      now + (weapon === 'rail' ? 0.065 : 0.022)
    );
    boltGain.gain.setValueAtTime(vol * (weapon === 'rail' ? 0.34 : 0.28), now);
    boltGain.gain.exponentialRampToValueAtTime(0.001, now + (weapon === 'rail' ? 0.072 : 0.025));
    bolt.connect(boltGain);
    boltGain.connect(mixBus);
    bolt.start(now);
    bolt.stop(now + (weapon === 'rail' ? 0.076 : 0.028));

    // 3. High-pressure muzzle crack / suppressed air puff tailored per weapon
    const air = ctx.createBufferSource();
    air.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const airFreq =
      weapon === 'scatter'
        ? 980
        : weapon === 'sniper'
          ? 1850
          : weapon === 'rail'
            ? 2200
            : weapon === 'smg'
              ? 1220
              : weapon === 'lmg'
                ? 1120
                : 1480;
    filter.frequency.setValueAtTime(airFreq * pitchJitter, now);
    filter.frequency.exponentialRampToValueAtTime(weapon === 'smg' ? 380 : 460, now + 0.092);
    filter.Q.setValueAtTime(weapon === 'smg' ? 1.5 : 1.15, now);

    const airGain = ctx.createGain();
    const airVolMult = weapon === 'smg' ? 0.78 : weapon === 'lmg' ? 1.24 : 1.12;
    const airDur =
      weapon === 'scatter'
        ? 0.125
        : weapon === 'smg'
          ? 0.058
          : weapon === 'lmg'
            ? 0.105
            : 0.092;
    airGain.gain.setValueAtTime(vol * airVolMult, now);
    airGain.gain.exponentialRampToValueAtTime(0.001, now + airDur);

    air.connect(filter);
    filter.connect(airGain);
    airGain.connect(mixBus);
    air.start(now, Math.random() * 0.4);
    air.stop(now + 0.135);
  }

  /**
   * Surface-aware realistic paintball impact with 3D spatial panning & real-time reverb.
   */
  public playSplat(surface: ImpactSurface, isNearPlayer = true, spatialPos?: SpatialPos): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;

    const now = ctx.currentTime;
    const baseVol =
      surface === 'elim'
        ? 0.3
        : surface === 'hit'
          ? 0.24
          : spatialPos
            ? 0.28
            : isNearPlayer
              ? 0.14
              : 0.06;

    const mixBus = ctx.createGain();
    mixBus.gain.value = 1.0;
    const useSpatial = surface !== 'hit' && surface !== 'elim' ? spatialPos : undefined;
    this.routeOutput(
      ctx,
      mixBus,
      useSpatial,
      surface === 'elim' ? 0.42 : this.isIndoorSpace ? 0.52 : 0.22
    );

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
    gain.connect(mixBus);
    noise.start(now, Math.random() * 0.5);
    noise.stop(now + 0.135);

    // 2. Surface acoustic body resonance
    if (surface === 'bunker') {
      const pvc = ctx.createOscillator();
      const pvcGain = ctx.createGain();
      pvc.type = 'sine';
      pvc.frequency.setValueAtTime(145 * (0.92 + Math.random() * 0.16), now);
      pvc.frequency.exponentialRampToValueAtTime(54, now + 0.11);
      pvcGain.gain.setValueAtTime(baseVol * 0.95, now);
      pvcGain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      pvc.connect(pvcGain);
      pvcGain.connect(mixBus);
      pvc.start(now);
      pvc.stop(now + 0.13);
    } else if (surface === 'crate' || surface === 'log') {
      const wood = ctx.createOscillator();
      const wGain = ctx.createGain();
      wood.type = 'triangle';
      const startF = surface === 'log' ? 235 : 310;
      wood.frequency.setValueAtTime(startF * (0.9 + Math.random() * 0.2), now);
      wood.frequency.exponentialRampToValueAtTime(surface === 'log' ? 76 : 105, now + 0.065);
      wGain.gain.setValueAtTime(baseVol * 0.88, now);
      wGain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      wood.connect(wGain);
      wGain.connect(mixBus);
      wood.start(now);
      wood.stop(now + 0.08);
    } else if (surface === 'barrel') {
      const metal = ctx.createOscillator();
      const mGain = ctx.createGain();
      metal.type = 'triangle';
      metal.frequency.setValueAtTime(520 * (0.9 + Math.random() * 0.2), now);
      metal.frequency.exponentialRampToValueAtTime(195, now + 0.14);
      mGain.gain.setValueAtTime(baseVol * 0.9, now);
      mGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      metal.connect(mGain);
      mGain.connect(mixBus);
      metal.start(now);
      metal.stop(now + 0.17);
    } else if (surface === 'concrete' || surface === 'rock' || surface === 'wall') {
      const stone = ctx.createOscillator();
      const stGain = ctx.createGain();
      stone.type = 'sine';
      const baseRock = surface === 'rock' ? 430 : 380;
      stone.frequency.setValueAtTime(baseRock * (0.9 + Math.random() * 0.2), now);
      stone.frequency.exponentialRampToValueAtTime(115, now + 0.048);
      stGain.gain.setValueAtTime(baseVol * 0.82, now);
      stGain.gain.exponentialRampToValueAtTime(0.001, now + 0.058);
      stone.connect(stGain);
      stGain.connect(mixBus);
      stone.start(now);
      stone.stop(now + 0.065);
    } else if (surface === 'hit' || surface === 'elim') {
      const thud = ctx.createOscillator();
      const tGain = ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(175, now);
      thud.frequency.exponentialRampToValueAtTime(48, now + 0.085);
      tGain.gain.setValueAtTime(baseVol * 0.8, now);
      tGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      thud.connect(tGain);
      tGain.connect(mixBus);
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
      pGain.connect(this.masterGain ?? ctx.destination);
      ping.start(now + 0.025);
      ping.stop(now + 0.21);
    }
  }

  /**
   * High-velocity paintball near-miss Doppler whiz-by ("vınlama") spatially positioned beside the player's ear.
   */
  public playNearMiss(spatialPos?: SpatialPos): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    const mixBus = ctx.createGain();
    mixBus.gain.value = 1.0;
    this.routeOutput(ctx, mixBus, spatialPos, this.isIndoorSpace ? 0.35 : 0.12);

    // 1. Air-shear Doppler whoosh
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(3200 + Math.random() * 550, now);
    filter.frequency.exponentialRampToValueAtTime(520, now + 0.15);
    filter.Q.setValueAtTime(3.2, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.24, now + 0.032);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.17);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(mixBus);
    noise.start(now, Math.random() * 0.4);
    noise.stop(now + 0.19);

    // 2. Subtle high-speed gelatin zip whistle
    const zip = ctx.createOscillator();
    const zGain = ctx.createGain();
    zip.type = 'sine';
    zip.frequency.setValueAtTime(1650 + Math.random() * 320, now);
    zip.frequency.exponentialRampToValueAtTime(420, now + 0.12);
    zGain.gain.setValueAtTime(0.001, now);
    zGain.gain.linearRampToValueAtTime(0.085, now + 0.02);
    zGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    zip.connect(zGain);
    zGain.connect(mixBus);
    zip.start(now);
    zip.stop(now + 0.14);
  }

  /**
   * Deep adrenaline / suppression dual-pulse heartbeat ("lub-dub") felt inside the thermal mask.
   */
  public playHeartbeat(intensity: number): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const clamped = Math.max(0.15, Math.min(1, intensity));
    const dest = this.masterGain ?? ctx.destination;

    const triggerBeat = (offset: number, startHz: number, peakVol: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(startHz, now + offset);
      osc.frequency.exponentialRampToValueAtTime(31, now + offset + 0.12);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(peakVol, now + offset + 0.022);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + offset);
      osc.stop(now + offset + 0.16);
    };

    triggerBeat(0, 66, 0.18 * clamped);
    triggerBeat(0.175, 55, 0.125 * clamped);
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
    this.routeOutput(ctx, gain, undefined, this.isIndoorSpace ? 0.32 : 0.08);
    noise.start(now, Math.random() * 0.3);
    noise.stop(now + 0.3);
  }

  /**
   * Speed-responsive synthesized footsteps with crisp concrete heel/sole thump + grit
   * (or soft woodland soil/turf crunch outdoors) routed into hall reverb!
   */
  public playFootstep(
    surface: 'turf' | 'woodland' | 'concrete' | 'snow',
    speedRatio = 0.75,
    isSprinting = false
  ): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const spd = Math.max(0.3, Math.min(1.45, speedRatio));
    const sprintMult = isSprinting ? 1.32 : 1.0;

    const mixBus = ctx.createGain();
    mixBus.gain.value = 1.0;
    this.routeOutput(
      ctx,
      mixBus,
      undefined,
      surface === 'concrete' || this.isIndoorSpace ? 0.42 : 0.09
    );

    // 1. Sole grit / surface scuff noise (crisp crystalline crunch on snow)
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq =
      surface === 'snow'
        ? 1950
        : surface === 'concrete'
        ? 1280
        : surface === 'woodland'
        ? 620
        : 460;
    filter.frequency.setValueAtTime(
      baseFreq * (0.88 + Math.random() * 0.24) * (0.9 + spd * 0.18),
      now
    );
    filter.Q.setValueAtTime(surface === 'snow' ? 1.45 : surface === 'concrete' ? 2.1 : 1.15, now);

    const gain = ctx.createGain();
    const vol =
      (surface === 'snow' ? 0.062 : surface === 'concrete' ? 0.068 : 0.046) * spd * sprintMult;
    const dur = surface === 'snow' ? 0.092 : surface === 'concrete' ? 0.048 : 0.068;
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(mixBus);
    noise.start(now, Math.random() * 0.6);
    noise.stop(now + dur + 0.015);

    // 2. Hard rubber cleat heel impact thud (muted & cushioned on groomed snow)
    const heel = ctx.createOscillator();
    const hGain = ctx.createGain();
    heel.type = surface === 'concrete' ? 'triangle' : 'sine';
    const heelStart =
      (surface === 'concrete' ? 195 : surface === 'snow' ? 86 : 112) *
      (0.92 + Math.random() * 0.16);
    heel.frequency.setValueAtTime(heelStart, now);
    heel.frequency.exponentialRampToValueAtTime(
      surface === 'concrete' ? 64 : surface === 'snow' ? 38 : 44,
      now + 0.042
    );

    const heelVol =
      (surface === 'concrete' ? 0.075 : surface === 'snow' ? 0.024 : 0.036) * spd * sprintMult;
    hGain.gain.setValueAtTime(heelVol, now);
    hGain.gain.exponentialRampToValueAtTime(0.001, now + 0.048);

    heel.connect(hGain);
    hGain.connect(mixBus);
    heel.start(now);
    heel.stop(now + 0.055);
  }

  /**
   * Paintball grazing bunker / metal barrel ricochet bounce ("boing-twack") with 3D spatial positioning.
   */
  public playRicochet(isNearPlayer = true, spatialPos?: SpatialPos): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const vol = spatialPos ? 0.26 : isNearPlayer ? 0.16 : 0.065;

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
    this.routeOutput(ctx, gain, spatialPos, this.isIndoorSpace ? 0.52 : 0.18);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  /**
   * Rhythmic enclosed-mask breathing (inhale/exhale filtered pink air) scaling with sprint & adrenaline.
   */
  public playBreath(intensity: number, exhale: boolean): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const clamped = Math.max(0.15, Math.min(1, intensity));
    const dur = (exhale ? 0.34 : 0.27) * (1.08 - clamped * 0.22);
    const vol = Math.min(0.125, 0.032 + clamped * 0.078);

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(exhale ? 660 : 960, now);
    filter.frequency.exponentialRampToValueAtTime(exhale ? 400 : 620, now + dur);
    filter.Q.setValueAtTime(1.85, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(vol, now + dur * 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain ?? ctx.destination);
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
    this.routeOutput(ctx, gain, undefined, this.isIndoorSpace ? 0.2 : 0.05);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playLand(impactScale = 1.0): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const imp = Math.max(0.5, Math.min(1.4, impactScale));

    const mixBus = ctx.createGain();
    mixBus.gain.value = 1.0;
    this.routeOutput(ctx, mixBus, undefined, this.isIndoorSpace ? 0.48 : 0.12);

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(128, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.11);
    gain.gain.setValueAtTime(0.14 * imp, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(mixBus);
    osc.start(now);
    osc.stop(now + 0.13);

    // Subtle boot grit crunch on touchdown
    const grit = ctx.createBufferSource();
    grit.buffer = this.noiseBuffer;
    const gFilt = ctx.createBiquadFilter();
    gFilt.type = 'bandpass';
    gFilt.frequency.setValueAtTime(this.isIndoorSpace ? 1150 : 540, now);
    gFilt.Q.value = 1.4;
    const gGain = ctx.createGain();
    gGain.gain.setValueAtTime(0.08 * imp, now);
    gGain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    grit.connect(gFilt);
    gFilt.connect(gGain);
    gGain.connect(mixBus);
    grit.start(now, Math.random() * 0.4);
    grit.stop(now + 0.09);
  }

  /**
   * Realistic paintball pod reload:
   * Flip-lid snap -> cascading gelatin balls rattling into hopper -> lid shut click
   */
  public playReload(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.masterGain ?? ctx.destination;

    const snap = ctx.createOscillator();
    const sGain = ctx.createGain();
    snap.type = 'triangle';
    snap.frequency.setValueAtTime(620, now);
    snap.frequency.exponentialRampToValueAtTime(240, now + 0.03);
    sGain.gain.setValueAtTime(0.09, now);
    sGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    snap.connect(sGain);
    sGain.connect(dest);
    snap.start(now);
    snap.stop(now + 0.04);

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
      bGain.connect(dest);
      ball.start(now + offset);
      ball.stop(now + offset + 0.03);
    });

    const shut = ctx.createOscillator();
    const shGain = ctx.createGain();
    shut.type = 'square';
    shut.frequency.setValueAtTime(760, now + 0.52);
    shut.frequency.exponentialRampToValueAtTime(310, now + 0.55);
    shGain.gain.setValueAtTime(0.06, now + 0.52);
    shGain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
    shut.connect(shGain);
    shGain.connect(dest);
    shut.start(now + 0.52);
    shut.stop(now + 0.57);
  }

  public playPowerUp(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.masterGain ?? ctx.destination;
    [523.25, 659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      gain.gain.setValueAtTime(0.11, now + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.14);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.15);
    });
  }

  public playRespawn(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.masterGain ?? ctx.destination;
    [392, 587.33].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.1, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.14);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.15);
    });
  }

  public playPurchase(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.masterGain ?? ctx.destination;
    [587.33, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.095, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.16);
      osc.connect(gain);
      gain.connect(dest);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.17);
    });
  }

  public playMatchEnd(victory: boolean): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dest = this.masterGain ?? ctx.destination;
    const notes = victory ? [392, 523.25, 659.25, 783.99] : [330, 293.66, 246.94];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = victory ? 'triangle' : 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(victory ? 0.12 : 0.075, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.25);
      osc.connect(gain);
      gain.connect(dest);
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
    gain.connect(this.masterGain ?? ctx.destination);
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
    const dest = this.masterGain ?? ctx.destination;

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
      gain.connect(dest);
      osc.start(start);
      osc.stop(start + 0.12);
    }
  }

  /**
   * Realistic tactile gloved-hand wiping paint & mist off a polycarbonate paintball visor.
   */
  public playVisorWipe(): void {
    const ctx = this.ensureReady();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const dest = this.masterGain ?? ctx.destination;

    // 1. Filtered fabric/neoprene glove friction sweep across the glass
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(950, now);
    filter.frequency.exponentialRampToValueAtTime(2100, now + 0.24);
    filter.frequency.exponentialRampToValueAtTime(1150, now + 0.56);
    filter.Q.setValueAtTime(1.8, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.0001, now);
    nGain.gain.linearRampToValueAtTime(0.14, now + 0.09);
    nGain.gain.linearRampToValueAtTime(0.11, now + 0.36);
    nGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.58);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(dest);
    noise.start(now);
    noise.stop(now + 0.6);

    // 2. Subtle wet polycarbonate rubber squeak peak mid-wipe
    const squeak = ctx.createOscillator();
    const sGain = ctx.createGain();
    squeak.type = 'triangle';
    squeak.frequency.setValueAtTime(1320, now + 0.12);
    squeak.frequency.exponentialRampToValueAtTime(1960, now + 0.28);
    squeak.frequency.exponentialRampToValueAtTime(1480, now + 0.42);

    sGain.gain.setValueAtTime(0.0001, now + 0.12);
    sGain.gain.linearRampToValueAtTime(0.022, now + 0.22);
    sGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.44);

    squeak.connect(sGain);
    sGain.connect(dest);
    squeak.start(now + 0.12);
    squeak.stop(now + 0.46);
  }

  /**
   * Light procedural tactical-action background music loop (120 BPM, D minor, 8-bar phrasing).
   * Mixed softly underneath gunshots, footsteps, and ambience so spatial cues stay crisp.
   */
  public startActionMusic(): void {
    this.musicActive = true;
    this.musicDucked = false;
    if (this.muted) return;
    this.unlock();
    this.startActionMusicNodes();
    this.updateMusicBusGain();
  }

  public setActionMusicDucked(ducked: boolean): void {
    this.musicDucked = ducked;
    this.updateMusicBusGain();
  }

  public stopActionMusic(): void {
    this.musicActive = false;
    this.musicDucked = false;
    this.teardownActionMusicNodes(false);
  }

  private getTargetMusicGain(): number {
    return this.musicDucked ? 0.042 : 0.145;
  }

  private updateMusicBusGain(): void {
    if (!this.ctx || !this.musicBus || !this.musicActive || this.muted) return;
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(this.getTargetMusicGain(), now, 0.14);
  }

  private startActionMusicNodes(): void {
    const ctx = this.ensureReady();
    if (!ctx) return;
    if (this.musicTimerId !== null && this.musicBus) {
      this.updateMusicBusGain();
      return;
    }

    const bus = ctx.createGain();
    bus.gain.setValueAtTime(0.0001, ctx.currentTime);
    bus.gain.setTargetAtTime(this.getTargetMusicGain(), ctx.currentTime, 0.35);
    bus.connect(this.masterGain ?? ctx.destination);

    let revSend: GainNode | null = null;
    if (this.convolver) {
      revSend = ctx.createGain();
      revSend.gain.value = 0.18;
      bus.connect(revSend);
      revSend.connect(this.convolver);
    }

    this.musicBus = bus;
    this.musicReverbSend = revSend;
    this.musicStep = 0;
    this.musicNextNoteTime = ctx.currentTime + 0.08;

    const STEP_SEC = 0.125; // 120 BPM 16th-note pulse
    const LOOKAHEAD_SEC = 0.18;

    const tick = () => {
      if (!this.musicActive || this.muted || !this.ctx || this.ctx.state !== 'running' || !this.musicBus) {
        return;
      }
      const now = this.ctx.currentTime;
      // Prevent catch-up burst after background tab throttling
      if (this.musicNextNoteTime < now - 0.3) {
        this.musicNextNoteTime = now + 0.05;
      }
      while (this.musicNextNoteTime < now + LOOKAHEAD_SEC) {
        this.scheduleActionMusicStep(this.ctx, this.musicBus, this.musicStep, this.musicNextNoteTime);
        this.musicNextNoteTime += STEP_SEC;
        this.musicStep = (this.musicStep + 1) % 128; // 8 bars * 16 steps
      }
    };

    tick();
    this.musicTimerId = window.setInterval(tick, 55);
  }

  private teardownActionMusicNodes(immediate: boolean): void {
    if (this.musicTimerId !== null) {
      window.clearInterval(this.musicTimerId);
      this.musicTimerId = null;
    }

    const oldBus = this.musicBus;
    const oldSend = this.musicReverbSend;
    this.musicBus = null;
    this.musicReverbSend = null;

    if (!oldBus) return;
    if (immediate || !this.ctx) {
      try {
        oldBus.disconnect();
        oldSend?.disconnect();
      } catch {
        // Already disconnected
      }
      return;
    }

    const now = this.ctx.currentTime;
    try {
      oldBus.gain.cancelScheduledValues(now);
      oldBus.gain.setTargetAtTime(0.0001, now, 0.08);
    } catch {
      // Ignore param errors
    }
    window.setTimeout(() => {
      try {
        oldBus.disconnect();
        oldSend?.disconnect();
      } catch {
        // Already disconnected
      }
    }, 380);
  }

  private scheduleActionMusicStep(
    ctx: AudioContext,
    bus: GainNode,
    step: number,
    time: number
  ): void {
    const bar = Math.floor(step / 16); // 0..7
    const beatStep = step % 16; // 0..15

    // 8-bar D minor tactical progression:
    // A: Dm -> Bb -> F -> C   |  B: Dm -> Bb -> Gm -> A(sus)
    const bassRoots = [73.42, 58.27, 87.31, 65.41, 73.42, 58.27, 98.0, 55.0];
    const padChords: [number, number, number][] = [
      [293.66, 349.23, 440.0], // Dm
      [233.08, 293.66, 349.23], // Bb
      [261.63, 349.23, 440.0], // F
      [261.63, 329.63, 392.0], // C
      [293.66, 349.23, 440.0], // Dm
      [233.08, 293.66, 349.23], // Bb
      [293.66, 392.0, 466.16], // Gm
      [220.0, 329.63, 440.0], // A5
    ];

    // 1. Warm atmospheric chord pad on bar downbeat (smooth 2-second swell)
    if (beatStep === 0) {
      const chord = padChords[bar];
      const padFilter = ctx.createBiquadFilter();
      padFilter.type = 'lowpass';
      padFilter.frequency.setValueAtTime(880, time);
      padFilter.Q.value = 0.7;

      const padGain = ctx.createGain();
      padGain.gain.setValueAtTime(0.0001, time);
      padGain.gain.linearRampToValueAtTime(0.044, time + 0.42);
      padGain.gain.setValueAtTime(0.04, time + 1.45);
      padGain.gain.exponentialRampToValueAtTime(0.0001, time + 2.02);

      padFilter.connect(padGain);
      padGain.connect(bus);

      chord.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        osc.type = idx === 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq * (idx === 2 ? 1.0015 : 1), time);
        osc.connect(padFilter);
        osc.start(time);
        osc.stop(time + 2.06);
      });
    }

    // 2. Driving filtered 8th-note tactical pulse bass
    if (beatStep % 2 === 0) {
      const root = bassRoots[bar];
      const octaveLift = beatStep === 6 || beatStep === 14 ? 2 : 1;
      const accent = beatStep === 0 || beatStep === 6 || beatStep === 12 ? 1.0 : 0.68;

      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(root * octaveLift, time);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(340 * accent + 90, time);
      filter.frequency.exponentialRampToValueAtTime(135, time + 0.13);
      filter.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, time);
      gain.gain.linearRampToValueAtTime(0.145 * accent, time + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.145);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(bus);
      osc.start(time);
      osc.stop(time + 0.155);
    }

    // 3. Soft muted tactical kick (beat 1 & 3 + light syncopated push on odd bars)
    const isKick =
      beatStep === 0 ||
      beatStep === 8 ||
      (bar % 2 === 1 && beatStep === 14) ||
      (bar === 7 && beatStep === 12);
    if (isKick) {
      const soft = beatStep === 14 ? 0.62 : 1.0;
      const kick = ctx.createOscillator();
      const kGain = ctx.createGain();
      kick.type = 'sine';
      kick.frequency.setValueAtTime(106, time);
      kick.frequency.exponentialRampToValueAtTime(43, time + 0.095);

      kGain.gain.setValueAtTime(0.25 * soft, time);
      kGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.12);

      kick.connect(kGain);
      kGain.connect(bus);
      kick.start(time);
      kick.stop(time + 0.13);
    }

    // 4. Light muted snare/rim backbeat on beats 2 & 4
    if (beatStep === 4 || beatStep === 12) {
      const rim = ctx.createOscillator();
      const rGain = ctx.createGain();
      rim.type = 'triangle';
      rim.frequency.setValueAtTime(225, time);
      rim.frequency.exponentialRampToValueAtTime(128, time + 0.045);
      rGain.gain.setValueAtTime(0.075, time);
      rGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.055);
      rim.connect(rGain);
      rGain.connect(bus);
      rim.start(time);
      rim.stop(time + 0.06);

      if (this.noiseBuffer) {
        const snap = ctx.createBufferSource();
        snap.buffer = this.noiseBuffer;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1750, time);
        bp.Q.value = 1.6;
        const sGain = ctx.createGain();
        sGain.gain.setValueAtTime(0.068, time);
        sGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.065);
        snap.connect(bp);
        bp.connect(sGain);
        sGain.connect(bus);
        snap.start(time, (step * 0.07) % 0.9);
        snap.stop(time + 0.075);
      }
    }

    // 5. Crisp delicate hi-hat / tactical shaker groove
    if (this.noiseBuffer && (beatStep % 2 === 0 || beatStep === 7 || beatStep === 15)) {
      const isOffbeat = beatStep % 4 === 2;
      const isGhost = beatStep === 7 || beatStep === 15;
      const hatVol = isOffbeat ? 0.052 : isGhost ? 0.026 : 0.032;
      const hatDur = isOffbeat ? 0.046 : 0.028;

      const hat = ctx.createBufferSource();
      hat.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(7200, time);

      const hGain = ctx.createGain();
      hGain.gain.setValueAtTime(hatVol, time);
      hGain.gain.exponentialRampToValueAtTime(0.0001, time + hatDur);

      hat.connect(hp);
      hp.connect(hGain);
      hGain.connect(bus);
      hat.start(time, (step * 0.11) % 0.85);
      hat.stop(time + hatDur + 0.01);
    }

    // 6. Plucked stealth-action melodic arpeggio motif (subtle A/B variation across 8 bars)
    const motifA: (number | null)[] = [
      587.33, null, null, 659.25, null, null, 698.46, null,
      587.33, null, 523.25, null, 440.0, null, 523.25, null,
    ];
    const motifB: (number | null)[] = [
      587.33, null, null, 698.46, null, null, 783.99, null,
      698.46, null, 659.25, null, 587.33, null, 523.25, null,
    ];
    const motifC: (number | null)[] = [
      523.25, null, null, 587.33, null, null, 659.25, null,
      698.46, null, 659.25, null, 587.33, null, 440.0, null,
    ];
    const motifTurnaround: (number | null)[] = [
      659.25, null, null, 587.33, null, null, 523.25, null,
      493.88, null, 523.25, null, 587.33, null, 659.25, null,
    ];

    const selectedMotif =
      bar === 7
        ? motifTurnaround
        : bar >= 4 && bar % 2 === 1
          ? motifB
          : bar % 2 === 1
            ? motifC
            : motifA;
    const noteFreq = selectedMotif[beatStep];
    if (noteFreq) {
      const pluck = ctx.createOscillator();
      pluck.type = 'triangle';
      pluck.frequency.setValueAtTime(noteFreq, time);

      const pFilter = ctx.createBiquadFilter();
      pFilter.type = 'lowpass';
      pFilter.frequency.setValueAtTime(1950, time);
      pFilter.frequency.exponentialRampToValueAtTime(620, time + 0.16);

      const pGain = ctx.createGain();
      const accent = beatStep === 0 || beatStep === 6 ? 1.0 : 0.78;
      pGain.gain.setValueAtTime(0.0001, time);
      pGain.gain.linearRampToValueAtTime(0.068 * accent, time + 0.008);
      pGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.185);

      pluck.connect(pFilter);
      pFilter.connect(pGain);
      pGain.connect(bus);
      pluck.start(time);
      pluck.stop(time + 0.195);
    }
  }

  // ---- Lake Van Boat Voyage Ambience (Outboard Diesel Hum + Water Wake Spray) ----
  public startBoatAmbience(): void {
    this.boatActive = true;
    if (this.muted) return;
    this.unlock();
    if (this.ctx && this.ctx.state === 'running' && !this.boatOsc) {
      this.startBoatNodes();
    }
  }

  public updateBoatThrottle(throttle: number): void {
    if (!this.ctx || !this.boatOsc || !this.boatOsc2 || !this.boatGain || !this.boatWaterGain || !this.boatWaterFilter) {
      return;
    }
    const t = Math.max(0, Math.min(1, throttle));
    const now = this.ctx.currentTime;
    this.boatOsc.frequency.setTargetAtTime(42 + t * 34, now, 0.12);
    this.boatOsc2.frequency.setTargetAtTime(84 + t * 68, now, 0.12);
    this.boatGain.gain.setTargetAtTime(0.025 + t * 0.055, now, 0.14);
    this.boatWaterFilter.frequency.setTargetAtTime(340 + t * 880, now, 0.15);
    this.boatWaterGain.gain.setTargetAtTime(0.032 + t * 0.068, now, 0.14);
  }

  public stopBoatAmbience(): void {
    this.boatActive = false;
    this.teardownBoatNodes();
  }

  private startBoatNodes(): void {
    if (!this.ctx || !this.masterGain || this.boatOsc) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.setValueAtTime(210, now);

    const engGain = ctx.createGain();
    engGain.gain.setValueAtTime(0.0001, now);
    engGain.gain.linearRampToValueAtTime(0.03, now + 0.4);

    const osc1 = ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(44, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(88, now);

    osc1.connect(engFilter);
    osc2.connect(engFilter);
    engFilter.connect(engGain);
    engGain.connect(this.masterGain);
    osc1.start(now);
    osc2.start(now);

    this.boatOsc = osc1;
    this.boatOsc2 = osc2;
    this.boatGain = engGain;

    if (this.noiseBuffer) {
      const wSrc = ctx.createBufferSource();
      wSrc.buffer = this.noiseBuffer;
      wSrc.loop = true;

      const wFilter = ctx.createBiquadFilter();
      wFilter.type = 'bandpass';
      wFilter.frequency.setValueAtTime(420, now);
      wFilter.Q.setValueAtTime(0.7, now);

      const wGain = ctx.createGain();
      wGain.gain.setValueAtTime(0.0001, now);
      wGain.gain.linearRampToValueAtTime(0.036, now + 0.5);

      wSrc.connect(wFilter);
      wFilter.connect(wGain);
      wGain.connect(this.masterGain);
      wSrc.start(now);

      this.boatWaterSrc = wSrc;
      this.boatWaterFilter = wFilter;
      this.boatWaterGain = wGain;
    }
  }

  private teardownBoatNodes(): void {
    if (this.boatOsc) {
      try { this.boatOsc.stop(); } catch { /* ignore */ }
      this.boatOsc.disconnect();
      this.boatOsc = null;
    }
    if (this.boatOsc2) {
      try { this.boatOsc2.stop(); } catch { /* ignore */ }
      this.boatOsc2.disconnect();
      this.boatOsc2 = null;
    }
    if (this.boatGain) {
      this.boatGain.disconnect();
      this.boatGain = null;
    }
    if (this.boatWaterSrc) {
      try { this.boatWaterSrc.stop(); } catch { /* ignore */ }
      this.boatWaterSrc.disconnect();
      this.boatWaterSrc = null;
    }
    if (this.boatWaterFilter) {
      this.boatWaterFilter.disconnect();
      this.boatWaterFilter = null;
    }
    if (this.boatWaterGain) {
      this.boatWaterGain.disconnect();
      this.boatWaterGain = null;
    }
  }
}

export const paintballAudio = new PaintballAudio();
