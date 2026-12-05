/** How a report was passed on to an agency (`report_forwards.channel`). */
export const CHANNELS = {
  traffy: 'Traffy Fondue',
  phone: 'โทรศัพท์',
  email: 'อีเมล',
  letter: 'หนังสือ',
} as const;
export type Channel = keyof typeof CHANNELS;
export const CHANNEL_IDS = Object.keys(CHANNELS) as Channel[];
