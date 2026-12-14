import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, retries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = (err as { status?: number })?.status;
      if (status && status >= 400 && status < 500 && status !== 429) {
        throw err;
      }
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 400 * Math.pow(2, attempt)));
      }
    }
  }
  throw lastError;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const status = Number((err as { status?: number })?.status) || 500;
  const raw = err instanceof Error ? err.message : String(err);
  if (status === 403 || raw.includes("PERMISSION_DENIED")) {
    return {
      status: 403,
      message: "Gemini API permission denied. Please verify your GEMINI_API_KEY in Settings > Secrets.",
    };
  }
  if (status === 429 || raw.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message: "Gemini API rate limit reached. Please wait a moment and retry.",
    };
  }
  if (status === 400 && raw.includes("API_KEY_INVALID")) {
    return {
      status: 400,
      message: "Invalid Gemini API key. Please check Settings > Secrets.",
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: raw || "Failed to complete AI RF signal analysis.",
  };
}

interface SignalSnapshotPayload {
  centerFreqMHz: number;
  sampleRateKHz: number;
  demodMode: string;
  bandwidthKHz: number;
  peakPowerDbm: number;
  noiseFloorDbm: number;
  snrDb: number;
  occupiedBandwidth3dBKHz: number;
  occupiedBandwidth20dBKHz: number;
  crestFactorDb: number;
  spectralFlatness: number;
  freqVarianceHz: number;
  ampVariance: number;
  burstDutyCycle: number;
  passbandBinsDbm: number[];
  decodedSnippet: string[];
  nearbyPeaks: Array<{ freqMHz: number; powerDbm: number; offsetKHz: number }>;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    const hasKey = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== "MY_GEMINI_API_KEY",
    );
    res.json({ ok: true, aiConfigured: hasKey });
  });

  app.post("/api/analyze-signal", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY is not configured. Add your key in Settings > Secrets to enable AI signal intelligence.",
      });
      return;
    }

    const body = req.body as Partial<SignalSnapshotPayload>;
    if (
      typeof body?.centerFreqMHz !== "number" ||
      !Number.isFinite(body.centerFreqMHz) ||
      typeof body?.snrDb !== "number"
    ) {
      res.status(400).json({ error: "Invalid signal snapshot payload." });
      return;
    }

    const bins = Array.isArray(body.passbandBinsDbm)
      ? body.passbandBinsDbm.slice(0, 64).map((v) => Number(Number(v).toFixed(1)))
      : [];
    const snippets = Array.isArray(body.decodedSnippet)
      ? body.decodedSnippet.slice(-8).map((s) => String(s).slice(0, 200))
      : [];
    const nearby = Array.isArray(body.nearbyPeaks)
      ? body.nearbyPeaks.slice(0, 8).map((p) => ({
          freqMHz: Number(Number(p.freqMHz).toFixed(6)),
          powerDbm: Number(Number(p.powerDbm).toFixed(1)),
          offsetKHz: Number(Number(p.offsetKHz).toFixed(1)),
        }))
      : [];

    const telemetrySummary = {
      tunedCenterFreqMHz: Number(body.centerFreqMHz.toFixed(6)),
      sampleRateKHz: Number((body.sampleRateKHz ?? 2400).toFixed(1)),
      currentDemodulator: String(body.demodMode ?? "NFM").slice(0, 12),
      currentIfBandwidthKHz: Number((body.bandwidthKHz ?? 12.5).toFixed(2)),
      peakPowerDbm: Number(body.peakPowerDbm?.toFixed(1) ?? -80),
      noiseFloorDbm: Number((body.noiseFloorDbm ?? -105).toFixed(1)),
      snrDb: Number(body.snrDb.toFixed(1)),
      occupiedBandwidth3dBKHz: Number((body.occupiedBandwidth3dBKHz ?? 0).toFixed(2)),
      occupiedBandwidth20dBKHz: Number((body.occupiedBandwidth20dBKHz ?? 0).toFixed(2)),
      crestFactorDb: Number((body.crestFactorDb ?? 0).toFixed(2)),
      spectralFlatness: Number((body.spectralFlatness ?? 0).toFixed(3)),
      instantaneousFreqDeviationHz: Number((body.freqVarianceHz ?? 0).toFixed(1)),
      amplitudeEnvelopeVariance: Number((body.ampVariance ?? 0).toFixed(4)),
      burstDutyCycle: Number((body.burstDutyCycle ?? 1).toFixed(3)),
      passbandSpectrumProfileDbm: bins,
      recentDecodedFrames: snippets,
      adjacentPeaksInSpan: nearby,
    };

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: [
            "Analyze this captured Software Defined Radio (SDR) passband telemetry and provide an RF engineering classification, modulation identification, anomaly assessment, and optimal receiver tuning parameters.",
            JSON.stringify(telemetrySummary, null, 2),
          ].join("\n\n"),
          config: {
            systemInstruction:
              "You are a senior RF systems engineer and SIGINT spectrum analyst. Evaluate quantitative DSP measurements (center frequency, -3dB/-20dB occupied bandwidth, crest factor / PAPR, spectral flatness, instantaneous frequency deviation, amplitude variance, duty cycle, spectrum profile, and decoded frames) rigorously. Never fabricate measurements not present in the payload. Choose recommendedMode strictly from: WFM, NFM, AM, USB, LSB, CW, RAW.",
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                signalClassification: {
                  type: Type.STRING,
                  description: "Concise identification of the likely RF service or protocol.",
                },
                modulationType: {
                  type: Type.STRING,
                  description: "Identified modulation scheme (e.g. WFM Stereo+RDS, 8-FSK, CSS LoRa, AM DSB-FC, USB Voice, OOK/PPM Pulse, CW Keyed).",
                },
                confidencePercent: {
                  type: Type.INTEGER,
                  description: "Calibrated confidence percentage between 0 and 100.",
                },
                confidenceLabel: {
                  type: Type.STRING,
                  description: "One of High, Medium, or Low.",
                },
                bandAllocation: {
                  type: Type.STRING,
                  description: "Standard ITU/spectrum allocation for this frequency.",
                },
                technicalSummary: {
                  type: Type.STRING,
                  description: "2-3 sentence technical synthesis explaining why the DSP metrics match this signal.",
                },
                spectralFindings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: "3-4 bullet points detailing carrier, sidebands, bandwidth, and envelope behavior.",
                },
                anomaliesAndInterference: {
                  type: Type.STRING,
                  description: "Assessment of adjacent-channel QRM, spurs, multipath fading, or low SNR issues.",
                },
                recommendedMode: {
                  type: Type.STRING,
                  description: "Optimal demodulator mode: WFM, NFM, AM, USB, LSB, CW, or RAW.",
                },
                recommendedBandwidthKHz: {
                  type: Type.NUMBER,
                  description: "Optimal IF filter bandwidth in kHz.",
                },
                recommendedSquelchDbm: {
                  type: Type.NUMBER,
                  description: "Suggested squelch threshold in dBm based on noise floor and peak.",
                },
                tuningRationale: {
                  type: Type.STRING,
                  description: "Short explanation of why these receiver settings improve reception.",
                },
              },
              required: [
                "signalClassification",
                "modulationType",
                "confidencePercent",
                "confidenceLabel",
                "bandAllocation",
                "technicalSummary",
                "spectralFindings",
                "anomaliesAndInterference",
                "recommendedMode",
                "recommendedBandwidthKHz",
                "recommendedSquelchDbm",
                "tuningRationale",
              ],
            },
          },
        }),
      );

      const text = (response.text ?? "{}").trim();
      const parsed = JSON.parse(text);
      res.json({ analysis: parsed, capturedAt: new Date().toISOString() });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/scan-summary", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY is not configured. Add your key in Settings > Secrets to enable AI wideband scan analysis.",
      });
      return;
    }

    const { centerFreqMHz, spanKHz, noiseFloorDbm, peaks } = req.body as {
      centerFreqMHz?: number;
      spanKHz?: number;
      noiseFloorDbm?: number;
      peaks?: Array<{
        freqMHz: number;
        powerDbm: number;
        snrDb: number;
        estBandwidthKHz: number;
        hint?: string;
      }>;
    };

    if (typeof centerFreqMHz !== "number" || !Array.isArray(peaks)) {
      res.status(400).json({ error: "Invalid wideband scan payload." });
      return;
    }

    const sanitizedPeaks = peaks.slice(0, 20).map((p) => ({
      freqMHz: Number(Number(p.freqMHz).toFixed(6)),
      powerDbm: Number(Number(p.powerDbm).toFixed(1)),
      snrDb: Number(Number(p.snrDb).toFixed(1)),
      estBandwidthKHz: Number(Number(p.estBandwidthKHz).toFixed(1)),
    }));

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: JSON.stringify({
            centerFreqMHz: Number(centerFreqMHz.toFixed(6)),
            spanKHz: Number((spanKHz ?? 2400).toFixed(1)),
            noiseFloorDbm: Number((noiseFloorDbm ?? -105).toFixed(1)),
            detectedPeaks: sanitizedPeaks,
          }),
          config: {
            systemInstruction:
              "You are an RF spectrum monitoring officer. Summarize the detected emitters across the scanned RF span, identify primary allocations, flag potential interference or wideband spurs, and prioritize which emitter to inspect next.",
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                bandOverview: { type: Type.STRING },
                congestionLevel: { type: Type.STRING },
                priorityTargetFreqMHz: { type: Type.NUMBER },
                priorityReason: { type: Type.STRING },
                emitterNotes: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      freqMHz: { type: Type.NUMBER },
                      likelyService: { type: Type.STRING },
                      note: { type: Type.STRING },
                    },
                    required: ["freqMHz", "likelyService", "note"],
                  },
                },
              },
              required: [
                "bandOverview",
                "congestionLevel",
                "priorityTargetFreqMHz",
                "priorityReason",
                "emitterNotes",
              ],
            },
          },
        }),
      );

      const text = (response.text ?? "{}").trim();
      res.json({ summary: JSON.parse(text), scannedAt: new Date().toISOString() });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post("/api/analyze-chat", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "GEMINI_API_KEY is not configured. Add your key in Settings > Secrets to ask follow-up questions.",
      });
      return;
    }

    const { question, context } = req.body as {
      question?: string;
      context?: Record<string, unknown>;
    };

    if (typeof question !== "string" || !question.trim()) {
      res.status(400).json({ error: "Please enter a question about the signal." });
      return;
    }

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: [
            `Captured RF Telemetry Context:\n${JSON.stringify(context ?? {}, null, 2)}`,
            `Operator Question: ${question.trim().slice(0, 1000)}`,
          ].join("\n\n"),
          config: {
            systemInstruction:
              "You are an expert RF DSP and SDR analyst assisting an operator at a live spectrum console. Be concise, technical, quantitative, and grounded strictly in the provided telemetry context.",
            thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          },
        }),
      );

      res.json({ answer: (response.text ?? "").trim() });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      const indexPath = path.join(distDir, "index.html");
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send("Application build not found.");
      }
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`SpectraCore SDR server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start SpectraCore SDR server:", err);
  process.exit(1);
});
