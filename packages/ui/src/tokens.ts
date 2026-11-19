/**
 * Design tokens from the "ระบบดีไซน์" artboard on the design canvas.
 * Keep this file and tokens.css in sync.
 */
export const color = {
  paper: '#F5F3EE',
  surface: '#FFFFFF',
  surfaceMuted: '#FBFAF7',
  ink: '#17202A',
  ink2: '#4A5561',
  inkBody: '#3B4652',
  line: '#D9D5CC',
  primary: '#1D4F7C',
  primaryStrong: '#123553',
  primaryTint: '#E3ECF4',
  alert: '#C2510F',
  alertTint: '#FFF4EA',
} as const;

/** Data colours, one per hazard. Never use these for UI chrome. */
export const hazardColor = {
  flood: '#1F6FB2',
  fire: '#C2410C',
  quake: '#6D4C9A',
  pm25: '#6B747D',
  accident: '#B7791F',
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
