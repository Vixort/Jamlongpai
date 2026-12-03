/** How each hazard type is labelled and coloured in lists (on dark and light backgrounds alike). */
export const hazardLook: Record<string, { kind: string; dot: string; ink: string }> = {
  flood: { kind: 'น้ำท่วม', dot: '#5AA2E0', ink: '#8EC3F0' },
  quake: { kind: 'แผ่นดินไหว', dot: '#A98BD6', ink: '#C4B1E6' },
  fire: { kind: 'ไฟไหม้อาคาร', dot: '#E2703F', ink: '#F2A57E' },
  wildfire: { kind: 'ไฟป่า', dot: '#C2622D', ink: '#E9A27A' },
  pm25: { kind: 'ฝุ่น PM2.5', dot: '#A89F92', ink: '#D6CFC4' },
  landslide: { kind: 'ดินถล่ม', dot: '#9C7A4E', ink: '#D2B48A' },
  tsunami: { kind: 'สึนามิ', dot: '#3F8FB8', ink: '#8CC4E0' },
  storm: { kind: 'พายุ', dot: '#5E9E94', ink: '#9FD0C7' },
  accident: { kind: 'อุบัติเหตุ', dot: '#D4A72C', ink: '#EBCB72' },
};
export const look = (hazard: string) => hazardLook[hazard] ?? { kind: 'ภัยอื่นๆ', dot: '#A89F92', ink: '#D6CFC4' };

/** A real event as a card shows it (the home page and the menu). */
export type HazardEvent = {
  slug: string;
  hazard: string;
  kind: string;
  dot: string;
  ink: string;
  year: string;
  title: string;
  desc: string;
  source: string;
};
