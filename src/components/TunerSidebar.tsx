import { Upload } from "lucide-react";
import type { ChangeEvent } from "react";
import { BAND_PRESETS } from "../dsp/rfSimulator";
import type { BandPreset, DemodMode, WaterfallColorMap } from "../dsp/types";

interface TunerSidebarProps {
  activePresetId: string | null;
  onSelectPreset: (preset: BandPreset) => void;
  mode: DemodMode;
  onModeChange: (mode: DemodMode) => void;
  bandwidthKHz: number;
  onBandwidthChange: (bw: number) => void;
  rfGainDb: number;
  onRfGainChange: (gain: number) => void;
  squelchDbm: number;
  onSquelchChange: (sq: number) => void;
  colorMap: WaterfallColorMap;
  onColorMapChange: (map: WaterfallColorMap) => void;
  peakHold: boolean;
  onTogglePeakHold: () => void;
  qrmEnabled: boolean;
  onToggleQrm: () => void;
  iqFileName: string | null;
  onUploadIqFile: (file: File) => void;
  onResetToLiveSynth: () => void;
}

const MODES: DemodMode[] = ["WFM", "NFM", "AM", "USB", "LSB", "CW", "RAW"];

const COLOR_MAPS: Array<{ id: WaterfallColorMap; label: string }> = [
  { id: "cyan-amber", label: "Cyan-Amber" },
  { id: "viridis", label: "Viridis" },
  { id: "inferno", label: "Inferno" },
  { id: "monochrome", label: "Monochrome" },
];

