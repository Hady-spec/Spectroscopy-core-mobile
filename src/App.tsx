import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AiAnalysisPanel } from "./components/AiAnalysisPanel";
import { BandPlanView } from "./components/BandPlanView";
import { IqConstellationPanel } from "./components/IqConstellationPanel";
import { SignalLogView } from "./components/SignalLogView";
import { SpectrumWaterfall } from "./components/SpectrumWaterfall";
import { TopBar } from "./components/TopBar";
import { TunerSidebar } from "./components/TunerSidebar";
import { VfoTelemetryRibbon } from "./components/VfoTelemetryRibbon";
import { SdrAudioEngine } from "./dsp/audioSynth";
import {
  computePowerSpectrumDbm,
  createBlackmanHarrisWindow,
  detectSpectralPeaks,
  estimateNoiseFloorDbm,
  extractPassbandMetrics,
} from "./dsp/fft";
import { parseIqBuffer, type LoadedIqRecording } from "./dsp/iqFileParser";
import { BAND_PRESETS, findTunedEmitter, synthesizeIqFrame } from "./dsp/rfSimulator";
import type {
  ActiveWorkspaceTab,
  BandPreset,
  BandScanSummary,
  DemodMode,
  DetectedPeak,
  PassbandMetrics,
  SignalAnalysisResult,
  SignalBookmark,
  WaterfallColorMap,
} from "./dsp/types";

const FFT_SIZE = 1024;
const BOOKMARKS_KEY = "spectracore_sdr_bookmarks_v1";

const DEFAULT_BOOKMARKS: SignalBookmark[] = [
  {
    id: "seed-fm-985",
    label: "KSPC-FM Stereo + RDS",
    freqMHz: 98.5,
    mode: "WFM",
    bandwidthKHz: 180,
    peakDbm: -42.1,
    snrDb: 64.2,
    notes: "19 kHz pilot + 57 kHz RDS subcarrier active",
    aiClassification: "Commercial WFM Broadcast Multiplex",
    savedAt: "2026-12-13T18:10:00.000Z",
  },
  {
    id: "seed-lora-915",
    label: "LoRaWAN SF9 Gateway",
    freqMHz: 915.0,
    mode: "RAW",
    bandwidthKHz: 125,
    peakDbm: -55.4,
    snrDb: 51.0,
    notes: "ISM 915 MHz CSS up-chirp bursts; adjacent spur at 915.6 MHz",
    aiClassification: "LoRa Chirp Spread Spectrum (SF9 / BW125)",
    savedAt: "2026-12-13T18:24:00.000Z",
  },
  {
    id: "seed-ft8-14074",
    label: "20m FT8 Weak-Signal Cluster",
    freqMHz: 14.074,
    mode: "USB",
    bandwidthKHz: 3.0,
    peakDbm: -57.2,
    snrDb: 49.5,
    notes: "Synchronized 15s 8-FSK digital subband",
    aiClassification: "HF Amateur FT8 8-FSK Cluster",
    savedAt: "2026-12-13T19:02:00.000Z",
  },
];

function loadInitialBookmarks(): SignalBookmark[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_KEY);
    if (!raw) return DEFAULT_BOOKMARKS;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_BOOKMARKS;
  } catch {
    return DEFAULT_BOOKMARKS;
  }
}

