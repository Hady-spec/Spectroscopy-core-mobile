import { useState } from "react";
import { BAND_PRESETS } from "../dsp/rfSimulator";
import type { BandPreset } from "../dsp/types";

interface BandPlanViewProps {
  onSelectPreset: (preset: BandPreset) => void;
}

export function BandPlanView({ onSelectPreset }: BandPlanViewProps) {
  const [query, setQuery] = useState("");

  const filtered = BAND_PRESETS.filter((bp) => {
    const q = query.trim().toLowerCase();
    return (
      !q ||
      bp.name.toLowerCase().includes(q) ||
      bp.category.toLowerCase().includes(q) ||
      bp.description.toLowerCase().includes(q)
    );
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">RF Spectrum Band Plan</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Calibrated ITU/service presets across HF, VHF, UHF, ISM, and L-Band allocations
          </p>
        </div>

        <div className="w-full sm:w-64">
          <label htmlFor="band-search" className="sr-only">
            Filter band allocations
          </label>
          <input
            id="band-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter bands or services..."
            className="w-full rounded-md border border-slate-800 bg-[#0B0E16] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((bp) => (
          <div
            key={bp.id}
            className="rounded-lg border border-slate-800 bg-[#0B0E16] p-4 flex flex-col justify-between gap-3"
          >
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-mono text-cyan-400">
                  {bp.category} · {bp.mode} · {bp.bandwidthKHz} kHz IF
                </span>
                <span className="text-xs font-mono text-slate-300">
                  {bp.vfoFreqMHz.toFixed(3)} MHz
                </span>
              </div>
              <h2 className="text-sm font-semibold text-slate-100">{bp.name}</h2>
              <p className="text-xs text-slate-400 leading-relaxed">{bp.description}</p>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
              <span className="text-[11px] font-mono text-slate-400">
                Span {(bp.spanKHz / 1000).toFixed(2)} MHz
              </span>
              <button
                type="button"
                onClick={() => onSelectPreset(bp)}
                className="px-3 py-1.5 text-xs font-semibold rounded bg-slate-800 hover:bg-cyan-400 hover:text-slate-950 text-slate-100 transition-colors cursor-pointer"
              >
                Tune Band
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
