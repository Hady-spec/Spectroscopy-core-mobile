import { Download, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useRef, useState, type MouseEvent, type WheelEvent } from "react";
import { getColorLut } from "../dsp/colormaps";
import type { DemodMode, DetectedPeak, WaterfallColorMap } from "../dsp/types";

interface SpectrumWaterfallProps {
  spectrumDbm: Float32Array;
  peakHoldDbm: Float32Array | null;
  centerFreqMHz: number;
  vfoFreqMHz: number;
  spanKHz: number;
  mode: DemodMode;
  bandwidthKHz: number;
  squelchDbm: number;
  noiseFloorDbm: number;
  peaks: DetectedPeak[];
  colorMap: WaterfallColorMap;
  isPaused: boolean;
  onTuneVfoMHz: (freqMHz: number) => void;
  onSpanChange: (spanKHz: number) => void;
  onExportCsv: () => void;
}

const SPAN_OPTIONS = [250, 400, 600, 800, 1200, 2400];
const DB_MIN = -125;
const DB_MAX = -15;

export function SpectrumWaterfall({
  spectrumDbm,
  peakHoldDbm,
  centerFreqMHz,
  vfoFreqMHz,
  spanKHz,
  mode,
  bandwidthKHz,
  squelchDbm,
  noiseFloorDbm,
  peaks,
  colorMap,
  isPaused,
  onTuneVfoMHz,
  onSpanChange,
  onExportCsv,
}: SpectrumWaterfallProps) {
  const fftCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const wfCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const wfOffscreenRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [hoverInfo, setHoverInfo] = useState<{ freqMHz: number; dbm: number } | null>(null);
  const [canvasWidth, setCanvasWidth] = useState(860);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.floor(entry.contentRect.width);
        if (w > 200) setCanvasWidth(w);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Draw FFT Spectrum + Passband Filter + Peak Markers
  useEffect(() => {
    const canvas = fftCanvasRef.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    const height = 236;
    if (canvas.width !== canvasWidth * dpr || canvas.height !== height * dpr) {
      canvas.width = canvasWidth * dpr;
      canvas.height = height * dpr;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.save();
    ctx.scale(dpr, dpr);

    // Background
    ctx.fillStyle = "#07090E";
    ctx.fillRect(0, 0, canvasWidth, height);

    const padBottom = 22;
    const plotH = height - padBottom;
    const dbRange = DB_MAX - DB_MIN;

    const dbToY = (db: number) => {
      const norm = (db - DB_MIN) / dbRange;
      return plotH - Math.min(1, Math.max(0, norm)) * (plotH - 12) - 6;
    };

    const freqToX = (freqMHz: number) => {
      const offsetKHz = (freqMHz - centerFreqMHz) * 1000;
      const norm = offsetKHz / spanKHz + 0.5;
      return norm * canvasWidth;
    };

    // Horizontal dBm gridlines
    ctx.strokeStyle = "#162032";
    ctx.lineWidth = 1;
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillStyle = "#64748B";
    for (let db = -120; db <= -20; db += 20) {
      const y = Math.round(dbToY(db)) + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(canvasWidth, y);
      ctx.stroke();
      ctx.fillText(`${db} dBm`, 8, y - 4);
    }

    // Vertical frequency gridlines
    const tickCount = 6;
    for (let t = 1; t < tickCount; t++) {
      const frac = t / tickCount;
      const x = Math.round(frac * canvasWidth) + 0.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, plotH);
      ctx.stroke();
      const f = centerFreqMHz + (frac - 0.5) * (spanKHz / 1000);
      const label = f.toFixed(3);
      ctx.fillText(`${label}`, x - 22, height - 6);
    }

    // Squelch threshold hairline
    const sqY = Math.round(dbToY(squelchDbm)) + 0.5;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = "rgba(245, 158, 11, 0.45)";
    ctx.beginPath();
    ctx.moveTo(0, sqY);
    ctx.lineTo(canvasWidth, sqY);
    ctx.stroke();
    ctx.restore();

    // VFO Passband overlay (asymmetric for USB/LSB)
    const vfoX = freqToX(vfoFreqMHz);
    const bwPx = Math.max(6, (bandwidthKHz / spanKHz) * canvasWidth);
    let passLeft = vfoX - bwPx / 2;
    let passRight = vfoX + bwPx / 2;
    if (mode === "USB") {
      passLeft = vfoX;
      passRight = vfoX + bwPx;
    } else if (mode === "LSB") {
      passLeft = vfoX - bwPx;
      passRight = vfoX;
    }
    ctx.fillStyle = "rgba(6, 182, 212, 0.14)";
    ctx.fillRect(passLeft, 0, Math.max(2, passRight - passLeft), plotH);

    ctx.strokeStyle = "rgba(34, 211, 238, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(vfoX, 0);
    ctx.lineTo(vfoX, plotH);
    ctx.stroke();

    // Peak Hold trace
    const n = spectrumDbm.length;
    if (peakHoldDbm && peakHoldDbm.length === n) {
      ctx.strokeStyle = "rgba(245, 158, 11, 0.55)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const x = (i / (n - 1)) * canvasWidth;
        const y = dbToY(peakHoldDbm[i]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Live FFT trace + subtle gradient fill
    const grad = ctx.createLinearGradient(0, 0, 0, plotH);
    grad.addColorStop(0, "rgba(6, 182, 212, 0.34)");
    grad.addColorStop(1, "rgba(6, 182, 212, 0.02)");

    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const x = (i / (n - 1)) * canvasWidth;
      const y = dbToY(spectrumDbm[i]);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = "#22D3EE";
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.lineTo(canvasWidth, plotH);
    ctx.lineTo(0, plotH);
    ctx.closePath();
    ctx.fillStyle = grad;
    ctx.fill();

    // Detected Peak annotations (collision-avoided horizontally)
    ctx.font = '10px "JetBrains Mono", monospace';
    const drawnLabelXs: number[] = [];
    for (const p of peaks.slice(0, 6)) {
      const px = freqToX(p.freqMHz);
      if (px < 24 || px > canvasWidth - 52) continue;
      if (drawnLabelXs.some((prevX) => Math.abs(prevX - px) < 64)) continue;
      drawnLabelXs.push(px);
      const py = dbToY(p.powerDbm);
      ctx.fillStyle = "#F59E0B";
      ctx.beginPath();
      ctx.arc(px, py, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FCD34D";
      ctx.fillText(`${p.freqMHz.toFixed(3)}`, px + 5, Math.max(12, py - 5));
    }

    // Frequency axis baseline
    ctx.strokeStyle = "#1E293B";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, plotH + 0.5);
    ctx.lineTo(canvasWidth, plotH + 0.5);
    ctx.stroke();

    ctx.restore();
  }, [
    spectrumDbm,
    peakHoldDbm,
    centerFreqMHz,
    vfoFreqMHz,
    spanKHz,
    mode,
    bandwidthKHz,
    squelchDbm,
    peaks,
    canvasWidth,
  ]);

  // Append row to scrolling Waterfall Spectrogram
  useEffect(() => {
    const canvas = wfCanvasRef.current;
    if (!canvas) return;
    const wfHeight = 230;

    if (canvas.width !== canvasWidth || canvas.height !== wfHeight) {
      canvas.width = canvasWidth;
      canvas.height = wfHeight;
    }

    if (!wfOffscreenRef.current) {
      wfOffscreenRef.current = document.createElement("canvas");
    }
    const off = wfOffscreenRef.current;
    const lut = getColorLut(colorMap);
    const n = spectrumDbm.length;
    const minFloor = Math.max(DB_MIN, noiseFloorDbm - 2);
    const spanDb = -30 - minFloor || 75;

    if (off.width !== canvasWidth || off.height !== wfHeight) {
      off.width = canvasWidth;
      off.height = wfHeight;
      const octx = off.getContext("2d");
      if (octx) {
        // Pre-fill initial spectrogram history so waterfall is alive edge-to-edge on first paint
        const initImg = octx.createImageData(canvasWidth, wfHeight);
        const px = initImg.data;
        for (let y = 0; y < wfHeight; y++) {
          for (let x = 0; x < canvasWidth; x++) {
            const bin = Math.min(n - 1, Math.floor((x / canvasWidth) * n));
            const jitter = (((x * 17 + y * 31) % 7) - 3) * 0.7;
            const norm = Math.min(1, Math.max(0, (spectrumDbm[bin] + jitter - minFloor) / spanDb));
            const lutIdx = Math.floor(norm * 255) * 4;
            const idx = (y * canvasWidth + x) * 4;
            px[idx] = lut[lutIdx];
            px[idx + 1] = lut[lutIdx + 1];
            px[idx + 2] = lut[lutIdx + 2];
            px[idx + 3] = 255;
          }
        }
        octx.putImageData(initImg, 0, 0);
      }
    }

    const ctx = canvas.getContext("2d");
    const octx = off.getContext("2d");
    if (!ctx || !octx) return;

    if (!isPaused) {
      // Scroll existing spectrogram down by 2 pixels
      octx.drawImage(off, 0, 0, canvasWidth, wfHeight - 2, 0, 2, canvasWidth, wfHeight - 2);

      const rowData = octx.createImageData(canvasWidth, 2);
      const pixels = rowData.data;

      for (let x = 0; x < canvasWidth; x++) {
        const bin = Math.min(n - 1, Math.floor((x / canvasWidth) * n));
        const norm = Math.min(1, Math.max(0, (spectrumDbm[bin] - minFloor) / spanDb));
        const lutIdx = Math.floor(norm * 255) * 4;
        const r = lut[lutIdx];
        const g = lut[lutIdx + 1];
        const b = lut[lutIdx + 2];

        const p0 = x * 4;
        const p1 = (canvasWidth + x) * 4;
        pixels[p0] = r;
        pixels[p0 + 1] = g;
        pixels[p0 + 2] = b;
        pixels[p0 + 3] = 255;
        pixels[p1] = r;
        pixels[p1 + 1] = g;
        pixels[p1 + 2] = b;
        pixels[p1 + 3] = 255;
      }

      octx.putImageData(rowData, 0, 0);
    }

    ctx.drawImage(off, 0, 0);

    // Draw VFO Center guide line across waterfall
    const offsetKHz = (vfoFreqMHz - centerFreqMHz) * 1000;
    const vfoX = (offsetKHz / spanKHz + 0.5) * canvasWidth;
    ctx.strokeStyle = "rgba(34, 211, 238, 0.45)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(vfoX, 0);
    ctx.lineTo(vfoX, wfHeight);
    ctx.stroke();
  }, [spectrumDbm, canvasWidth, colorMap, isPaused, noiseFloorDbm, vfoFreqMHz, centerFreqMHz, spanKHz]);

  function handleCanvasClick(e: MouseEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const frac = (e.clientX - rect.left) / rect.width;
    const clickedMHz = centerFreqMHz + (frac - 0.5) * (spanKHz / 1000);
    onTuneVfoMHz(clickedMHz);
  }

  function handleMouseMove(e: MouseEvent<HTMLCanvasElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const fracX = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const freqMHz = centerFreqMHz + (fracX - 0.5) * (spanKHz / 1000);
    const bin = Math.min(
      spectrumDbm.length - 1,
      Math.max(0, Math.floor(fracX * spectrumDbm.length)),
    );
    setHoverInfo({ freqMHz, dbm: spectrumDbm[bin] });
  }

  function handleWheel(e: WheelEvent<HTMLDivElement>) {
    const idx = SPAN_OPTIONS.indexOf(spanKHz);
    if (idx === -1) return;
    if (e.deltaY < 0 && idx > 0) {
      onSpanChange(SPAN_OPTIONS[idx - 1]);
    } else if (e.deltaY > 0 && idx < SPAN_OPTIONS.length - 1) {
      onSpanChange(SPAN_OPTIONS[idx + 1]);
    }
  }

  const spanIdx = SPAN_OPTIONS.indexOf(spanKHz);

  return (
    <div
      ref={containerRef}
      onWheel={handleWheel}
      className="rounded-lg border border-slate-800 bg-[#07090E] overflow-hidden"
    >
      {/* Spectrum Viewport Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0B0E16] px-3.5 py-2">
        <div className="flex items-center gap-3 text-xs">
          <span className="font-semibold text-slate-200">RF Spectrum &amp; Waterfall</span>
          <span className="text-slate-500" aria-hidden="true">
            ·
          </span>
          <span className="font-mono text-slate-400">
            Span {(spanKHz / 1000).toFixed(2)} MHz
          </span>
          {hoverInfo && (
            <>
              <span className="text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="font-mono text-cyan-300">
                {hoverInfo.freqMHz.toFixed(4)} MHz / {hoverInfo.dbm.toFixed(1)} dBm
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => spanIdx > 0 && onSpanChange(SPAN_OPTIONS[spanIdx - 1])}
            disabled={spanIdx <= 0}
            aria-label="Zoom in spectrum span"
            className="p-1.5 rounded border border-slate-800 bg-[#07090E] text-slate-300 hover:text-cyan-300 disabled:opacity-40 cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() =>
              spanIdx !== -1 &&
              spanIdx < SPAN_OPTIONS.length - 1 &&
              onSpanChange(SPAN_OPTIONS[spanIdx + 1])
            }
            disabled={spanIdx === -1 || spanIdx >= SPAN_OPTIONS.length - 1}
            aria-label="Zoom out spectrum span"
            className="p-1.5 rounded border border-slate-800 bg-[#07090E] text-slate-300 hover:text-cyan-300 disabled:opacity-40 cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <select
            aria-label="Spectrum Span"
            value={spanKHz}
            onChange={(e) => onSpanChange(Number(e.target.value))}
            className="rounded border border-slate-800 bg-[#07090E] px-2 py-1 text-xs font-mono text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            {SPAN_OPTIONS.map((sp) => (
              <option key={sp} value={sp}>
                {sp >= 1000 ? `${(sp / 1000).toFixed(1)} MHz` : `${sp} kHz`}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={onExportCsv}
            className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border border-slate-800 bg-[#07090E] text-slate-300 hover:border-cyan-500/60 hover:text-cyan-300 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Interactive FFT Spectrum Canvas */}
      <canvas
        ref={fftCanvasRef}
        data-testid="fft-canvas"
        onClick={handleCanvasClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverInfo(null)}
        style={{ width: "100%", height: "236px" }}
        className="block cursor-crosshair"
      />

      {/* Synchronized Waterfall Spectrogram Canvas */}
      <canvas
        ref={wfCanvasRef}
        data-testid="waterfall-canvas"
        onClick={handleCanvasClick}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setHoverInfo(null)}
        style={{ width: "100%", height: "230px" }}
        className="block cursor-crosshair border-t border-slate-800"
      />

      {/* Calibrated Color Legend & Detected Peak Jump Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 bg-[#0B0E16] px-3.5 py-2 text-[11px] font-mono">
        <div className="flex items-center gap-2 text-slate-400">
          <span>-120 dBm</span>
          <div
            aria-hidden="true"
            className={`h-2 w-28 rounded-sm ${
              colorMap === "viridis"
                ? "bg-gradient-to-r from-[#0E071C] via-[#21918C] to-[#FDE725]"
                : colorMap === "inferno"
                  ? "bg-gradient-to-r from-[#06050E] via-[#BC3754] to-[#FCFFA4]"
                  : colorMap === "monochrome"
                    ? "bg-gradient-to-r from-[#07090E] via-[#475569] to-[#F8FAFC]"
                    : "bg-gradient-to-r from-[#07090E] via-[#0682A8] to-[#FEF3C7]"
            }`}
          />
          <span>-20 dBm</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400">Peaks:</span>
          {peaks.length === 0 ? (
            <span className="text-slate-500">No carriers above threshold</span>
          ) : (
            peaks.slice(0, 4).map((p) => (
              <button
                key={p.binIndex}
                type="button"
                onClick={() => onTuneVfoMHz(p.freqMHz)}
                className="text-amber-300 hover:text-cyan-300 underline-offset-2 hover:underline cursor-pointer"
              >
                {p.freqMHz.toFixed(3)} ({p.powerDbm.toFixed(0)} dBm)
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
