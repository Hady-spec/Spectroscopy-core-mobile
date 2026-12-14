export type DemodMode = "WFM" | "NFM" | "AM" | "USB" | "LSB" | "CW" | "RAW";

export type WaterfallColorMap = "viridis" | "cyan-amber" | "inferno" | "monochrome";

export type ActiveWorkspaceTab = "spectrum" | "iq-scope" | "signal-log" | "band-plan";

export interface BandPreset {
  id: string;
  name: string;
  category: string;
  centerFreqMHz: number;
  vfoFreqMHz: number;
  spanKHz: number;
  mode: DemodMode;
  bandwidthKHz: number;
  description: string;
}

export type EmitterModulation =
  | "WFM_STEREO"
  | "NFM_VOICE"
  | "NFM_APRS"
  | "AM_VOICE"
  | "APT_CARRIER"
  | "USB_VOICE"
  | "FT8_8FSK"
  | "CW_MORSE"
  | "LORA_CSS"
  | "FSK_TELEMETRY"
  | "ADSB_PPM"
  | "INTERFERER_SPUR";

export interface RfEmitter {
  id: string;
  label: string;
  freqMHz: number;
  bandwidthKHz: number;
  powerDbm: number;
  modulation: EmitterModulation;
  recommendedMode: DemodMode;
  dutyCycle: number;
  description: string;
  decodedSamples: string[];
}

export interface DetectedPeak {
  freqMHz: number;
  powerDbm: number;
  snrDb: number;
  estBandwidthKHz: number;
  binIndex: number;
}

export interface PassbandMetrics {
  centerFreqMHz: number;
  sampleRateKHz: number;
  demodMode: DemodMode;
  bandwidthKHz: number;
  peakPowerDbm: number;
  noiseFloorDbm: number;
  snrDb: number;
  sMeterText: string;
  occupiedBandwidth3dBKHz: number;
  occupiedBandwidth20dBKHz: number;
  crestFactorDb: number;
  spectralFlatness: number;
  freqVarianceHz: number;
  ampVariance: number;
  burstDutyCycle: number;
  passbandBinsDbm: number[];
}

export interface SignalAnalysisResult {
  signalClassification: string;
  modulationType: string;
  confidencePercent: number;
  confidenceLabel: string;
  bandAllocation: string;
  technicalSummary: string;
  spectralFindings: string[];
  anomaliesAndInterference: string;
  recommendedMode: DemodMode;
  recommendedBandwidthKHz: number;
  recommendedSquelchDbm: number;
  tuningRationale: string;
}

export interface BandScanSummary {
  bandOverview: string;
  congestionLevel: string;
  priorityTargetFreqMHz: number;
  priorityReason: string;
  emitterNotes: Array<{
    freqMHz: number;
    likelyService: string;
    note: string;
  }>;
}

export interface SignalBookmark {
  id: string;
  label: string;
  freqMHz: number;
  mode: DemodMode;
  bandwidthKHz: number;
  peakDbm: number;
  snrDb: number;
  notes: string;
  aiClassification?: string;
  savedAt: string;
}
