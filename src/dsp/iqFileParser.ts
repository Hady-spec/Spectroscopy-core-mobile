export interface LoadedIqRecording {
  fileName: string;
  sampleRateHz: number;
  iqRe: Float32Array;
  iqIm: Float32Array;
  totalSamples: number;
}

/**
 * Parses an uploaded .wav (stereo I/Q PCM16) or .cu8 / .iq (unsigned 8-bit RTL-SDR I/Q)
 * file into normalized [-1, 1] Float32 I/Q arrays.
 */
export function parseIqBuffer(fileName: string, buffer: ArrayBuffer): LoadedIqRecording {
  const bytes = new Uint8Array(buffer);
  const lower = fileName.toLowerCase();

  // Check RIFF/WAVE header
  if (
    bytes.length > 44 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46
  ) {
    const view = new DataView(buffer);
    const channels = view.getUint16(22, true);
    const sampleRateHz = view.getUint32(24, true) || 2400000;
    const bitsPerSample = view.getUint16(34, true) || 16;

    // Locate 'data' chunk
    let offset = 12;
    let dataOffset = 44;
    let dataSize = bytes.length - 44;
    while (offset + 8 < bytes.length) {
      const id =
        String.fromCharCode(bytes[offset]) +
        String.fromCharCode(bytes[offset + 1]) +
        String.fromCharCode(bytes[offset + 2]) +
        String.fromCharCode(bytes[offset + 3]);
      const chunkSize = view.getUint32(offset + 4, true);
      if (id === "data") {
        dataOffset = offset + 8;
        dataSize = Math.min(chunkSize, bytes.length - dataOffset);
        break;
      }
      offset += 8 + chunkSize;
    }

    if (bitsPerSample === 16 && channels >= 2) {
      const frameBytes = channels * 2;
      const totalSamples = Math.floor(dataSize / frameBytes);
      const iqRe = new Float32Array(totalSamples);
      const iqIm = new Float32Array(totalSamples);
      for (let i = 0; i < totalSamples; i++) {
        const pos = dataOffset + i * frameBytes;
        iqRe[i] = view.getInt16(pos, true) / 32768;
        iqIm[i] = view.getInt16(pos + 2, true) / 32768;
      }
      return { fileName, sampleRateHz, iqRe, iqIm, totalSamples };
    }
  }

  // Fallback: Raw unsigned 8-bit I/Q (.cu8 / .iq) or float32 (.cf32)
  if (lower.endsWith(".cf32") || lower.endsWith(".fc32")) {
    const view = new DataView(buffer);
    const totalSamples = Math.floor(bytes.length / 8);
    const iqRe = new Float32Array(totalSamples);
    const iqIm = new Float32Array(totalSamples);
    for (let i = 0; i < totalSamples; i++) {
      iqRe[i] = view.getFloat32(i * 8, true);
      iqIm[i] = view.getFloat32(i * 8 + 4, true);
    }
    return { fileName, sampleRateHz: 2400000, iqRe, iqIm, totalSamples };
  }

  const totalSamples = Math.floor(bytes.length / 2);
  const iqRe = new Float32Array(totalSamples);
  const iqIm = new Float32Array(totalSamples);
  for (let i = 0; i < totalSamples; i++) {
    iqRe[i] = (bytes[i * 2] - 127.5) / 127.5;
    iqIm[i] = (bytes[i * 2 + 1] - 127.5) / 127.5;
  }

  return { fileName, sampleRateHz: 2400000, iqRe, iqIm, totalSamples };
}
