import type { DemodMode } from "./types";

/**
 * Real-time Web Audio API RF demodulated audio monitor.
 * Synthesizes calibrated RF noise floor + carrier/modulation audio gated by squelch.
 */
export class SdrAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseGain: GainNode | null = null;
  private carrierOsc: OscillatorNode | null = null;
  private carrierGain: GainNode | null = null;
  private filterNode: BiquadFilterNode | null = null;
  private isRunning = false;

  start(): void {
    if (this.isRunning) return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.25;
    masterGain.connect(ctx.destination);

    const filterNode = ctx.createBiquadFilter();
    filterNode.type = "bandpass";
    filterNode.frequency.value = 1200;
    filterNode.Q.value = 1.2;
    filterNode.connect(masterGain);

    // Thermal noise buffer
    const bufferSize = ctx.sampleRate * 2;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noiseSource = ctx.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;

    const noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.22;
    noiseSource.connect(noiseGain);
    noiseGain.connect(filterNode);
    noiseSource.start();

    // Demodulated signal tone / beat oscillator
    const carrierOsc = ctx.createOscillator();
    carrierOsc.type = "sine";
    carrierOsc.frequency.value = 750;
    const carrierGain = ctx.createGain();
    carrierGain.gain.value = 0;
    carrierOsc.connect(carrierGain);
    carrierGain.connect(filterNode);
    carrierOsc.start();

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.noiseGain = noiseGain;
    this.carrierOsc = carrierOsc;
    this.carrierGain = carrierGain;
    this.filterNode = filterNode;
    this.isRunning = true;
  }

  update(params: {
    volume: number;
    mode: DemodMode;
    bandwidthKHz: number;
    peakPowerDbm: number;
    squelchDbm: number;
    snrDb: number;
    freqOffsetHz: number;
  }): void {
    if (!this.isRunning || !this.ctx || !this.masterGain || !this.noiseGain || !this.carrierGain || !this.carrierOsc || !this.filterNode) {
      return;
    }

    const now = this.ctx.currentTime;
    const squelched = params.peakPowerDbm < params.squelchDbm;
    const vol = Math.max(0, Math.min(1, params.volume));

    this.masterGain.gain.setTargetAtTime(squelched ? 0.0001 : vol * 0.35, now, 0.04);

    // Adjust audio bandpass based on demodulator mode & IF bandwidth
    const cutoff =
      params.mode === "CW"
        ? 750
        : params.mode === "WFM"
          ? 2800
          : Math.min(3400, Math.max(600, params.bandwidthKHz * 200));
    this.filterNode.frequency.setTargetAtTime(cutoff, now, 0.05);
    this.filterNode.Q.setTargetAtTime(params.mode === "CW" ? 6.0 : 0.9, now, 0.05);

    // SNR-based quieting (FM quieting effect when signal captures discriminator)
    const snrFactor = Math.min(1, Math.max(0, params.snrDb / 28));
    const noiseLevel = params.mode === "WFM" || params.mode === "NFM" ? 0.28 * (1 - snrFactor * 0.85) : 0.18 * (1 - snrFactor * 0.45);
    this.noiseGain.gain.setTargetAtTime(Math.max(0.015, noiseLevel), now, 0.05);

    // Carrier beat note for CW/USB/LSB or subtle pilot for AM/FM
    if (params.mode === "CW" || params.mode === "USB" || params.mode === "LSB") {
      const pitch = Math.min(2400, Math.max(220, 750 + params.freqOffsetHz * 0.05));
      this.carrierOsc.frequency.setTargetAtTime(pitch, now, 0.03);
      this.carrierGain.gain.setTargetAtTime(snrFactor * 0.22, now, 0.04);
    } else {
      this.carrierGain.gain.setTargetAtTime(snrFactor * 0.03, now, 0.05);
    }
  }

  stop(): void {
    if (!this.isRunning) return;
    try {
      this.carrierOsc?.stop();
      this.ctx?.close();
    } catch {
      // Ignore audio teardown errors
    }
    this.ctx = null;
    this.masterGain = null;
    this.noiseGain = null;
    this.carrierOsc = null;
    this.carrierGain = null;
    this.filterNode = null;
    this.isRunning = false;
  }
}
