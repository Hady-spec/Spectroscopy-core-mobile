import type { BandPreset, RfEmitter } from "./types";

export const BAND_PRESETS: BandPreset[] = [
  {
    id: "fm-broadcast",
    name: "FM Broadcast (88–108)",
    category: "VHF Broadcast",
    centerFreqMHz: 98.5,
    vfoFreqMHz: 98.5,
    spanKHz: 2400,
    mode: "WFM",
    bandwidthKHz: 180,
    description: "Wideband FM multiplex carriers with 19 kHz stereo pilot and 57 kHz RDS subcarriers.",
  },
  {
    id: "airband-vhf",
    name: "VHF Airband (ATC)",
    category: "Aeronautical",
    centerFreqMHz: 121.5,
    vfoFreqMHz: 121.5,
    spanKHz: 1200,
    mode: "AM",
    bandwidthKHz: 8.5,
    description: "AM double-sideband aeronautical guard & tower voice channels (25 kHz spacing).",
  },
  {
    id: "noaa-apt",
    name: "NOAA Weather APT",
    category: "Satellite",
    centerFreqMHz: 137.1,
    vfoFreqMHz: 137.1,
    spanKHz: 400,
    mode: "NFM",
    bandwidthKHz: 38,
    description: "Polar-orbiting weather satellite Automatic Picture Transmission FM telemetry.",
  },
  {
    id: "2m-aprs",
    name: "2m Amateur / APRS",
    category: "Amateur VHF",
    centerFreqMHz: 144.4,
    vfoFreqMHz: 144.39,
    spanKHz: 800,
    mode: "NFM",
    bandwidthKHz: 12.5,
    description: "1200-baud AFSK AX.25 APRS packet beacons and VHF simplex repeaters.",
  },
  {
    id: "ism-915",
    name: "ISM 915 MHz IoT",
    category: "Industrial / IoT",
    centerFreqMHz: 915.0,
    vfoFreqMHz: 915.0,
    spanKHz: 2400,
    mode: "RAW",
    bandwidthKHz: 125,
    description: "LoRa CSS spread-spectrum chirps, FSK telemetry sensors, and adjacent ISM interferers.",
  },
  {
    id: "adsb-1090",
    name: "ADS-B 1090 MHz",
    category: "Aviation SSR",
    centerFreqMHz: 1090.0,
    vfoFreqMHz: 1090.0,
    spanKHz: 2400,
    mode: "AM",
    bandwidthKHz: 200,
    description: "Mode-S Extended Squitter aircraft transponder PPM pulse bursts.",
  },
  {
    id: "hf-20m-ft8",
    name: "20m HF Digital / SSB",
    category: "HF Shortwave",
    centerFreqMHz: 14.08,
    vfoFreqMHz: 14.074,
    spanKHz: 250,
    mode: "USB",
    bandwidthKHz: 3.0,
    description: "20-meter HF amateur band featuring FT8 8-FSK clusters, CW Morse, and USB voice.",
  },
  {
    id: "marine-vhf",
    name: "Marine VHF Ch 16",
    category: "Maritime",
    centerFreqMHz: 156.8,
    vfoFreqMHz: 156.8,
    spanKHz: 600,
    mode: "NFM",
    bandwidthKHz: 12.5,
    description: "International maritime distress, safety, and AIS VHF NFM channels.",
  },
];

