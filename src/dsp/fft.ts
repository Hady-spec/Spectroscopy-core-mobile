import type { DemodMode, DetectedPeak, PassbandMetrics } from "./types";

/**
 * In-place Radix-2 Cooley-Tukey Complex FFT.
 * `re` and `im` must have identical power-of-2 length.
 */
export function fftComplex(re: Float32Array, im: Float32Array): void {
  const n = re.length;
  if (n <= 1 || (n & (n - 1)) !== 0) {
    throw new Error(`FFT size must be a power of 2 greater than 1, got ${n}`);
  }

  // Bit-reversal permutation
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    while (j & bit) {
      j ^= bit;
      bit >>= 1;
    }
    j ^= bit;
    if (i < j) {
      const tmpRe = re[i];
      re[i] = re[j];
      re[j] = tmpRe;
      const tmpIm = im[i];
      im[i] = im[j];
      im[j] = tmpIm;
    }
  }

  // Butterfly stages
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1;
    const angleStep = (-2 * Math.PI) / len;
    const wStepRe = Math.cos(angleStep);
    const wStepIm = Math.sin(angleStep);

    for (let i = 0; i < n; i += len) {
      let wRe = 1;
      let wIm = 0;
      for (let j = 0; j < half; j++) {
        const evenIdx = i + j;
        const oddIdx = evenIdx + half;
        const oRe = re[oddIdx] * wRe - im[oddIdx] * wIm;
        const oIm = re[oddIdx] * wIm + im[oddIdx] * wRe;

        re[oddIdx] = re[evenIdx] - oRe;
        im[oddIdx] = im[evenIdx] - oIm;
        re[evenIdx] += oRe;
        im[evenIdx] += oIm;

        const nextWRe = wRe * wStepRe - wIm * wStepIm;
        wIm = wRe * wStepIm + wIm * wStepRe;
        wRe = nextWRe;
      }
    }
  }
}

export function createBlackmanHarrisWindow(size: number): Float32Array {
  const win = new Float32Array(size);
  const a0 = 0.35875;
  const a1 = 0.48829;
  const a2 = 0.14128;
  const a3 = 0.01168;
  const denom = size - 1 || 1;
  for (let i = 0; i < size; i++) {
    const r = (2 * Math.PI * i) / denom;
    win[i] =
      a0 - a1 * Math.cos(r) + a2 * Math.cos(2 * r) - a3 * Math.cos(3 * r);
  }
  return win;
}

/**
 * Computes an FFT-shifted power spectrum in dBm from complex I/Q samples.
 */
export function computePowerSpectrumDbm(
  iqRe: Float32Array,
  iqIm: Float32Array,
  window: Float32Array,
  rfGainDb = 20,
): Float32Array {
  const n = iqRe.length;
  const re = new Float32Array(n);
  const im = new Float32Array(n);

  let coherentGain = 0;
  for (let i = 0; i < n; i++) {
    const w = window[i];
    coherentGain += w;
    re[i] = iqRe[i] * w;
    im[i] = iqIm[i] * w;
  }

  fftComplex(re, im);

  const out = new Float32Array(n);
  const norm = coherentGain > 0 ? coherentGain : n;
  const half = n >> 1;
  // Calibrated dBm offset so -108 dBm corresponds to typical SDR thermal floor at 20 dB gain
  const gainOffset = (rfGainDb - 20) * 0.65;

  for (let i = 0; i < n; i++) {
    const shifted = (i + half) % n;
    const mag = Math.hypot(re[shifted], im[shifted]) / norm;
    const db = 20 * Math.log10(mag + 1e-9) + gainOffset;
    out[i] = Math.max(-135, Math.min(0, db));
  }
  return out;
}

/**
 * Estimates noise floor robustly using the 30th percentile of spectrum bins.
 */
export function estimateNoiseFloorDbm(spectrumDbm: Float32Array): number {
  const sorted = Float32Array.from(spectrumDbm).sort();
  const idx = Math.floor(sorted.length * 0.3);
  return sorted[Math.min(sorted.length - 1, Math.max(0, idx))];
}

/**
 * Converts dBm power into standard amateur/RF S-meter notation (S1..S9+40dB).
 */
export function formatSMeter(powerDbm: number): string {
  // S9 = -73 dBm standard VHF/HF calibration, 6 dB per S-unit
  if (powerDbm >= -73) {
    const over = Math.round(powerDbm - -73);
    return over > 0 ? `S9+${over} dB` : "S9";
  }
  const sUnit = Math.max(1, Math.min(9, Math.round(9 - (-73 - powerDbm) / 6)));
  return `S${sUnit}`;
}

