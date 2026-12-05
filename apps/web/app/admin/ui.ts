/** Class names the admin pages share. */
export const btn =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-full px-4.5 font-semibold text-[14.5px] no-underline disabled:cursor-not-allowed disabled:opacity-45';
export const primaryBtn = `${btn} bg-primary text-white hover:bg-primary-strong`;
export const quietBtn = `${btn} border border-line bg-white text-ink hover:bg-paper`;
export const dangerBtn = `${btn} border border-alert bg-white text-[#B3391F] hover:bg-alert-tint`;
export const input =
  'min-h-11 w-full rounded-[12px] border border-line bg-white px-3 py-2 text-[14.5px] outline-none focus-visible:border-primary aria-[invalid]:border-alert';
export const tab = (on: boolean) =>
  `flex min-h-10 items-center whitespace-nowrap rounded-full px-4 text-[14px] no-underline ${
    on ? 'bg-ink font-semibold text-white' : 'border border-line bg-white text-ink hover:border-ink-2'
  }`;
export const card = 'rounded-2xl border border-line bg-surface';
export const th = 'whitespace-nowrap border-line border-b px-4 py-2.5 text-left font-semibold text-[13px] text-ink-2';
export const td = 'border-[#ECE4D6] border-b px-4 py-3 align-middle';
export const chip = 'inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 font-semibold text-[12.5px]';
export const TONE = {
  green: 'bg-[#DCEFE0] text-[#1E5A2E]',
  amber: 'bg-[#FCE9C8] text-[#7A4D0B]',
  grey: 'bg-[#ECE4D6] text-[#5F5A52]',
  red: 'bg-[#FCEBE4] text-[#9A2B16]',
  blue: 'bg-[#E3ECF7] text-[#1F4F86]',
} as const;