export const RF_EMITTERS: RfEmitter[] = [
  // FM Broadcast cluster
  {
    id: "wfm-985",
    label: "KSPC-FM Stereo + RDS",
    freqMHz: 98.5,
    bandwidthKHz: 175,
    powerDbm: -42,
    modulation: "WFM_STEREO",
    recommendedMode: "WFM",
    dutyCycle: 1.0,
    description: "High-power wideband FM broadcast carrier with 19 kHz pilot and 57 kHz RDS.",
    decodedSamples: [
      "RDS PI:0x4A91 PS:'KSPC-FM ' PTY:News/Info RT:'Afternoon Jazz Live Studio B'",
      "RDS PI:0x4A91 AF:98.5MHz TP:1 TA:0 Stereo Pilot:19.000 kHz LOCKED",
    ],
  },
  {
    id: "wfm-979",
    label: "Classical Public FM",
    freqMHz: 97.9,
    bandwidthKHz: 165,
    powerDbm: -54,
    modulation: "WFM_STEREO",
    recommendedMode: "WFM",
    dutyCycle: 1.0,
    description: "Regional broadcast FM station with clean stereo multiplex baseband.",
    decodedSamples: [
      "RDS PI:0x3C12 PS:'KUSC-HD ' PTY:Classical RT:'Symphony No. 9 — Live Relay'",
    ],
  },
  {
    id: "wfm-993",
    label: "Adjacent Metro FM",
    freqMHz: 99.3,
    bandwidthKHz: 180,
    powerDbm: -49,
    modulation: "WFM_STEREO",
    recommendedMode: "WFM",
    dutyCycle: 1.0,
    description: "Strong metropolitan FM broadcast emitter 800 kHz above center.",
    decodedSamples: [
      "RDS PI:0x8F02 PS:'KROQ-FM ' PTY:Alternative RT:'Traffic & Weather Every 10'",
    ],
  },
  // Airband VHF
  {
    id: "atc-1215",
    label: "VHF Guard 121.5 MHz",
    freqMHz: 121.5,
    bandwidthKHz: 8,
    powerDbm: -56,
    modulation: "AM_VOICE",
    recommendedMode: "AM",
    dutyCycle: 0.72,
    description: "International aviation emergency & guard channel, AM DSB-FC carrier.",
    decodedSamples: [
      "AM Carrier Lock: 121.500 MHz | Mod Depth: 68% | Voice Envelope Active",
      "SQUELCH OPEN: 'Center, N418KA checking in on guard, FL240, squawk 4211'",
    ],
  },
  {
    id: "atc-12185",
    label: "ATIS Metro Airport",
    freqMHz: 121.85,
    bandwidthKHz: 7.5,
    powerDbm: -64,
    modulation: "AM_VOICE",
    recommendedMode: "AM",
    dutyCycle: 0.95,
    description: "Continuous Automated Terminal Information Service AM broadcast.",
    decodedSamples: [
      "ATIS INFO BRAVO 0353Z: WIND 270 AT 11, VIS 10, FEW 045, ALTIMETER 30.04",
    ],
  },
  {
    id: "atc-1211",
    label: "Approach Control",
    freqMHz: 121.1,
    bandwidthKHz: 8,
    powerDbm: -69,
    modulation: "AM_VOICE",
    recommendedMode: "AM",
    dutyCycle: 0.55,
    description: "TRACON approach vectoring channel with intermittent PTT transmissions.",
    decodedSamples: [
      "AM Voice Burst: 'United 842 descend and maintain 6,000, expect ILS 25L'",
    ],
  },
  // NOAA Weather Satellite
  {
    id: "noaa-1371",
    label: "NOAA-19 APT Downlink",
    freqMHz: 137.1,
    bandwidthKHz: 36,
    powerDbm: -58,
    modulation: "APT_CARRIER",
    recommendedMode: "NFM",
    dutyCycle: 1.0,
    description: "2400 Hz AM subcarrier modulated onto 137.1 MHz NFM downlink with Doppler shift.",
    decodedSamples: [
      "APT SYNC A: 1040 Hz Frame Lock | Line 0412 | Telemetry Wedge: Calibrated",
      "APT IR Channel B (10.8 um) | Doppler Offset: -1.4 kHz | SNR Margin: +24 dB",
    ],
  },
  {
    id: "orbcomm-13725",
    label: "ORBCOMM Telemetry",
    freqMHz: 137.25,
    bandwidthKHz: 16,
    powerDbm: -74,
    modulation: "FSK_TELEMETRY",
    recommendedMode: "NFM",
    dutyCycle: 0.8,
    description: "4800 bps SDPSK/FSK LEO satellite telemetry burst.",
    decodedSamples: [
      "SYNC 0x6A9B1E | Packet Len: 48B | Ephemeris Frame CRC-16 OK",
    ],
  },
  // 2m Amateur / APRS
  {
    id: "aprs-14439",
    label: "APRS Digipeater",
    freqMHz: 144.39,
    bandwidthKHz: 12.5,
    powerDbm: -52,
    modulation: "NFM_APRS",
    recommendedMode: "NFM",
    dutyCycle: 0.48,
    description: "North American 1200-baud Bell 202 AFSK AX.25 packet radio frequency.",
    decodedSamples: [
      "W6SCE-10>APRS,WIDE1-1,WIDE2-1:!3403.12N/11814.45W_245/008g014t068r000p000",
      "KJ6RFV-9>APZ186,WIDE1-1:=3408.77N/11807.20W>12.4V Mobile Telemetry Track",
    ],
  },
  {
    id: "amateur-14420",
    label: "2m SSB Weak-Signal",
    freqMHz: 144.2,
    bandwidthKHz: 2.8,
    powerDbm: -78,
    modulation: "USB_VOICE",
    recommendedMode: "USB",
    dutyCycle: 0.8,
    description: "VHF weak-signal calling frequency using Upper Sideband.",
    decodedSamples: [
      "USB Passband Lock: 2.7 kHz | Voice Spectral Centroid: 1.35 kHz",
    ],
  },
  {
    id: "amateur-14460",
    label: "VHF Repeater Output",
    freqMHz: 144.6,
    bandwidthKHz: 12.5,
    powerDbm: -61,
    modulation: "NFM_VOICE",
    recommendedMode: "NFM",
    dutyCycle: 0.85,
    description: "FM voice repeater with 100.0 Hz CTCSS sub-audible tone.",
    decodedSamples: [
      "CTCSS PL Tone Detected: 100.0 Hz | FM Deviation: ±4.6 kHz",
    ],
  },
  // ISM 915 MHz
  {
    id: "lora-9150",
    label: "LoRaWAN SF9 Beacon",
    freqMHz: 915.0,
    bandwidthKHz: 125,
    powerDbm: -55,
    modulation: "LORA_CSS",
    recommendedMode: "RAW",
    dutyCycle: 0.65,
    description: "125 kHz Chirp Spread Spectrum (CSS) LoRa gateway uplink channel.",
    decodedSamples: [
      "CSS Preamble: 8 Up-Chirps | SF=9 BW=125 kHz CR=4/5 | DevAddr: 0x26011B4F",
      "LoRa PHY Payload: 24 bytes | RSSI -55 dBm | CRC Valid",
    ],
  },
  {
    id: "fsk-9142",
    label: "ISM 914.2 FSK Sensor",
    freqMHz: 914.2,
    bandwidthKHz: 28,
    powerDbm: -68,
    modulation: "FSK_TELEMETRY",
    recommendedMode: "NFM",
    dutyCycle: 0.75,
    description: "2-GFSK 38.4 kbps industrial telemetry link.",
    decodedSamples: [
      "GFSK Demod: Sync 0xD391 | Sensor Node #42 Temp=23.4C Pressure=1013.2 hPa",
    ],
  },
  {
    id: "spur-9156",
    label: "Unlicensed Spur / QRM",
    freqMHz: 915.6,
    bandwidthKHz: 65,
    powerDbm: -62,
    modulation: "INTERFERER_SPUR",
    recommendedMode: "RAW",
    dutyCycle: 0.92,
    description: "Broadband switching-regulator harmonic / drifting unmodulated interferer.",
    decodedSamples: [
      "ALERT: Non-protocol broadband harmonic spur | Drift: +420 Hz/s | No sync header",
    ],
  },
  // ADS-B 1090 MHz
  {
    id: "adsb-1090",
    label: "ADS-B Mode-S 1090ES",
    freqMHz: 1090.0,
    bandwidthKHz: 180,
    powerDbm: -48,
    modulation: "ADSB_PPM",
    recommendedMode: "AM",
    dutyCycle: 0.35,
    description: "1 Mbps Pulse Position Modulation (PPM) Extended Squitter aircraft transponder.",
    decodedSamples: [
      "DF17 ICAO:A4F21C | Callsign: DAL1192 | Alt: 34,000 ft | GS: 468 kt | HDG: 084°",
      "DF17 ICAO:A18C04 | Callsign: SWA402  | Alt: 28,450 ft | Lat: 34.052 Lon: -118.243",
    ],
  },
  // HF 20m Band
  {
    id: "ft8-14074",
    label: "20m FT8 Cluster",
    freqMHz: 14.074,
    bandwidthKHz: 2.6,
    powerDbm: -57,
    modulation: "FT8_8FSK",
    recommendedMode: "USB",
    dutyCycle: 0.88,
    description: "Synchronized 15-second 8-FSK weak-signal digital mode (50 Hz tone spacing).",
    decodedSamples: [
      "190515 -08  0.2 1142 ~  CQ K6AIR DM04",
      "190515 -12  0.4 1685 ~  W1AW JA1XYZ -11",
      "190515 -04  0.1 2110 ~  DL3MGB K9VHF R-06",
    ],
  },
  {
    id: "cw-14062",
    label: "20m CW Beacon",
    freqMHz: 14.062,
    bandwidthKHz: 0.5,
    powerDbm: -66,
    modulation: "CW_MORSE",
    recommendedMode: "CW",
    dutyCycle: 0.5,
    description: "Narrowband A1A On-Off Keyed Morse beacon at 22 WPM.",
    decodedSamples: [
      "CW 22 WPM: CQ CQ DE N6BKN N6BKN/B DM13 599 K",
    ],
  },
  {
    id: "usb-14150",
    label: "20m SSB DX Voice",
    freqMHz: 14.15,
    bandwidthKHz: 2.8,
    powerDbm: -63,
    modulation: "USB_VOICE",
    recommendedMode: "USB",
    dutyCycle: 0.85,
    description: "Single-sideband suppressed-carrier HF voice communication.",
    decodedSamples: [
      "USB Audio Envelope Active | Peak-to-Avg: 9.4 dB | Carrier Suppressed -48 dB",
    ],
  },
  // Marine VHF
  {
    id: "marine-1568",
    label: "Marine Ch 16 Calling",
    freqMHz: 156.8,
    bandwidthKHz: 12.5,
    powerDbm: -53,
    modulation: "NFM_VOICE",
    recommendedMode: "NFM",
    dutyCycle: 0.82,
    description: "International maritime distress & hailing channel (156.800 MHz, ±5 kHz dev).",
    decodedSamples: [
      "USCG Sector Los Angeles: 'Pan-Pan, all stations, monitor Ch 22A for notice to mariners'",
    ],
  },
  {
    id: "ais-156875",
    label: "Coastal Weather WX",
    freqMHz: 156.875,
    bandwidthKHz: 12.5,
    powerDbm: -67,
    modulation: "NFM_VOICE",
    recommendedMode: "NFM",
    dutyCycle: 1.0,
    description: "Continuous VHF maritime weather NFM broadcast.",
    decodedSamples: [
      "Coastal Waters Forecast: NW Swell 4 to 6 ft at 11 sec, W winds 15 kt",
    ],
  },
];

