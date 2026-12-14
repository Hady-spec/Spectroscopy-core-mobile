import test from "node:test";
import assert from "node:assert/strict";
import {
  computePowerSpectrumDbm,
  createBlackmanHarrisWindow,
  detectSpectralPeaks,
  estimateNoiseFloorDbm,
  extractPassbandMetrics,
  fftComplex,
  formatSMeter,
} from "./fft";
import { findTunedEmitter, synthesizeIqFrame } from "./rfSimulator";

test("fftComplex accurately locates a complex tone at exact bin", () => {
  const n = 256;
  const targetBin = 24;
  const re = new Float32Array(n);
  const im = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const phase = (2 * Math.PI * targetBin * i) / n;
    re[i] = Math.cos(phase);
    im[i] = Math.sin(phase);
  }

  fftComplex(re, im);

  let maxMag = 0;
  let maxIdx = -1;
  for (let i = 0; i < n; i++) {
    const mag = Math.hypot(re[i], im[i]);
    if (mag > maxMag) {
      maxMag = mag;
      maxIdx = i;
    }
  }

  assert.equal(maxIdx, targetBin);
  assert.ok(maxMag > 250);
});

test("synthesizeIqFrame + computePowerSpectrumDbm resolves FM broadcast carrier at center", () => {
  const fftSize = 1024;
  const window = createBlackmanHarrisWindow(fftSize);
  const { iqRe, iqIm } = synthesizeIqFrame({
    centerFreqMHz: 98.5,
    spanKHz: 2400,
    fftSize,
    timeSec: 1.0,
    seed: 12345,
  });

  const spectrum = computePowerSpectrumDbm(iqRe, iqIm, window, 20);
  const noiseFloor = estimateNoiseFloorDbm(spectrum);
  const peaks = detectSpectralPeaks(spectrum, 98.5, 2400, noiseFloor, 10, 8);

  assert.ok(peaks.length >= 2, "Should detect multiple FM broadcast peaks");
  const mainPeak = peaks[0];
  assert.ok(
    Math.abs(mainPeak.freqMHz - 98.5) < 0.06,
    `Expected primary peak near 98.5 MHz, got ${mainPeak.freqMHz}`,
  );
  assert.ok(mainPeak.snrDb > 20, `Expected strong SNR > 20 dB, got ${mainPeak.snrDb}`);
});

test("extractPassbandMetrics returns finite OBW, crest factor, and spectral flatness", () => {
  const fftSize = 1024;
  const window = createBlackmanHarrisWindow(fftSize);
  const { iqRe, iqIm } = synthesizeIqFrame({
    centerFreqMHz: 121.5,
    spanKHz: 1200,
    fftSize,
    timeSec: 0.5,
    seed: 42,
  });

  const spectrum = computePowerSpectrumDbm(iqRe, iqIm, window, 20);
  const noiseFloor = estimateNoiseFloorDbm(spectrum);
  const metrics = extractPassbandMetrics({
    spectrumDbm: spectrum,
    iqRe,
    iqIm,
    centerFreqMHz: 121.5,
    vfoFreqMHz: 121.5,
    spanKHz: 1200,
    demodMode: "AM",
    bandwidthKHz: 8.5,
    noiseFloorDbm: noiseFloor,
  });

  assert.ok(metrics.snrDb > 10);
  assert.ok(metrics.occupiedBandwidth3dBKHz > 0);
  assert.ok(metrics.occupiedBandwidth20dBKHz >= metrics.occupiedBandwidth3dBKHz);
  assert.ok(metrics.spectralFlatness >= 0 && metrics.spectralFlatness <= 1);
  assert.ok(metrics.passbandBinsDbm.length > 0);
});

test("formatSMeter and findTunedEmitter calibrate expected outputs", () => {
  assert.equal(formatSMeter(-73), "S9");
  assert.equal(formatSMeter(-53), "S9+20 dB");
  assert.equal(formatSMeter(-91), "S6");

  const emitter = findTunedEmitter(915.0, 125);
  assert.ok(emitter !== null);
  assert.equal(emitter?.id, "lora-9150");
});
