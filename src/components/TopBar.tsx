import type { ActiveWorkspaceTab } from "../dsp/types";

interface TopBarProps {
  activeTab: ActiveWorkspaceTab;
  onSelectTab: (tab: ActiveWorkspaceTab) => void;
  onAnalyzeSignal: () => void;
  isAnalyzing: boolean;
}

const NAV_ITEMS: Array<{ id: ActiveWorkspaceTab; label: string }> = [
  { id: "spectrum", label: "Spectrum" },
  { id: "iq-scope", label: "IQ & Audio" },
  { id: "signal-log", label: "Signal Log" },
  { id: "band-plan", label: "Band Plan" },
];

export function TopBar({
  activeTab,
  onSelectTab,
  onAnalyzeSignal,
  isAnalyzing,
}: TopBarProps) {
  return (
    <header className="flex items-center justify-between gap-8 border-b border-slate-800 bg-[#0B0E16] px-5 py-3">
      {/* Zone 1: Single text element brand wordmark */}
      <a
        href="#spectrum"
        onClick={(e) => {
          e.preventDefault();
          onSelectTab("spectrum");
        }}
        className="text-base font-semibold tracking-tight text-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded"
      >
        SpectraCore SDR
      </a>

      {/* Zone 2: Clean single-line navigation links */}
      <nav aria-label="Primary workspace" className="hidden md:flex items-center gap-6">
        {NAV_ITEMS.map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`relative py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 rounded ${
                active ? "text-cyan-400" : "text-slate-400 hover:text-slate-100"
              }`}
            >
              {item.label}
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 -bottom-3 h-0.5 bg-cyan-400"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single primary action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onAnalyzeSignal}
          disabled={isAnalyzing}
          className="px-4 py-2 text-xs font-semibold text-slate-950 bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
        >
          {isAnalyzing ? "Analyzing Signal..." : "Analyze Signal"}
        </button>
      </div>
    </header>
  );
}
