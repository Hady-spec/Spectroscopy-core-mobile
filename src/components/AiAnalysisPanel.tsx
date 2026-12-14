import { Activity, AlertTriangle, CheckCircle2, Radio, Send } from "lucide-react";
import { useState, type FormEvent } from "react";
import type {
  BandScanSummary,
  DemodMode,
  DetectedPeak,
  PassbandMetrics,
  SignalAnalysisResult,
} from "../dsp/types";

interface AiAnalysisPanelProps {
  metrics: PassbandMetrics;
  peaks: DetectedPeak[];
  analysis: SignalAnalysisResult | null;
  analysisTimestamp: string | null;
  isAnalyzing: boolean;
  analysisError: string | null;
  onTriggerAnalyze: () => void;
  onApplyRecommended: (mode: DemodMode, bandwidthKHz: number, squelchDbm: number) => void;
  bandScan: BandScanSummary | null;
  isScanning: boolean;
  scanError: string | null;
  onTriggerBandScan: () => void;
  onTuneFreqMHz: (freqMHz: number) => void;
  chatMessages: Array<{ role: "user" | "assistant"; text: string }>;
  isChatLoading: boolean;
  chatError: string | null;
  onSendChatQuestion: (q: string) => void;
}

export function AiAnalysisPanel({
  metrics,
  peaks,
  analysis,
  analysisTimestamp,
  isAnalyzing,
  analysisError,
  onTriggerAnalyze,
  onApplyRecommended,
  bandScan,
  isScanning,
  scanError,
  onTriggerBandScan,
  onTuneFreqMHz,
  chatMessages,
  isChatLoading,
  chatError,
  onSendChatQuestion,
}: AiAnalysisPanelProps) {
  const [subTab, setSubTab] = useState<"signal" | "scan">("signal");
  const [question, setQuestion] = useState("");
  const [appliedNotice, setAppliedNotice] = useState(false);

  function handleApply() {
    if (!analysis) return;
    onApplyRecommended(
      analysis.recommendedMode,
      analysis.recommendedBandwidthKHz,
      analysis.recommendedSquelchDbm,
    );
    setAppliedNotice(true);
    setTimeout(() => setAppliedNotice(false), 2500);
  }

  function handleChatSubmit(e: FormEvent) {
    e.preventDefault();
    if (!question.trim() || isChatLoading) return;
    onSendChatQuestion(question.trim());
    setQuestion("");
  }

  return (
    <aside
      aria-label="AI Signal Intelligence"
      className="w-full xl:w-[390px] shrink-0 border-t xl:border-t-0 xl:border-l border-slate-800 bg-[#0B0E16] flex flex-col overflow-hidden"
    >
      {/* Panel Header + Segmented Mode Toggle */}
      <div className="border-b border-slate-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-100">AI Signal Intelligence</h2>
          <span className="text-[11px] font-mono text-slate-400">
            {metrics.centerFreqMHz.toFixed(3)} MHz
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-md bg-[#07090E] border border-slate-800">
          <button
            type="button"
            onClick={() => setSubTab("signal")}
            className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              subTab === "signal"
                ? "bg-slate-800 text-cyan-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Passband Analysis
          </button>
          <button
            type="button"
            onClick={() => setSubTab("scan")}
            className={`py-1.5 text-xs font-medium rounded transition-colors cursor-pointer ${
              subTab === "scan"
                ? "bg-slate-800 text-cyan-300"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Wideband Sweep
          </button>
        </div>
      </div>

      {/* Scrollable Analysis Content */}
      <div className="flex-1 overflow-y-auto sdr-scroll p-4 space-y-4">
        {subTab === "signal" ? (
          <>
            <button
              type="button"
              onClick={onTriggerAnalyze}
              disabled={isAnalyzing}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold rounded-md border border-cyan-500/60 bg-cyan-500/10 hover:bg-cyan-500/20 disabled:opacity-60 text-cyan-300 transition-colors cursor-pointer"
            >
              <Activity className="w-3.5 h-3.5" />
              <span>{isAnalyzing ? "Running AI DSP Analysis..." : "Capture & Analyze Passband"}</span>
            </button>

            {analysisError && (
              <div
                role="alert"
                className="rounded-md border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200 flex items-start gap-2"
              >
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>{analysisError}</div>
              </div>
            )}

            {isAnalyzing && (
              <div className="space-y-3 animate-pulse" aria-busy="true">
                <div className="h-16 rounded border border-slate-800 bg-slate-900/70" />
                <div className="h-24 rounded border border-slate-800 bg-slate-900/70" />
                <div className="h-20 rounded border border-slate-800 bg-slate-900/70" />
              </div>
            )}

            {!isAnalyzing && !analysis && !analysisError && (
              <div className="rounded-md border border-slate-800 bg-[#07090E] p-4 space-y-2 text-xs text-slate-400">
                <div className="font-medium text-slate-200">Ready for RF Signal Inspection</div>
                <p className="leading-relaxed">
                  Tune the VFO passband onto any carrier or burst in the spectrum, then capture a
                  snapshot to classify modulation, band allocation, anomalies, and optimal filter
                  tuning.
                </p>
                <div className="pt-1 font-mono text-[11px] text-slate-500">
                  Live Passband: {metrics.snrDb.toFixed(1)} dB SNR ·{" "}
                  {metrics.occupiedBandwidth3dBKHz.toFixed(1)} kHz OBW
                </div>
              </div>
            )}

            {!isAnalyzing && analysis && (
              <div data-testid="ai-analysis-result" className="space-y-4">
                {/* Classification Header (Zero-Pill clean typographic metadata) */}
                <div className="border-b border-slate-800 pb-3 space-y-1">
                  <div className="text-xs font-mono text-cyan-400">
                    {analysis.modulationType} · {analysis.confidencePercent}% ({analysis.confidenceLabel})
                  </div>
                  <h3 className="text-base font-semibold text-slate-100 leading-snug">
                    {analysis.signalClassification}
                  </h3>
                  <div className="text-xs text-slate-400">
                    {analysis.bandAllocation}
                    {analysisTimestamp && ` · Captured ${new Date(analysisTimestamp).toLocaleTimeString()}`}
                  </div>
                </div>

                {/* Technical Summary */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-300">Technical Assessment</div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {analysis.technicalSummary}
                  </p>
                </div>

                {/* Spectral Findings */}
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-300">Spectral Characteristics</div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {analysis.spectralFindings.map((item, idx) => (
                      <li key={idx} className="flex items-start gap-2 leading-relaxed">
                        <span className="text-cyan-400 font-mono mt-0.5">•</span>
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Anomalies & Interference */}
                <div className="rounded-md border border-slate-800 bg-[#07090E] p-3 space-y-1">
                  <div className="text-xs font-semibold text-amber-300">
                    Anomalies &amp; Interference
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {analysis.anomaliesAndInterference}
                  </p>
                </div>

                {/* Recommended Receiver Configuration */}
                <div className="rounded-md border border-cyan-500/30 bg-cyan-950/15 p-3 space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-cyan-300">Recommended Receiver Tuning</span>
                    <span className="font-mono text-slate-300">
                      {analysis.recommendedMode} · {analysis.recommendedBandwidthKHz} kHz
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {analysis.tuningRationale}
                  </p>
                  <button
                    type="button"
                    onClick={handleApply}
                    className="w-full flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-semibold rounded bg-slate-100 hover:bg-white text-slate-950 transition-colors cursor-pointer"
                  >
                    {appliedNotice ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Settings Applied to VFO</span>
                      </>
                    ) : (
                      <span>
                        Apply {analysis.recommendedMode} ({analysis.recommendedBandwidthKHz} kHz /{" "}
                        {analysis.recommendedSquelchDbm} dBm)
                      </span>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Operator AI RF Analyst Follow-up */}
            <div className="pt-3 border-t border-slate-800 space-y-2.5">
              <div className="text-xs font-semibold text-slate-300">Ask RF Analyst</div>

              {chatMessages.length > 0 && (
                <div className="space-y-2 max-h-48 overflow-y-auto sdr-scroll pr-1">
                  {chatMessages.map((msg, i) => (
                    <div
                      key={i}
                      className={`rounded-md p-2.5 text-xs leading-relaxed ${
                        msg.role === "user"
                          ? "bg-slate-800/80 text-slate-100 ml-4"
                          : "bg-[#07090E] border border-slate-800 text-slate-300 mr-2"
                      }`}
                    >
                      {msg.text}
                    </div>
                  ))}
                </div>
              )}

              {chatError && (
                <div className="text-xs text-rose-300">{chatError}</div>
              )}

              <form onSubmit={handleChatSubmit} className="flex items-center gap-1.5">
                <label htmlFor="rf-analyst-input" className="sr-only">
                  Ask a question about the captured signal
                </label>
                <input
                  id="rf-analyst-input"
                  type="text"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  placeholder="Ask about spurs, IF filter, or protocol..."
                  className="flex-1 rounded-md border border-slate-800 bg-[#07090E] px-2.5 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={isChatLoading || !question.trim()}
                  aria-label="Send RF analyst question"
                  className="p-2 rounded-md border border-slate-700 bg-slate-800 hover:border-cyan-500 text-cyan-300 disabled:opacity-40 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          </>
        ) : (
          /* Wideband AI Sweep Tab */
          <div className="space-y-4">
            <button
              type="button"
              onClick={onTriggerBandScan}
              disabled={isScanning}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold rounded-md bg-cyan-400 hover:bg-cyan-300 disabled:opacity-60 text-slate-950 transition-colors cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>
                {isScanning
                  ? "Evaluating Wideband Peaks..."
                  : `Scan ${peaks.length} Detected Peaks with AI`}
              </span>
            </button>

            {scanError && (
              <div
                role="alert"
                className="rounded-md border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-200"
              >
                {scanError}
              </div>
            )}

            {isScanning && (
              <div className="space-y-2.5 animate-pulse">
                <div className="h-20 rounded border border-slate-800 bg-slate-900/70" />
                <div className="h-32 rounded border border-slate-800 bg-slate-900/70" />
              </div>
            )}

            {!isScanning && bandScan && (
              <div data-testid="ai-scan-result" className="space-y-3.5">
                <div className="rounded-md border border-slate-800 bg-[#07090E] p-3 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-200">Band Overview</span>
                    <span className="font-mono text-amber-300">{bandScan.congestionLevel}</span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">{bandScan.bandOverview}</p>
                </div>

                <div className="rounded-md border border-cyan-500/30 bg-cyan-950/15 p-3 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-cyan-300">Priority Target</span>
                    <span className="font-mono text-slate-100">
                      {bandScan.priorityTargetFreqMHz.toFixed(4)} MHz
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {bandScan.priorityReason}
                  </p>
                  <button
                    type="button"
                    onClick={() => onTuneFreqMHz(bandScan.priorityTargetFreqMHz)}
                    className="w-full py-1.5 text-xs font-semibold rounded bg-slate-100 hover:bg-white text-slate-950 cursor-pointer"
                  >
                    Tune VFO to {bandScan.priorityTargetFreqMHz.toFixed(3)} MHz
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-slate-300">Cataloged Emitters</div>
                  <div className="divide-y divide-slate-800 rounded-md border border-slate-800 bg-[#07090E]">
                    {bandScan.emitterNotes.map((em, idx) => (
                      <button
                        key={`${em.freqMHz}-${idx}`}
                        type="button"
                        onClick={() => onTuneFreqMHz(em.freqMHz)}
                        className="w-full text-left p-2.5 hover:bg-slate-900/70 transition-colors cursor-pointer"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-100">{em.likelyService}</span>
                          <span className="font-mono text-cyan-400">
                            {em.freqMHz.toFixed(3)} MHz
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{em.note}</div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Always show local real-time CFAR peak table */}
            <div className="space-y-1.5 pt-2 border-t border-slate-800">
              <div className="text-xs font-semibold text-slate-300">
                Real-Time CFAR Peak Table ({peaks.length})
              </div>
              <div className="divide-y divide-slate-800/80 rounded-md border border-slate-800 bg-[#07090E] text-xs font-mono">
                {peaks.length === 0 ? (
                  <div className="p-3 text-slate-500">No peaks above +9 dB threshold.</div>
                ) : (
                  peaks.map((p) => (
                    <button
                      key={p.binIndex}
                      type="button"
                      onClick={() => onTuneFreqMHz(p.freqMHz)}
                      className="w-full flex items-center justify-between px-3 py-2 hover:bg-slate-900/70 text-left cursor-pointer"
                    >
                      <span className="text-cyan-300">{p.freqMHz.toFixed(4)} MHz</span>
                      <span className="text-slate-300">
                        {p.powerDbm.toFixed(1)} dBm · +{p.snrDb.toFixed(0)} dB
                      </span>
                    </button>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