// Deterministic PRNG (Mulberry32) so tests and snapshots are reproducible when seeded
function mulberry32(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SynthOptions {
  centerFreqMHz: number;
  spanKHz: number;
  fftSize: number;
  timeSec: number;
  noiseFloorLinear?: number;
  qrmEnabled?: boolean;
  seed?: number;
}

/**
 * Synthesizes complex I/Q baseband frames containing all in-band RF emitters,
 * thermal Gaussian noise, optional QRM interference, and realistic modulation shapes.
 */
export function synthesizeIqFrame(opts: SynthOptions): {
  iqRe: Float32Array;
  iqIm: Float32Array;
  activeEmitters: RfEmitter[];
} {
  const {
    centerFreqMHz,
    spanKHz,
    fftSize,
    timeSec,
    noiseFloorLinear = 0.0008,
    qrmEnabled = false,
    seed,
  } = opts;

  const iqRe = new Float32Array(fftSize);
  const iqIm = new Float32Array(fftSize);
  const rand = seed !== undefined ? mulberry32(seed) : Math.random;

  // Box-Muller Gaussian thermal noise floor
  for (let i = 0; i < fftSize; i += 2) {
    const u1 = Math.max(1e-7, rand());
    const u2 = rand();
    const mag = noiseFloorLinear * Math.sqrt(-2 * Math.log(u1));
    const ang = 2 * Math.PI * u2;
    iqRe[i] = mag * Math.cos(ang);
    iqIm[i] = mag * Math.sin(ang);
    if (i + 1 < fftSize) {
      iqRe[i + 1] = mag * Math.sin(ang * 1.3);
      iqIm[i + 1] = mag * Math.cos(ang * 1.3);
    }
  }

  const halfSpanMHz = spanKHz / 2000;
  const activeEmitters = RF_EMITTERS.filter(
    (e) =>
      e.freqMHz >= centerFreqMHz - halfSpanMHz * 1.1 &&
      e.freqMHz <= centerFreqMHz + halfSpanMHz * 1.1,
  );

  // Inject each emitter with modulation-accurate complex baseband structure
  for (const em of activeEmitters) {
    const offsetKHz = (em.freqMHz - centerFreqMHz) * 1000;
    const normFreq = offsetKHz / spanKHz; // [-0.5 .. 0.5] cycles per sample
    // Convert dBm (-105 floor -> ~0.0008, -42 strong -> ~0.12)
    const ampBase = Math.pow(10, (em.powerDbm + 40) / 20) * 0.14;
    // Duty cycle burst simulation
    const burstPhase = (timeSec * 1.7 + em.freqMHz) % 1;
    const burstActive = em.dutyCycle >= 0.99 || burstPhase <= em.dutyCycle;
    const amp = burstActive ? ampBase : ampBase * 0.08;

    const bwNorm = Math.max(0.0005, em.bandwidthKHz / spanKHz);

    for (let n = 0; n < fftSize; n++) {
      const tNorm = n / fftSize;
      const tTotal = timeSec + n / (spanKHz * 1000);
      let phaseOffset = 0;
      let env = amp;

      switch (em.modulation) {
        case "WFM_STEREO": {
          // Wide FM deviation with audio + 19 kHz pilot spectral shape
          const modSig =
            0.55 * Math.sin(2 * Math.PI * 3.1 * tNorm + timeSec * 12) +
            0.3 * Math.sin(2 * Math.PI * 7.7 * tNorm + timeSec * 19) +
            0.15 * Math.sin(2 * Math.PI * 19.0 * tNorm);
          phaseOffset = bwNorm * 160 * modSig;
          break;
        }
        case "NFM_VOICE":
        case "NFM_APRS": {
          const dev =
            0.7 * Math.sin(2 * Math.PI * 4.2 * tNorm + timeSec * 15) +
            0.3 * Math.cos(2 * Math.PI * 11.3 * tNorm);
          phaseOffset = bwNorm * 70 * dev;
          break;
        }
        case "AM_VOICE": {
          // Strong central carrier + symmetric AM voice sidebands
          const audio =
            0.42 * Math.sin(2 * Math.PI * 5.0 * tNorm + timeSec * 9) +
            0.25 * Math.sin(2 * Math.PI * 9.0 * tNorm + timeSec * 14);
          env = amp * (0.65 + audio);
          phaseOffset = 0;
          break;
        }
        case "APT_CARRIER": {
          const sub = Math.sin(2 * Math.PI * 12 * tNorm + timeSec * 20);
          phaseOffset = bwNorm * 55 * sub;
          break;
        }
        case "USB_VOICE": {
          // Suppressed carrier, single upper sideband energy
          const usb1 = 2 * Math.PI * (normFreq + bwNorm * 0.35) * n + timeSec * 11;
          const usb2 = 2 * Math.PI * (normFreq + bwNorm * 0.65) * n + timeSec * 17;
          const modEnv = 0.5 + 0.5 * Math.sin(2 * Math.PI * 2.5 * tNorm + timeSec * 8);
          iqRe[n] += amp * modEnv * (0.6 * Math.cos(usb1) + 0.4 * Math.cos(usb2));
          iqIm[n] += amp * modEnv * (0.6 * Math.sin(usb1) + 0.4 * Math.sin(usb2));
          continue;
        }
        case "FT8_8FSK": {
          // Multi-operator 8-FSK signals clustered across 2.5 kHz USB subband
          const tones = [0.15, 0.32, 0.51, 0.72, 0.88];
          for (let k = 0; k < tones.length; k++) {
            const sym = Math.floor(timeSec * 6.25 + k * 2.3) % 8;
            const toneShift = (tones[k] + sym * 0.015) * bwNorm;
            const ph = 2 * Math.PI * (normFreq + toneShift) * n + k;
            iqRe[n] += (amp * 0.42) * Math.cos(ph);
            iqIm[n] += (amp * 0.42) * Math.sin(ph);
          }
          continue;
        }
        case "CW_MORSE": {
          // On-Off Keyed narrow carrier
          const dit = Math.floor(timeSec * 9 + n / (fftSize * 0.35)) % 4;
          env = dit === 0 || dit === 2 ? amp : amp * 0.02;
          phaseOffset = 0;
          break;
        }
        case "LORA_CSS": {
          // Linear Up-Chirp Spread Spectrum across bandwidth
          const chirpProgress = (tNorm * 4 + timeSec * 2.2) % 1;
          const fInst = (chirpProgress - 0.5) * bwNorm;
          const ph = 2 * Math.PI * (normFreq * n + fInst * n * 0.5);
          iqRe[n] += amp * 0.85 * Math.cos(ph);
          iqIm[n] += amp * 0.85 * Math.sin(ph);
          continue;
        }
        case "FSK_TELEMETRY": {
          const bit = Math.sin(2 * Math.PI * 16 * tNorm + timeSec * 24) >= 0 ? 1 : -1;
          phaseOffset = bit * bwNorm * 26 * n * 0.04;
          break;
        }
        case "ADSB_PPM": {
          // Pulsed wideband PPM packet bursts
          const pulse = Math.sin(2 * Math.PI * 18 * tNorm + timeSec * 31) > 0.2 ? 1.4 : 0.05;
          env = amp * pulse;
          phaseOffset = bwNorm * 22 * Math.sin(2 * Math.PI * 29 * tNorm);
          break;
        }
        case "INTERFERER_SPUR": {
          // Broadband drifting harmonic spur
          const drift = Math.sin(timeSec * 0.9) * bwNorm * 0.15;
          const ph = 2 * Math.PI * (normFreq + drift) * n + bwNorm * 35 * Math.sin(2 * Math.PI * 21 * tNorm);
          iqRe[n] += amp * 0.9 * Math.cos(ph);
          iqIm[n] += amp * 0.9 * Math.sin(ph);
          continue;
        }
      }

      const carrierPhase = 2 * Math.PI * normFreq * n + phaseOffset + tTotal * 0.001;
      iqRe[n] += env * Math.cos(carrierPhase);
      iqIm[n] += env * Math.sin(carrierPhase);
    }
  }

  // Optional simulated adjacent-channel QRM / broadband noise burst
  if (qrmEnabled) {
    const qrmFreq = 0.07 + 0.02 * Math.sin(timeSec * 1.4);
    for (let n = 0; n < fftSize; n++) {
      const ph = 2 * Math.PI * qrmFreq * n + 14 * Math.sin((2 * Math.PI * 33 * n) / fftSize);
      iqRe[n] += 0.075 * Math.cos(ph);
      iqIm[n] += 0.075 * Math.sin(ph);
    }
  }

  return { iqRe, iqIm, activeEmitters };
}

/**
 * Finds the closest active emitter within passband to provide realistic protocol decoder frames.
 */
export function findTunedEmitter(
  vfoFreqMHz: number,
  bandwidthKHz: number,
): RfEmitter | null {
  let best: RfEmitter | null = null;
  let bestDistKHz = Infinity;
  for (const em of RF_EMITTERS) {
    const distKHz = Math.abs(em.freqMHz - vfoFreqMHz) * 1000;
    const captureRadiusKHz = Math.max(12, (em.bandwidthKHz + bandwidthKHz) * 0.55);
    if (distKHz <= captureRadiusKHz && distKHz < bestDistKHz) {
      bestDistKHz = distKHz;
      best = em;
    }
  }
  return best;
}
