import { Bookmark, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { useState, type FormEvent } from "react";
import type { DemodMode, PassbandMetrics } from "../dsp/types";

interface VfoTelemetryRibbonProps {
  vfoFreqMHz: number;
  onTuneFreqMHz: (freqMHz: number) => void;
  mode: DemodMode;
  bandwidthKHz: number;
  metrics: PassbandMetrics;
  isPaused: boolean;
  onTogglePause: () => void;
  audioEnabled: boolean;
  onToggleAudio: () => void;
  volume: number;
  onVolumeChange: (v: number) => void;
  onBookmarkCurrent: () => void;
  sourceLabel: string;
}

export function VfoTelemetryRibbon({
  vfoFreqMHz,
  onTuneFreqMHz,
  mode,
  bandwidthKHz,
  metrics,
  isPaused,
  onTogglePause,
  audioEnabled,
  onToggleAudio,
  volume,
  onVolumeChange,
  onBookmarkCurrent,
  sourceLabel,
}: VfoTelemetryRibbonProps) {
  const [editingFreq, setEditingFreq] = useState(false);
  const [freqInput, setFreqInput] = useState("");

  const formattedFreq = vfoFreqMHz.toFixed(6).padStart(10, "0");
  // Format as XXX.XXX.XXX MHz
  const [intPart, decPart] = formattedFreq.split(".");
  const khzPart = decPart.slice(0, 3);
  const hzPart = decPart.slice(3, 6);

  const sMeterPct = Math.min(100, Math.max(0, ((metrics.peakPowerDbm + 120) / 95) * 100));

  function handleStartEdit() {
    setFreqInput(vfoFreqMHz.toFixed(4));
    setEditingFreq(true);
  }

  function handleSubmitFreq(e: FormEvent) {
    e.preventDefault();
    const parsed = Number.parseFloat(freqInput);
    if (Number.isFinite(parsed) && parsed >= 0.1 && parsed <= 6000) {
      onTuneFreqMHz(parsed);
    }
    setEditingFreq(false);
  }

  return (
    <section
      aria-label="VFO Frequency and Signal Telemetry"
      className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 bg-[#0B0E16] px-5 py-2.5"
    >
      {/* VFO Frequency Display + Quick Step */}
      <div className="flex items-center gap-4">
        <div>
          <div className="text-[11px] font-medium text-slate-400">
            VFO Frequency · {mode} · {bandwidthKHz.toFixed(1)} kHz IF
          </div>
          {editingFreq ? (
            <form onSubmit={handleSubmitFreq} className="flex items-center gap-2 mt-0.5">
              <label htmlFor="vfo-direct-input" className="sr-only">
                Enter VFO Frequency in MHz
              </label>
              <input
                id="vfo-direct-input"
                type="number"
                step="0.001"
                min="0.1"
                max="6000"
                autoFocus
                value={freqInput}
                onChange={(e) => setFreqInput(e.target.value)}
                onBlur={() => setEditingFreq(false)}
                className="w-40 rounded border border-cyan-500 bg-[#07090E] px-2 py-0.5 font-mono text-xl font-semibold text-slate-100 focus:outline-none"
              />
              <button
                type="submit"
                className="px-2.5 py-1 text-xs font-medium bg-cyan-500 text-slate-950 rounded cursor-pointer"
              >
                Tune
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={handleStartEdit}
              title="Click to enter exact frequency in MHz"
              className="group flex items-baseline font-mono tabular-nums text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
            >
              <span
                data-testid="vfo-frequency"
                className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-100 group-hover:text-cyan-300 transition-colors"
              >
                {intPart}.{khzPart}
                <span className="text-slate-400">.{hzPart}</span>
              </span>
              <span className="ml-1.5 text-xs font-mono text-slate-400">MHz</span>
            </button>
          )}
        </div>

        {/* Fine Stepper Buttons */}
        <div className="hidden sm:flex items-center gap-1 border border-slate-800 rounded-md p-0.5 bg-[#07090E]">
          {[
            { label: "-25k", delta: -0.025 },
            { label: "-5k", delta: -0.005 },
            { label: "+5k", delta: 0.005 },
            { label: "+25k", delta: 0.025 },
          ].map((step) => (
            <button
              key={step.label}
              type="button"
              onClick={() => onTuneFreqMHz(Math.max(0.1, vfoFreqMHz + step.delta))}
              className="px-2 py-1 text-[11px] font-mono text-slate-300 hover:text-cyan-300 hover:bg-slate-800/70 rounded transition-colors cursor-pointer whitespace-nowrap"
            >
              {step.label}
            </button>
          ))}
        </div>
      </div>

      {/* Calibrated S-Meter & Telemetry Metrics */}
      <div className="flex flex-wrap items-center gap-5">
        <div className="min-w-[160px]">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-1">
            <span>{metrics.sMeterText}</span>
            <span className="text-slate-200">{metrics.peakPowerDbm.toFixed(1)} dBm</span>
          </div>
          <div className="h-2 w-44 rounded-sm bg-slate-800 overflow-hidden">
            <div
              className={`h-full transition-all duration-150 ${
                metrics.snrDb > 20
                  ? "bg-emerald-400"
                  : metrics.snrDb > 8
                    ? "bg-cyan-400"
                    : "bg-amber-400"
              }`}
              style={{ width: `${sMeterPct}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mt-1">
            <span>SNR {metrics.snrDb.toFixed(1)} dB</span>
            <span>Floor {metrics.noiseFloorDbm.toFixed(0)} dBm</span>
          </div>
        </div>

        {/* Transport, Audio & Bookmark Controls */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onTogglePause}
            aria-label={isPaused ? "Resume live spectrum" : "Pause spectrum"}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-700 bg-[#07090E] hover:border-slate-500 text-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isPaused ? <Play className="w-3.5 h-3.5 text-cyan-400" /> : <Pause className="w-3.5 h-3.5 text-amber-400" />}
            <span>{isPaused ? "Resume" : "Freeze"}</span>
          </button>

          <button
            type="button"
            onClick={onToggleAudio}
            aria-pressed={audioEnabled}
            aria-label={audioEnabled ? "Mute demodulated audio" : "Enable demodulated audio"}
            className={`flex items-center gap-1.5 px-3 py-2 text-xs font-medium border rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              audioEnabled
                ? "border-cyan-500/70 bg-cyan-500/15 text-cyan-300"
                : "border-slate-700 bg-[#07090E] hover:border-slate-500 text-slate-200"
            }`}
          >
            {audioEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span>{audioEnabled ? "Audio On" : "Audio Off"}</span>
          </button>

          {audioEnabled && (
            <div className="hidden lg:flex items-center gap-1.5 px-1">
              <label htmlFor="audio-vol" className="sr-only">
                Audio Volume
              </label>
              <input
                id="audio-vol"
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                onChange={(e) => onVolumeChange(Number(e.target.value))}
                className="sdr-slider w-16"
              />
            </div>
          )}

          <button
            type="button"
            onClick={onBookmarkCurrent}
            aria-label="Bookmark current frequency"
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-slate-700 bg-[#07090E] hover:border-cyan-500/60 hover:text-cyan-300 text-slate-200 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>Bookmark</span>
          </button>
        </div>
      </div>

      <div className="hidden 2xl:block text-[11px] font-mono text-slate-400">
        Source: {sourceLabel}
      </div>
    </section>
  );
}