export function TunerSidebar({
  activePresetId,
  onSelectPreset,
  mode,
  onModeChange,
  bandwidthKHz,
  onBandwidthChange,
  rfGainDb,
  onRfGainChange,
  squelchDbm,
  onSquelchChange,
  colorMap,
  onColorMapChange,
  peakHold,
  onTogglePeakHold,
  qrmEnabled,
  onToggleQrm,
  iqFileName,
  onUploadIqFile,
  onResetToLiveSynth,
}: TunerSidebarProps) {
  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      onUploadIqFile(file);
    }
    e.target.value = "";
  }

  return (
    <aside
      aria-label="RF Receiver Controls"
      className="w-full lg:w-[296px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#0B0E16] p-4 space-y-5 overflow-y-auto sdr-scroll"
    >
      {/* Demodulator Mode Matrix */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-xs font-semibold text-slate-300">Demodulator Mode</h2>
          <span className="text-[11px] font-mono text-cyan-400">{mode}</span>
        </div>
        <div className="grid grid-cols-4 gap-1.5">
          {MODES.map((m) => {
            const active = mode === m;
            return (
              <button
                key={m}
                type="button"
                onClick={() => onModeChange(m)}
                aria-pressed={active}
                className={`py-1.5 text-xs font-mono font-medium rounded border transition-colors cursor-pointer ${
                  active
                    ? "border-cyan-500 bg-cyan-500/15 text-cyan-300"
                    : "border-slate-800 bg-[#07090E] text-slate-400 hover:text-slate-200 hover:border-slate-700"
                }`}
              >
                {m}
              </button>
            );
          })}
        </div>
      </div>

      {/* IF Filter & RF Front-End Sliders */}
      <div className="space-y-3.5 pt-3 border-t border-slate-800/80">
        <h2 className="text-xs font-semibold text-slate-300">IF Filter &amp; RF Front-End</h2>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label htmlFor="bw-slider" className="text-slate-400">
              IF Bandwidth
            </label>
            <span className="font-mono text-slate-200">{bandwidthKHz.toFixed(1)} kHz</span>
          </div>
          <input
            id="bw-slider"
            type="range"
            min={0.5}
            max={220}
            step={0.5}
            value={bandwidthKHz}
            onChange={(e) => onBandwidthChange(Number(e.target.value))}
            className="sdr-slider w-full"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label htmlFor="gain-slider" className="text-slate-400">
              RF LNA Gain
            </label>
            <span className="font-mono text-slate-200">{rfGainDb.toFixed(0)} dB</span>
          </div>
          <input
            id="gain-slider"
            type="range"
            min={0}
            max={48}
            step={1}
            value={rfGainDb}
            onChange={(e) => onRfGainChange(Number(e.target.value))}
            className="sdr-slider w-full"
          />
        </div>

        <div>
          <div className="flex items-center justify-between text-xs mb-1">
            <label htmlFor="squelch-slider" className="text-slate-400">
              Squelch Gate
            </label>
            <span className="font-mono text-slate-200">{squelchDbm.toFixed(0)} dBm</span>
          </div>
          <input
            id="squelch-slider"
            type="range"
            min={-120}
            max={-20}
            step={1}
            value={squelchDbm}
            onChange={(e) => onSquelchChange(Number(e.target.value))}
            className="sdr-slider w-full"
          />
        </div>
      </div>

      {/* Display & Signal Simulation Options */}
      <div className="space-y-3 pt-3 border-t border-slate-800/80">
        <h2 className="text-xs font-semibold text-slate-300">Spectrum Display</h2>

        <div>
          <label htmlFor="colormap-select" className="block text-xs text-slate-400 mb-1">
            Waterfall Palette
          </label>
          <select
            id="colormap-select"
            value={colorMap}
            onChange={(e) => onColorMapChange(e.target.value as WaterfallColorMap)}
            className="w-full rounded-md border border-slate-800 bg-[#07090E] px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            {COLOR_MAPS.map((cm) => (
              <option key={cm.id} value={cm.id}>
                {cm.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-300">Peak Hold Trace</span>
          <button
            type="button"
            role="switch"
            aria-checked={peakHold}
            onClick={onTogglePeakHold}
            className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
              peakHold
                ? "border-amber-500/70 bg-amber-500/15 text-amber-300"
                : "border-slate-800 bg-[#07090E] text-slate-400"
            }`}
          >
            {peakHold ? "Enabled" : "Off"}
          </button>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs text-slate-300">Simulate QRM Interference</span>
          <button
            type="button"
            role="switch"
            aria-checked={qrmEnabled}
            onClick={onToggleQrm}
            className={`px-2.5 py-1 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
              qrmEnabled
                ? "border-rose-500/70 bg-rose-500/15 text-rose-300"
                : "border-slate-800 bg-[#07090E] text-slate-400"
            }`}
          >
            {qrmEnabled ? "Active" : "Clean"}
          </button>
        </div>
      </div>

      {/* Quick Band Presets */}
      <div className="space-y-2 pt-3 border-t border-slate-800/80">
        <h2 className="text-xs font-semibold text-slate-300">Band Presets</h2>
        <div className="space-y-1">
          {BAND_PRESETS.map((preset) => {
            const active = activePresetId === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onSelectPreset(preset)}
                className={`w-full text-left px-2.5 py-2 rounded-md border transition-colors cursor-pointer ${
                  active
                    ? "border-cyan-500/60 bg-cyan-500/10 text-slate-100"
                    : "border-slate-800/70 bg-[#07090E] text-slate-300 hover:border-slate-700 hover:bg-slate-900/60"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium truncate">{preset.name}</span>
                  <span className="text-[11px] font-mono text-cyan-400 shrink-0">
                    {preset.vfoFreqMHz.toFixed(3)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5 truncate">
                  {preset.category} · {preset.mode}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* I/Q File Upload Source */}
      <div className="space-y-2 pt-3 border-t border-slate-800/80">
        <h2 className="text-xs font-semibold text-slate-300">Baseband I/Q Input</h2>
        {iqFileName ? (
          <div className="rounded-md border border-slate-800 bg-[#07090E] p-2.5 space-y-2">
            <div className="text-xs text-slate-200 truncate">Loaded: {iqFileName}</div>
            <button
              type="button"
              onClick={onResetToLiveSynth}
              className="w-full py-1.5 text-xs font-medium border border-slate-700 hover:border-cyan-500 text-slate-200 rounded cursor-pointer"
            >
              Return to RF Environment
            </button>
          </div>
        ) : (
          <label className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-md border border-dashed border-slate-700 hover:border-cyan-500/70 text-xs text-slate-300 hover:text-cyan-300 transition-colors cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            <span>Load I/Q File (.wav, .cu8, .cf32)</span>
            <input
              type="file"
              accept=".wav,.cu8,.cf32,.fc32,.iq,.raw"
              onChange={handleFileChange}
              className="sr-only"
            />
          </label>
        )}
      </div>
    </aside>
  );
}