/**
 * Detects spectral peaks above noiseFloor + thresholdDb using local maxima and OBW width.
 */
export function detectSpectralPeaks(
  spectrumDbm: Float32Array,
  centerFreqMHz: number,
  spanKHz: number,
  noiseFloorDbm: number,
  thresholdDb = 9,
  maxPeaks = 16,
): DetectedPeak[] {
  const n = spectrumDbm.length;
  const binWidthKHz = spanKHz / n;
  const minHeight = noiseFloorDbm + thresholdDb;
  const candidates: DetectedPeak[] = [];

  for (let i = 2; i < n - 2; i++) {
    const val = spectrumDbm[i];
    if (
      val > minHeight &&
      val >= spectrumDbm[i - 1] &&
      val >= spectrumDbm[i + 1] &&
      val > spectrumDbm[i - 2] &&
      val > spectrumDbm[i + 2]
    ) {
      // Estimate -6 dB bandwidth around peak
      const halfDrop = Math.max(noiseFloorDbm + 3, val - 6);
      let left = i;
      while (left > 0 && spectrumDbm[left - 1] > halfDrop && i - left < 80) {
        left--;
      }
      let right = i;
      while (right < n - 1 && spectrumDbm[right + 1] > halfDrop && right - i < 80) {
        right++;
      }
      const freqOffsetKHz = ((i + 0.5) / n - 0.5) * spanKHz;
      candidates.push({
        freqMHz: centerFreqMHz + freqOffsetKHz / 1000,
        powerDbm: val,
        snrDb: val - noiseFloorDbm,
        estBandwidthKHz: Math.max(binWidthKHz, (right - left + 1) * binWidthKHz),
        binIndex: i,
      });
    }
  }

  // Merge peaks closer than carrier span so wideband signals yield a single clean marker
  candidates.sort((a, b) => b.powerDbm - a.powerDbm);
  const merged: DetectedPeak[] = [];
  const minSepKHz = Math.max(45, spanKHz * 0.045);
  for (const cand of candidates) {
    const tooClose = merged.some(
      (m) =>
        Math.abs(m.freqMHz - cand.freqMHz) * 1000 <
        Math.max(minSepKHz, m.estBandwidthKHz * 0.95, cand.estBandwidthKHz * 0.95),
    );
    if (!tooClose) {
      merged.push(cand);
      if (merged.length >= maxPeaks) break;
    }
  }
  return merged;
}

/**
 * Computes passband-specific DSP metrics (OBW, SNR, crest factor, spectral flatness,
 * instantaneous frequency deviation, amplitude envelope variance) for AI signal analysis.
 */
