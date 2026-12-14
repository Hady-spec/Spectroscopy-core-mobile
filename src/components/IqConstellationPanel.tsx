import { useEffect, useRef } from "react";
import type { PassbandMetrics, RfEmitter } from "../dsp/types";

interface IqConstellationPanelProps {
  iqRe: Float32Array;
  iqIm: Float32Array;
  centerFreqMHz: number;
  vfoFreqMHz: number;
  spanKHz: number;
  metrics: PassbandMetrics;
  tunedEmitter: RfEmitter | null;
  decodedFeed: string[];
  expanded?: boolean;
}

export function IqConstellationPanel({
  iqRe,
  iqIm,
  centerFreqMHz,
  vfoFreqMHz,
  spanKHz,
  metrics,
  tunedEmitter,
  decodedFeed,
  expanded = false,
}: IqConstellationPanelProps) {
  const constCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const scopeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Downconvert to VFO and draw I/Q Constellation & IF Envelope Scope
  useEffect(() => {
    const cCanvas = constCanvasRef.current;
    const sCanvas = scopeCanvasRef.current;
    if (!cCanvas || !sCanvas) return;

    const cSize = expanded ? 280 : 180;
    const sWidth = expanded ? 480 : 320;
    const sHeight = expanded ? 280 : 180;
    const dpr = window.devicePixelRatio || 1;

    if (cCanvas.width !== cSize * dpr || cCanvas.height !== cSize * dpr) {
      cCanvas.width = cSize * dpr;
      cCanvas.height = cSize * dpr;
    }
    if (sCanvas.width !== sWidth * dpr || sCanvas.height !== sHeight * dpr) {
      sCanvas.width = sWidth * dpr;
      sCanvas.height = sHeight * dpr;
    }

    const offsetKHz = (vfoFreqMHz - centerFreqMHz) * 1000;
    const omega = (2 * Math.PI * offsetKHz) / spanKHz;
    const sampleLen = Math.min(360, iqRe.length);
    const rotI = new Float32Array(sampleLen);
    const rotQ = new Float32Array(sampleLen);

    let maxMag = 1e-4;
    for (let i = 0; i < sampleLen; i++) {
      const c = Math.cos(-omega * i);
      const s = Math.sin(-omega * i);
      const ri = iqRe[i] * c - iqIm[i] * s;
      const rq = iqRe[i] * s + iqIm[i] * c;
      rotI[i] = ri;
      rotQ[i] = rq;
      const mag = Math.hypot(ri, rq);
      if (mag > maxMag) maxMag = mag;
    }

    // Draw Constellation
    const cCtx = cCanvas.getContext("2d");
    if (cCtx) {
      cCtx.save();
      cCtx.scale(dpr, dpr);
      cCtx.fillStyle = "#07090E";
      cCtx.fillRect(0, 0, cSize, cSize);

      const mid = cSize / 2;
      cCtx.strokeStyle = "#1E293B";
      cCtx.lineWidth = 1;
      cCtx.beginPath();
      cCtx.moveTo(mid, 0);
      cCtx.lineTo(mid, cSize);
      cCtx.moveTo(0, mid);
      cCtx.lineTo(cSize, mid);
      cCtx.stroke();

      cCtx.beginPath();
      cCtx.arc(mid, mid, mid * 0.72, 0, Math.PI * 2);
      cCtx.stroke();

      const scale = (mid * 0.78) / maxMag;
      cCtx.fillStyle = "rgba(34, 211, 238, 0.72)";
      for (let i = 0; i < sampleLen; i++) {
        const px = mid + rotI[i] * scale;
        const py = mid - rotQ[i] * scale;
        cCtx.fillRect(px - 1, py - 1, 2, 2);
      }

      cCtx.font = '10px "JetBrains Mono", monospace';
      cCtx.fillStyle = "#64748B";
      cCtx.fillText("I", cSize - 12, mid - 5);
      cCtx.fillText("Q", mid + 5, 12);
      cCtx.restore();
    }

    // Draw Time-Domain I/Q & Envelope Scope
    const sCtx = sCanvas.getContext("2d");
    if (sCtx) {
      sCtx.save();
      sCtx.scale(dpr, dpr);
      sCtx.fillStyle = "#07090E";
      sCtx.fillRect(0, 0, sWidth, sHeight);

      const midY = sHeight / 2;
      sCtx.strokeStyle = "#162032";
      sCtx.lineWidth = 1;
      sCtx.beginPath();
      sCtx.moveTo(0, midY);
      sCtx.lineTo(sWidth, midY);
      sCtx.stroke();

      const yScale = (sHeight * 0.42) / maxMag;
      const traceLen = Math.min(220, sampleLen);

      // In-phase trace
      sCtx.strokeStyle = "#22D3EE";
      sCtx.lineWidth = 1.25;
      sCtx.beginPath();
      for (let i = 0; i < traceLen; i++) {
        const x = (i / (traceLen - 1)) * sWidth;
        const y = midY - rotI[i] * yScale;
        if (i === 0) sCtx.moveTo(x, y);
        else sCtx.lineTo(x, y);
      }
      sCtx.stroke();

      // Quadrature trace
      sCtx.strokeStyle = "rgba(245, 158, 11, 0.75)";
      sCtx.lineWidth = 1;
      sCtx.beginPath();
      for (let i = 0; i < traceLen; i++) {
        const x = (i / (traceLen - 1)) * sWidth;
        const y = midY - rotQ[i] * yScale;
        if (i === 0) sCtx.moveTo(x, y);
        else sCtx.lineTo(x, y);
      }
      sCtx.stroke();

      sCtx.font = '10px "JetBrains Mono", monospace';
      sCtx.fillStyle = "#22D3EE";
      sCtx.fillText("I(t)", 8, 14);
      sCtx.fillStyle = "#F59E0B";
      sCtx.fillText("Q(t)", 38, 14);
      sCtx.restore();
    }
  }, [iqRe, iqIm, centerFreqMHz, vfoFreqMHz, spanKHz, expanded]);

  return (
    <div className="rounded-lg border border-slate-800 bg-[#0B0E16] p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Passband I/Q Constellation &amp; Protocol Decoder
          </h2>
          <p className="text-xs text-slate-400">
            {tunedEmitter
              ? `Locked to ${tunedEmitter.label} · ${tunedEmitter.description}`
              : "No active protocol carrier centered in passband · Noise floor telemetry"}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono text-slate-300">
          <span>-3dB OBW: {metrics.occupiedBandwidth3dBKHz.toFixed(1)} kHz</span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span>PAPR: {metrics.crestFactorDb.toFixed(1)} dB</span>
          <span className="text-slate-600" aria-hidden="true">
            ·
          </span>
          <span>Flatness: {metrics.spectralFlatness.toFixed(2)}</span>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* I/Q Constellation */}
        <div className="xl:col-span-3 flex flex-col items-center">
          <canvas
            ref={constCanvasRef}
            data-testid="constellation-canvas"
            style={{ width: expanded ? "280px" : "180px", height: expanded ? "280px" : "180px" }}
            className="rounded border border-slate-800 bg-[#07090E]"
          />
          <span className="mt-1.5 text-[11px] font-mono text-slate-400">
            Baseband I/Q Phase Plane
          </span>
        </div>

        {/* Time-Domain I/Q Waveform */}
        <div className="xl:col-span-4 flex flex-col">
          <canvas
            ref={scopeCanvasRef}
            data-testid="oscilloscope-canvas"
            style={{ width: "100%", height: expanded ? "280px" : "180px" }}
            className="rounded border border-slate-800 bg-[#07090E]"
          />
          <div className="mt-1.5 flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span>Baseband Time-Domain Waveform</span>
            <span>Duty: {(metrics.burstDutyCycle * 100).toFixed(0)}%</span>
          </div>
        </div>

        {/* DSP Measurements & Live Decoder Stream */}
        <div className="xl:col-span-5 space-y-3">
          <div className="grid grid-cols-3 gap-2 rounded border border-slate-800 bg-[#07090E] p-2.5 text-xs font-mono">
            <div>
              <div className="text-[11px] text-slate-400">-20dB OBW</div>
              <div className="text-slate-100 font-semibold">
                {metrics.occupiedBandwidth20dBKHz.toFixed(1)} kHz
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Freq Dev</div>
              <div className="text-slate-100 font-semibold">
                {(metrics.freqVarianceHz / 1000).toFixed(2)} kHz
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Amp Var</div>
              <div className="text-slate-100 font-semibold">
                {metrics.ampVariance.toFixed(3)}
              </div>
            </div>
          </div>

          <div className="rounded border border-slate-800 bg-[#07090E] p-2.5">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1.5">
              <span>Live Demodulated Frame Buffer</span>
              <span>{decodedFeed.length} frames</span>
            </div>
            <div
              data-testid="decoder-feed"
              className="h-28 overflow-y-auto sdr-scroll space-y-1 font-mono text-[11px] text-slate-200"
            >
              {decodedFeed.length === 0 ? (
                <div className="text-slate-500">
                  Awaiting carrier lock within tuned passband...
                </div>
              ) : (
                decodedFeed.map((line, i) => (
                  <div key={`${i}-${line.slice(0, 12)}`} className="leading-snug text-cyan-200/90">
                    {line}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
