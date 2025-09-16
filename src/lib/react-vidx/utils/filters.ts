import type { Filters } from "../types";

export const defaultFilters: Filters = {
  brightness: 1,
  contrast: 1,
  saturation: 1,
  hue: 0,
  blur: 0,
};

export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}

export function filtersToCss(f: Filters) {
  return [
    `brightness(${clamp(f.brightness, 0, 2)})`,
    `contrast(${clamp(f.contrast, 0, 2)})`,
    `saturate(${clamp(f.saturation, 0, 2)})`,
    `hue-rotate(${clamp(f.hue, -180, 180)}deg)`,
    `blur(${clamp(f.blur, 0, 10)}px)`,
  ].join(" ");
}