export function extractPassbandMetrics(params: {
  spectrumDbm: Float32Array;
  iqRe: Float32Array;
  iqIm: Float32Array;
  centerFreqMHz: number;
  vfoFreqMHz: number;
  spanKHz: number;
  demodMode: DemodMode;
  bandwidthKHz: number;
  noiseFloorDbm: number;
}): PassbandMetrics {
  const {
    spectrumDbm,
    iqRe,
    iqIm,
    centerFreqMHz,
    vfoFreqMHz,
    spanKHz,
    demodMode,
    bandwidthKHz,
    noiseFloorDbm,
  } = params;

  const n = spectrumDbm.length;
  const binWidthKHz = spanKHz / n;
  const vfoOffsetKHz = (vfoFreqMHz - centerFreqMHz) * 1000;
  const vfoBin = Math.round(((vfoOffsetKHz / spanKHz) + 0.5) * n);

  const halfBins = Math.max(2, Math.round((bandwidthKHz / 2) / binWidthKHz));
  const lo = Math.max(0, vfoBin - halfBins);
  const hi = Math.min(n - 1, vfoBin + halfBins);

  let peakPowerDbm = -135;
  let peakBin = Math.min(n - 1, Math.max(0, vfoBin));
  const sliceBins: number[] = [];

  for (let i = lo; i <= hi; i++) {
    const v = spectrumDbm[i];
    sliceBins.push(v);
    if (v > peakPowerDbm) {
      peakPowerDbm = v;
      peakBin = i;
    }
  }

  // Downsample passband bins to <= 48 points for compact API transmission
  const targetLen = Math.min(48, Math.max(1, sliceBins.length));
  const passbandBinsDbm: number[] = [];
  for (let k = 0; k < targetLen; k++) {
    const idx = Math.floor((k / targetLen) * sliceBins.length);
    passbandBinsDbm.push(Number(sliceBins[idx].toFixed(1)));
  }

  // -3 dB and -20 dB occupied bandwidth around peak
  const thresh3 = Math.max(noiseFloorDbm + 2, peakPowerDbm - 3);
  const thresh20 = Math.max(noiseFloorDbm + 2, peakPowerDbm - 20);

  let l3 = peakBin;
  while (l3 > lo && spectrumDbm[l3 - 1] >= thresh3) l3--;
  let r3 = peakBin;
  while (r3 < hi && spectrumDbm[r3 + 1] >= thresh3) r3++;

  let l20 = peakBin;
  while (l20 > lo && spectrumDbm[l20 - 1] >= thresh20) l20--;
  let r20 = peakBin;
  while (r20 < hi && spectrumDbm[r20 + 1] >= thresh20) r20++;

  const obw3 = Math.max(binWidthKHz, (r3 - l3 + 1) * binWidthKHz);
  const obw20 = Math.max(obw3, (r20 - l20 + 1) * binWidthKHz);

  // Spectral flatness (Wiener entropy) in passband
  let logSum = 0;
  let linSum = 0;
  for (const db of sliceBins) {
    const p = Math.pow(10, db / 10);
    logSum += Math.log(p + 1e-18);
    linSum += p;
  }
  const geoMean = Math.exp(logSum / (sliceBins.length || 1));
  const arithMean = linSum / (sliceBins.length || 1);
  const spectralFlatness = Math.min(1, Math.max(0, geoMean / (arithMean + 1e-18)));

  // Downconvert VFO offset from I/Q samples to compute time-domain envelope & instantaneous freq metrics
  const sampleCount = Math.min(512, iqRe.length);
  const omegaOffset = (2 * Math.PI * vfoOffsetKHz) / spanKHz;
  const amps = new Float32Array(sampleCount);
  const instFreqs: number[] = [];

  let prevI = 0;
  let prevQ = 0;
  let peakAmp = 0;
  let rmsSum = 0;
  let activeCount = 0;

  for (let i = 0; i < sampleCount; i++) {
    const c = Math.cos(-omegaOffset * i);
    const s = Math.sin(-omegaOffset * i);
    const rotI = iqRe[i] * c - iqIm[i] * s;
    const rotQ = iqRe[i] * s + iqIm[i] * c;

    const amp = Math.hypot(rotI, rotQ);
    amps[i] = amp;
    if (amp > peakAmp) peakAmp = amp;
    rmsSum += amp * amp;
    if (amp > 0.04) activeCount++;

    if (i > 0) {
      const dot = rotI * prevI + rotQ * prevQ;
      const cross = rotQ * prevI - rotI * prevQ;
      const dPhase = Math.atan2(cross, dot);
      instFreqs.push((dPhase / (2 * Math.PI)) * spanKHz * 1000);
    }
    prevI = rotI;
    prevQ = rotQ;
  }

  const rmsAmp = Math.sqrt(rmsSum / sampleCount) || 1e-6;
  const crestFactorDb = Math.max(0, 20 * Math.log10((peakAmp || 1e-6) / rmsAmp));

  let ampMean = 0;
  for (let i = 0; i < sampleCount; i++) ampMean += amps[i];
  ampMean /= sampleCount;
  let ampVarSum = 0;
  for (let i = 0; i < sampleCount; i++) {
    const d = (amps[i] - ampMean) / (ampMean || 1);
    ampVarSum += d * d;
  }
  const ampVariance = ampVarSum / sampleCount;

  let freqMean = 0;
  for (const f of instFreqs) freqMean += f;
  freqMean /= instFreqs.length || 1;
  let freqVarSum = 0;
  for (const f of instFreqs) {
    const d = f - freqMean;
    freqVarSum += d * d;
  }
  const freqVarianceHz = Math.sqrt(freqVarSum / (instFreqs.length || 1));

  const snrDb = Math.max(0, peakPowerDbm - noiseFloorDbm);

  return {
    centerFreqMHz: vfoFreqMHz,
    sampleRateKHz: spanKHz,
    demodMode,
    bandwidthKHz,
    peakPowerDbm,
    noiseFloorDbm,
    snrDb,
    sMeterText: formatSMeter(peakPowerDbm),
    occupiedBandwidth3dBKHz: obw3,
    occupiedBandwidth20dBKHz: obw20,
    crestFactorDb,
    spectralFlatness,
    freqVarianceHz,
    ampVariance,
    burstDutyCycle: activeCount / sampleCount,
    passbandBinsDbm,
  };
}
