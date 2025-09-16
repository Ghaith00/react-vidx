export function secondsToFrames(s: number, fps: number) {
  return Math.max(0, Math.floor(s * fps + 1e-4));
}
export function framesToSeconds(frames: number, fps: number) {
  return frames / fps;
}
export function clamp(n: number, min: number, max: number) {
  return Math.max(min, Math.min(max, n));
}
