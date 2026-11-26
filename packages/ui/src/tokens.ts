/**
 * Design tokens from the "ระบบดีไซน์" artboard on the design canvas.
 * Keep this file and tokens.css in sync.
 */
export const color = {
  paper: '#F2ECE1',
  surface: '#FBF8F2',
  surfaceMuted: '#F7F2E9',
  ink: '#1D1B18',
  ink2: '#5A534A',
  inkBody: '#3E3932',
  line: '#DDD3C3',
  primary: '#0F5C55',
  primaryStrong: '#0a403b',
  primaryTint: '#DCEBE6',
  alert: '#C8432B',
  accent: '#E89B2D',
  alertTint: '#FCEBE4',
} as const;

/** Data colours, one per hazard. Never use these for UI chrome. */
export const hazardColor = {
  flood: '#1F6FB2',
  fire: '#C2410C',
  quake: '#6D4C9A',
  pm25: '#6B747D',
  accident: '#B7791F',
  wildfire: '#9A3412',
  tsunami: '#0E7490',
} as const;

/** Water depth ramp. Breakpoints in centimetres; 30 cm is where a sedan can no longer pass. */
export const waterDepth = [
  { minCm: 10, color: '#CFE3F3' },
  { minCm: 30, color: '#8DBBE0' },
  { minCm: 50, color: '#4B8CC4' },
  { minCm: 100, color: '#1F5A92' },
] as const;

export type HazardId = keyof typeof hazardColor;

export function depthColor(cm: number): string | null {
  let out: string | null = null;
  for (const step of waterDepth) if (cm >= step.minCm) out = step.color;
  return out;
}
