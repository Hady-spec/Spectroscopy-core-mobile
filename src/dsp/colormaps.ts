import type { WaterfallColorMap } from "./types";

type RGB = [number, number, number];

const STOPS: Record<WaterfallColorMap, Array<{ t: number; rgb: RGB }>> = {
  "cyan-amber": [
    { t: 0.0, rgb: [7, 9, 14] },
    { t: 0.25, rgb: [12, 34, 64] },
    { t: 0.5, rgb: [6, 130, 168] },
    { t: 0.72, rgb: [34, 211, 238] },
    { t: 0.88, rgb: [245, 158, 11] },
    { t: 1.0, rgb: [254, 243, 199] },
  ],
  viridis: [
    { t: 0.0, rgb: [14, 7, 28] },
    { t: 0.25, rgb: [59, 82, 139] },
    { t: 0.5, rgb: [33, 145, 140] },
    { t: 0.75, rgb: [94, 201, 98] },
    { t: 1.0, rgb: [253, 231, 37] },
  ],
  inferno: [
    { t: 0.0, rgb: [6, 5, 14] },
    { t: 0.28, rgb: [87, 16, 110] },
    { t: 0.55, rgb: [188, 55, 84] },
    { t: 0.8, rgb: [249, 142, 9] },
    { t: 1.0, rgb: [252, 255, 164] },
  ],
  monochrome: [
    { t: 0.0, rgb: [7, 9, 14] },
    { t: 0.35, rgb: [30, 41, 59] },
    { t: 0.7, rgb: [148, 163, 184] },
    { t: 1.0, rgb: [248, 250, 252] },
  ],
};

const LUT_CACHE: Partial<Record<WaterfallColorMap, Uint8ClampedArray>> = {};

export function getColorLut(map: WaterfallColorMap): Uint8ClampedArray {
  const cached = LUT_CACHE[map];
  if (cached) return cached;

  const stops = STOPS[map];
  const lut = new Uint8ClampedArray(256 * 4);

  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let lo = stops[0];
    let hi = stops[stops.length - 1];
    for (let s = 0; s < stops.length - 1; s++) {
      if (t >= stops[s].t && t <= stops[s + 1].t) {
        lo = stops[s];
        hi = stops[s + 1];
        break;
      }
    }
    const span = hi.t - lo.t || 1;
    const f = Math.min(1, Math.max(0, (t - lo.t) / span));
    const idx = i * 4;
    lut[idx] = Math.round(lo.rgb[0] + (hi.rgb[0] - lo.rgb[0]) * f);
    lut[idx + 1] = Math.round(lo.rgb[1] + (hi.rgb[1] - lo.rgb[1]) * f);
    lut[idx + 2] = Math.round(lo.rgb[2] + (hi.rgb[2] - lo.rgb[2]) * f);
    lut[idx + 3] = 255;
  }

  LUT_CACHE[map] = lut;
  return lut;
}