export default function App() {
  const initialPreset = BAND_PRESETS[0];

  const [activeTab, setActiveTab] = useState<ActiveWorkspaceTab>("spectrum");
  const [activePresetId, setActivePresetId] = useState<string | null>(initialPreset.id);
  const [centerFreqMHz, setCenterFreqMHz] = useState<number>(initialPreset.centerFreqMHz);
  const [vfoFreqMHz, setVfoFreqMHz] = useState<number>(initialPreset.vfoFreqMHz);
  const [spanKHz, setSpanKHz] = useState<number>(initialPreset.spanKHz);
  const [mode, setMode] = useState<DemodMode>(initialPreset.mode);
  const [bandwidthKHz, setBandwidthKHz] = useState<number>(initialPreset.bandwidthKHz);
  const [rfGainDb, setRfGainDb] = useState<number>(24);
  const [squelchDbm, setSquelchDbm] = useState<number>(-95);
  const [colorMap, setColorMap] = useState<WaterfallColorMap>("cyan-amber");
  const [peakHold, setPeakHold] = useState<boolean>(true);
  const [qrmEnabled, setQrmEnabled] = useState<boolean>(false);
  const [isPaused, setIsPaused] = useState<boolean>(false);

  // Audio monitor state
  const [audioEnabled, setAudioEnabled] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(0.45);
  const audioRef = useRef<SdrAudioEngine | null>(null);

  // Optional uploaded I/Q file
  const [iqRecording, setIqRecording] = useState<LoadedIqRecording | null>(null);
  const iqPlaybackCursorRef = useRef<number>(0);

  // Live DSP buffers
  const windowRef = useRef<Float32Array>(createBlackmanHarrisWindow(FFT_SIZE));
  const peakHoldRef = useRef<Float32Array | null>(null);
  const timeRef = useRef<number>(0);

  const [dspFrame, setDspFrame] = useState<{
    spectrumDbm: Float32Array;
    peakHoldDbm: Float32Array | null;
    iqRe: Float32Array;
    iqIm: Float32Array;
    noiseFloorDbm: number;
    peaks: DetectedPeak[];
    metrics: PassbandMetrics;
  }>(() => {
    const { iqRe, iqIm } = synthesizeIqFrame({
      centerFreqMHz: initialPreset.centerFreqMHz,
      spanKHz: initialPreset.spanKHz,
      fftSize: FFT_SIZE,
      timeSec: 0,
      seed: 101,
    });
    const spectrumDbm = computePowerSpectrumDbm(iqRe, iqIm, windowRef.current, 24);
    const noiseFloorDbm = estimateNoiseFloorDbm(spectrumDbm);
    const peaks = detectSpectralPeaks(
      spectrumDbm,
      initialPreset.centerFreqMHz,
      initialPreset.spanKHz,
      noiseFloorDbm,
    );
    const metrics = extractPassbandMetrics({
      spectrumDbm,
      iqRe,
      iqIm,
      centerFreqMHz: initialPreset.centerFreqMHz,
      vfoFreqMHz: initialPreset.vfoFreqMHz,
      spanKHz: initialPreset.spanKHz,
      demodMode: initialPreset.mode,
      bandwidthKHz: initialPreset.bandwidthKHz,
      noiseFloorDbm,
    });
    peakHoldRef.current = Float32Array.from(spectrumDbm);
    return {
      spectrumDbm,
      peakHoldDbm: peakHoldRef.current,
      iqRe,
      iqIm,
      noiseFloorDbm,
      peaks,
      metrics,
    };
  });

  // Live decoded protocol buffer
  const [decodedFeed, setDecodedFeed] = useState<string[]>([]);
  const tunedEmitter = useMemo(
    () => (iqRecording ? null : findTunedEmitter(vfoFreqMHz, bandwidthKHz)),
    [vfoFreqMHz, bandwidthKHz, iqRecording],
  );

  // Bookmarks persisted in localStorage
  const [bookmarks, setBookmarks] = useState<SignalBookmark[]>(loadInitialBookmarks);
  const [bookmarkToast, setBookmarkToast] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks));
    } catch {
      // Ignore storage quota errors
    }
  }, [bookmarks]);

  // AI Signal Analysis State
  const [analysis, setAnalysis] = useState<SignalAnalysisResult | null>(null);
  const [analysisTimestamp, setAnalysisTimestamp] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);

  // AI Wideband Scan State
  const [bandScan, setBandScan] = useState<BandScanSummary | null>(null);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [scanError, setScanError] = useState<string | null>(null);

  // AI Analyst Chat State
  const [chatMessages, setChatMessages] = useState<
    Array<{ role: "user" | "assistant"; text: string }>
  >([]);
  const [isChatLoading, setIsChatLoading] = useState<boolean>(false);
  const [chatError, setChatError] = useState<string | null>(null);

  // Reset peak hold whenever span or center changes
  useEffect(() => {
    peakHoldRef.current = null;
  }, [centerFreqMHz, spanKHz, iqRecording]);

  // Append realistic decoded protocol lines when tuned to an emitter
  useEffect(() => {
    if (!tunedEmitter || isPaused) return;
    setDecodedFeed((prev) => {
      const firstLine = `[${new Date().toLocaleTimeString()}] ${tunedEmitter.decodedSamples[0]}`;
      if (prev.length === 0) return [firstLine];
      return prev;
    });
    const timer = window.setInterval(() => {
      const sample =
        tunedEmitter.decodedSamples[
          Math.floor(Math.random() * tunedEmitter.decodedSamples.length)
        ];
      const line = `[${new Date().toLocaleTimeString()}] ${sample}`;
      setDecodedFeed((prev) => [line, ...prev].slice(0, 24));
    }, 2400);
    return () => window.clearInterval(timer);
  }, [tunedEmitter, isPaused]);

  // Real-time DSP tick loop (~18 Hz)
  useEffect(() => {
    if (isPaused) return;

    const timer = window.setInterval(() => {
      timeRef.current += 0.055;

      let iqRe: Float32Array;
      let iqIm: Float32Array;

      if (iqRecording && iqRecording.totalSamples >= FFT_SIZE) {
        iqRe = new Float32Array(FFT_SIZE);
        iqIm = new Float32Array(FFT_SIZE);
        const start = iqPlaybackCursorRef.current;
        for (let i = 0; i < FFT_SIZE; i++) {
          const idx = (start + i) % iqRecording.totalSamples;
          iqRe[i] = iqRecording.iqRe[idx];
          iqIm[i] = iqRecording.iqIm[idx];
        }
        iqPlaybackCursorRef.current = (start + FFT_SIZE) % iqRecording.totalSamples;
      } else {
        const synth = synthesizeIqFrame({
          centerFreqMHz,
          spanKHz,
          fftSize: FFT_SIZE,
          timeSec: timeRef.current,
          qrmEnabled,
        });
        iqRe = synth.iqRe;
        iqIm = synth.iqIm;
      }

      const spectrumDbm = computePowerSpectrumDbm(iqRe, iqIm, windowRef.current, rfGainDb);
      const noiseFloorDbm = estimateNoiseFloorDbm(spectrumDbm);

      if (peakHold) {
        if (!peakHoldRef.current || peakHoldRef.current.length !== spectrumDbm.length) {
          peakHoldRef.current = Float32Array.from(spectrumDbm);
        } else {
          for (let i = 0; i < spectrumDbm.length; i++) {
            if (spectrumDbm[i] > peakHoldRef.current[i]) {
              peakHoldRef.current[i] = spectrumDbm[i];
            } else {
              // Slow decay so transient bursts remain visible briefly
              peakHoldRef.current[i] = peakHoldRef.current[i] * 0.992 + spectrumDbm[i] * 0.008;
            }
          }
        }
      }

      const peaks = detectSpectralPeaks(spectrumDbm, centerFreqMHz, spanKHz, noiseFloorDbm);
      const metrics = extractPassbandMetrics({
        spectrumDbm,
        iqRe,
        iqIm,
        centerFreqMHz,
        vfoFreqMHz,
        spanKHz,
        demodMode: mode,
        bandwidthKHz,
        noiseFloorDbm,
      });

      setDspFrame({
        spectrumDbm,
        peakHoldDbm: peakHold ? peakHoldRef.current : null,
        iqRe,
        iqIm,
        noiseFloorDbm,
        peaks,
        metrics,
      });

      if (audioEnabled && audioRef.current) {
        audioRef.current.update({
          volume,
          mode,
          bandwidthKHz,
          peakPowerDbm: metrics.peakPowerDbm,
          squelchDbm,
          snrDb: metrics.snrDb,
          freqOffsetHz: (vfoFreqMHz - centerFreqMHz) * 1e6,
        });
      }
    }, 55);

    return () => window.clearInterval(timer);
  }, [
    isPaused,
    iqRecording,
    centerFreqMHz,
    spanKHz,
    qrmEnabled,
    rfGainDb,
    peakHold,
    vfoFreqMHz,
    mode,
    bandwidthKHz,
    audioEnabled,
    volume,
    squelchDbm,
  ]);

  // Clean up audio engine on unmount
  useEffect(() => {
    return () => {
      audioRef.current?.stop();
    };
  }, []);

  function handleToggleAudio() {
    if (!audioEnabled) {
      if (!audioRef.current) {
        audioRef.current = new SdrAudioEngine();
      }
      audioRef.current.start();
      setAudioEnabled(true);
    } else {
      audioRef.current?.stop();
      setAudioEnabled(false);
    }
  }

  function handleTuneVfoMHz(nextFreqMHz: number) {
    const clamped = Math.max(0.1, Math.min(6000, nextFreqMHz));
    setVfoFreqMHz(clamped);
    // Re-center spectrum automatically if VFO moves outside visible span
    const halfSpanMHz = spanKHz / 2000;
    if (Math.abs(clamped - centerFreqMHz) > halfSpanMHz * 0.92) {
      setCenterFreqMHz(clamped);
    }
  }

  function handleSelectPreset(preset: BandPreset) {
    setIqRecording(null);
    setActivePresetId(preset.id);
    setCenterFreqMHz(preset.centerFreqMHz);
    setVfoFreqMHz(preset.vfoFreqMHz);
    setSpanKHz(preset.spanKHz);
    setMode(preset.mode);
    setBandwidthKHz(preset.bandwidthKHz);
    setDecodedFeed([]);
    setAnalysis(null);
    setBandScan(null);
    setActiveTab("spectrum");
  }

  function handleModeChange(nextMode: DemodMode) {
    setMode(nextMode);
    if (nextMode === "WFM") setBandwidthKHz(180);
    else if (nextMode === "NFM") setBandwidthKHz(12.5);
    else if (nextMode === "AM") setBandwidthKHz(8.5);
    else if (nextMode === "USB" || nextMode === "LSB") setBandwidthKHz(2.8);
    else if (nextMode === "CW") setBandwidthKHz(0.6);
  }

  async function handleUploadIqFile(file: File) {
    try {
      const buffer = await file.arrayBuffer();
      const parsed = parseIqBuffer(file.name, buffer);
      if (parsed.totalSamples < FFT_SIZE) {
        setAnalysisError(`Uploaded I/Q file "${file.name}" is too short (< ${FFT_SIZE} samples).`);
        return;
      }
      iqPlaybackCursorRef.current = 0;
      setIqRecording(parsed);
      setActivePresetId(null);
      setSpanKHz(Math.round(parsed.sampleRateHz / 1000));
      setDecodedFeed([`Loaded baseband recording: ${parsed.fileName} (${parsed.totalSamples.toLocaleString()} samples @ ${(parsed.sampleRateHz / 1e6).toFixed(2)} MSPS)`]);
    } catch {
      setAnalysisError("Could not parse uploaded I/Q recording.");
    }
  }

  const handleAnalyzeSignal = useCallback(async () => {
    setIsAnalyzing(true);
    setAnalysisError(null);
    setActiveTab((prev) => (prev === "signal-log" || prev === "band-plan" ? "spectrum" : prev));

    const nearbyPeaks = dspFrame.peaks.slice(0, 8).map((p) => ({
      freqMHz: p.freqMHz,
      powerDbm: p.powerDbm,
      offsetKHz: (p.freqMHz - vfoFreqMHz) * 1000,
    }));

    try {
      const res = await fetch("/api/analyze-signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...dspFrame.metrics,
          decodedSnippet: decodedFeed.slice(0, 6),
          nearbyPeaks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "AI signal analysis request failed.");
      }
      setAnalysis(data.analysis);
      setAnalysisTimestamp(data.capturedAt);
    } catch (err) {
      setAnalysisError(err instanceof Error ? err.message : "Failed to analyze signal.");
    } finally {
      setIsAnalyzing(false);
    }
  }, [dspFrame.metrics, dspFrame.peaks, vfoFreqMHz, decodedFeed]);

  async function handleTriggerBandScan() {
    setIsScanning(true);
    setScanError(null);
    try {
      const res = await fetch("/api/scan-summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          centerFreqMHz,
          spanKHz,
          noiseFloorDbm: dspFrame.noiseFloorDbm,
          peaks: dspFrame.peaks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Wideband AI sweep failed.");
      }
      setBandScan(data.summary);
    } catch (err) {
      setScanError(err instanceof Error ? err.message : "Failed to run wideband AI sweep.");
    } finally {
      setIsScanning(false);
    }
  }

  async function handleSendChatQuestion(question: string) {
    setChatError(null);
    setChatMessages((prev) => [...prev, { role: "user", text: question }]);
    setIsChatLoading(true);
    try {
      const res = await fetch("/api/analyze-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          context: {
            metrics: dspFrame.metrics,
            currentAnalysis: analysis,
            nearbyPeaks: dspFrame.peaks.slice(0, 6),
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "RF analyst query failed.");
      }
      setChatMessages((prev) => [...prev, { role: "assistant", text: data.answer }]);
    } catch (err) {
      setChatError(err instanceof Error ? err.message : "Failed to get RF analyst response.");
    } finally {
      setIsChatLoading(false);
    }
  }

  function handleBookmarkCurrent() {
    const newEntry: SignalBookmark = {
      id: `bm-${Date.now()}`,
      label: tunedEmitter?.label ?? analysis?.signalClassification ?? `Signal @ ${vfoFreqMHz.toFixed(3)} MHz`,
      freqMHz: vfoFreqMHz,
      mode,
      bandwidthKHz,
      peakDbm: dspFrame.metrics.peakPowerDbm,
      snrDb: dspFrame.metrics.snrDb,
      notes: tunedEmitter?.description ?? `Captured ${dspFrame.metrics.occupiedBandwidth3dBKHz.toFixed(1)} kHz OBW`,
      aiClassification: analysis?.signalClassification,
      savedAt: new Date().toISOString(),
    };
    setBookmarks((prev) => [newEntry, ...prev]);
    setBookmarkToast(`Saved ${newEntry.freqMHz.toFixed(4)} MHz to Signal Log`);
    setTimeout(() => setBookmarkToast(null), 2600);
  }

  function handleExportSpectrumCsv() {
    const n = dspFrame.spectrumDbm.length;
    const rows = ["frequency_mhz,power_dbm"];
    for (let i = 0; i < n; i++) {
      const freqMHz = centerFreqMHz + ((i + 0.5) / n - 0.5) * (spanKHz / 1000);
      rows.push(`${freqMHz.toFixed(6)},${dspFrame.spectrumDbm[i].toFixed(2)}`);
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spectracore_${vfoFreqMHz.toFixed(3)}MHz.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleExportBookmarksCsv() {
    const rows = ["frequency_mhz,label,mode,bandwidth_khz,peak_dbm,snr_db,ai_classification,notes,saved_at"];
    for (const bm of bookmarks) {
      const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
      rows.push(
        [
          bm.freqMHz.toFixed(6),
          esc(bm.label),
          bm.mode,
          bm.bandwidthKHz.toFixed(1),
          bm.peakDbm.toFixed(1),
          bm.snrDb.toFixed(1),
          esc(bm.aiClassification ?? ""),
          esc(bm.notes),
          bm.savedAt,
        ].join(","),
      );
    }
    const blob = new Blob([rows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spectracore_signal_log.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#07090E] text-slate-100">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onAnalyzeSignal={handleAnalyzeSignal}
        isAnalyzing={isAnalyzing}
      />

      {/* Mobile Navigation Bar (visible only below md breakpoint) */}
      <nav
        aria-label="Mobile workspace navigation"
        className="flex md:hidden items-center justify-around border-b border-slate-800 bg-[#0B0E16] px-2 py-2 text-xs"
      >
        {(
          [
            { id: "spectrum", label: "Spectrum" },
            { id: "iq-scope", label: "IQ & Audio" },
            { id: "signal-log", label: "Signal Log" },
            { id: "band-plan", label: "Band Plan" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-2.5 py-1.5 rounded font-medium whitespace-nowrap ${
              activeTab === tab.id ? "bg-slate-800 text-cyan-300" : "text-slate-400"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      <VfoTelemetryRibbon
        vfoFreqMHz={vfoFreqMHz}
        onTuneFreqMHz={handleTuneVfoMHz}
        mode={mode}
        bandwidthKHz={bandwidthKHz}
        metrics={dspFrame.metrics}
        isPaused={isPaused}
        onTogglePause={() => setIsPaused((p) => !p)}
        audioEnabled={audioEnabled}
        onToggleAudio={handleToggleAudio}
        volume={volume}
        onVolumeChange={setVolume}
        onBookmarkCurrent={handleBookmarkCurrent}
        sourceLabel={iqRecording ? `File: ${iqRecording.fileName}` : "Synthesized Multi-Band RF"}
      />

      {bookmarkToast && (
        <div
          role="status"
          className="border-b border-emerald-500/30 bg-emerald-950/30 px-5 py-1.5 text-xs font-mono text-emerald-300"
        >
          {bookmarkToast}
        </div>
      )}

      {/* Main Workspace Container */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0">
        {activeTab === "signal-log" ? (
          <div className="flex-1 overflow-y-auto sdr-scroll">
            <SignalLogView
              bookmarks={bookmarks}
              onTuneBookmark={(bm) => {
                setCenterFreqMHz(bm.freqMHz);
                setVfoFreqMHz(bm.freqMHz);
                setMode(bm.mode);
                setBandwidthKHz(bm.bandwidthKHz);
                setActiveTab("spectrum");
              }}
              onDeleteBookmark={(id) =>
                setBookmarks((prev) => prev.filter((item) => item.id !== id))
              }
              onExportBookmarks={handleExportBookmarksCsv}
            />
          </div>
        ) : activeTab === "band-plan" ? (
          <div className="flex-1 overflow-y-auto sdr-scroll">
            <BandPlanView onSelectPreset={handleSelectPreset} />
          </div>
        ) : (
          <>
            <div className="order-2 lg:order-1 flex">
              <TunerSidebar
                activePresetId={activePresetId}
                onSelectPreset={handleSelectPreset}
                mode={mode}
                onModeChange={handleModeChange}
                bandwidthKHz={bandwidthKHz}
                onBandwidthChange={setBandwidthKHz}
                rfGainDb={rfGainDb}
                onRfGainChange={setRfGainDb}
                squelchDbm={squelchDbm}
                onSquelchChange={setSquelchDbm}
                colorMap={colorMap}
                onColorMapChange={setColorMap}
                peakHold={peakHold}
                onTogglePeakHold={() => setPeakHold((v) => !v)}
                qrmEnabled={qrmEnabled}
                onToggleQrm={() => setQrmEnabled((v) => !v)}
                iqFileName={iqRecording?.fileName ?? null}
                onUploadIqFile={handleUploadIqFile}
                onResetToLiveSynth={() => {
                  setIqRecording(null);
                  handleSelectPreset(BAND_PRESETS[0]);
                }}
              />
            </div>

            <div className="order-1 lg:order-2 flex-1 min-w-0 p-4 space-y-4 overflow-y-auto sdr-scroll">
              {activeTab === "spectrum" ? (
                <>
                  <SpectrumWaterfall
                    spectrumDbm={dspFrame.spectrumDbm}
                    peakHoldDbm={dspFrame.peakHoldDbm}
                    centerFreqMHz={centerFreqMHz}
                    vfoFreqMHz={vfoFreqMHz}
                    spanKHz={spanKHz}
                    mode={mode}
                    bandwidthKHz={bandwidthKHz}
                    squelchDbm={squelchDbm}
                    noiseFloorDbm={dspFrame.noiseFloorDbm}
                    peaks={dspFrame.peaks}
                    colorMap={colorMap}
                    isPaused={isPaused}
                    onTuneVfoMHz={handleTuneVfoMHz}
                    onSpanChange={setSpanKHz}
                    onExportCsv={handleExportSpectrumCsv}
                  />

                  <IqConstellationPanel
                    iqRe={dspFrame.iqRe}
                    iqIm={dspFrame.iqIm}
                    centerFreqMHz={centerFreqMHz}
                    vfoFreqMHz={vfoFreqMHz}
                    spanKHz={spanKHz}
                    metrics={dspFrame.metrics}
                    tunedEmitter={tunedEmitter}
                    decodedFeed={decodedFeed}
                  />
                </>
              ) : (
                <IqConstellationPanel
                  iqRe={dspFrame.iqRe}
                  iqIm={dspFrame.iqIm}
                  centerFreqMHz={centerFreqMHz}
                  vfoFreqMHz={vfoFreqMHz}
                  spanKHz={spanKHz}
                  metrics={dspFrame.metrics}
                  tunedEmitter={tunedEmitter}
                  decodedFeed={decodedFeed}
                  expanded
                />
              )}
            </div>

            <div className="order-3 flex">
              <AiAnalysisPanel
                metrics={dspFrame.metrics}
                peaks={dspFrame.peaks}
                analysis={analysis}
                analysisTimestamp={analysisTimestamp}
                isAnalyzing={isAnalyzing}
                analysisError={analysisError}
                onTriggerAnalyze={handleAnalyzeSignal}
                onApplyRecommended={(recMode, recBw, recSq) => {
                  setMode(recMode);
                  setBandwidthKHz(recBw);
                  setSquelchDbm(recSq);
                }}
                bandScan={bandScan}
                isScanning={isScanning}
                scanError={scanError}
                onTriggerBandScan={handleTriggerBandScan}
                onTuneFreqMHz={handleTuneVfoMHz}
                chatMessages={chatMessages}
                isChatLoading={isChatLoading}
                chatError={chatError}
                onSendChatQuestion={handleSendChatQuestion}
              />
            </div>
          </>
        )}
      </main>
    </div>
  );
}
