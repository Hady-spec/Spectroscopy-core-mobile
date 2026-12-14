import { Download, Trash2 } from "lucide-react";
import { useState } from "react";
import type { SignalBookmark } from "../dsp/types";

interface SignalLogViewProps {
  bookmarks: SignalBookmark[];
  onTuneBookmark: (bm: SignalBookmark) => void;
  onDeleteBookmark: (id: string) => void;
  onExportBookmarks: () => void;
}

export function SignalLogView({
  bookmarks,
  onTuneBookmark,
  onDeleteBookmark,
  onExportBookmarks,
}: SignalLogViewProps) {
  const [search, setSearch] = useState("");
  const [modeFilter, setModeFilter] = useState("ALL");

  const filtered = bookmarks.filter((bm) => {
    const matchesMode = modeFilter === "ALL" || bm.mode === modeFilter;
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      bm.label.toLowerCase().includes(q) ||
      bm.notes.toLowerCase().includes(q) ||
      bm.freqMHz.toFixed(4).includes(q) ||
      (bm.aiClassification ?? "").toLowerCase().includes(q);
    return matchesMode && matchesSearch;
  });

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-semibold text-slate-100">Logged Signals &amp; Bookmarks</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Saved RF captures persisted locally · Click any row to tune the VFO immediately
          </p>
        </div>

        <button
          type="button"
          onClick={onExportBookmarks}
          disabled={bookmarks.length === 0}
          className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-slate-700 bg-[#0B0E16] hover:border-cyan-500/70 text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Export Signal Log CSV</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex-1 min-w-[220px] max-w-sm">
          <label htmlFor="log-search" className="sr-only">
            Filter signal log
          </label>
          <input
            id="log-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search frequency, label, or AI classification..."
            className="w-full rounded-md border border-slate-800 bg-[#0B0E16] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 p-1 rounded-md bg-[#0B0E16] border border-slate-800">
          {["ALL", "WFM", "NFM", "AM", "USB", "CW", "RAW"].map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setModeFilter(m)}
              className={`px-2.5 py-1 text-xs font-mono rounded transition-colors cursor-pointer ${
                modeFilter === m
                  ? "bg-slate-800 text-cyan-300"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-lg border border-slate-800 bg-[#0B0E16] overflow-x-auto">
        {filtered.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            No matching signals in your log. Tune to a carrier and click Bookmark to save it.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 font-medium">
                <th className="py-3 px-4">Frequency</th>
                <th className="py-3 px-4">Signal Label</th>
                <th className="py-3 px-4">Mode / IF</th>
                <th className="py-3 px-4 text-right">Power / SNR</th>
                <th className="py-3 px-4">AI Classification &amp; Notes</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {filtered.map((bm) => (
                <tr key={bm.id} className="hover:bg-slate-900/50 transition-colors">
                  <td className="py-3 px-4 font-mono">
                    <button
                      type="button"
                      onClick={() => onTuneBookmark(bm)}
                      className="text-cyan-400 hover:text-cyan-300 font-semibold cursor-pointer"
                    >
                      {bm.freqMHz.toFixed(4)} MHz
                    </button>
                  </td>
                  <td className="py-3 px-4 font-medium text-slate-100">{bm.label}</td>
                  <td className="py-3 px-4 font-mono text-slate-300">
                    {bm.mode} · {bm.bandwidthKHz.toFixed(1)} kHz
                  </td>
                  <td className="py-3 px-4 font-mono text-right text-slate-200">
                    {bm.peakDbm.toFixed(1)} dBm · +{bm.snrDb.toFixed(0)} dB
                  </td>
                  <td className="py-3 px-4 text-slate-300 max-w-xs truncate">
                    {bm.aiClassification ? `${bm.aiClassification} — ` : ""}
                    {bm.notes}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => onDeleteBookmark(bm.id)}
                      aria-label={`Delete ${bm.label}`}
                      className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
