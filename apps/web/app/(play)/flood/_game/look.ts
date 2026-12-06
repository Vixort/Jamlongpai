/** How a player's character looks. The same shape travels from the phone to the big screen. */
export interface Look {
  skin: string;
  hairStyle: 'round' | 'spiky' | 'long' | 'bun';
  hair: string;
  shirt: string;
  pants: string;
  hat: 'none' | 'cap' | 'helmet';
  hatColor: string;
  vest: boolean;
}

export const SKINS = ['#f6d3b3', '#e8b48a', '#c68a5a', '#8d5a3b'];
export const HAIRS = ['#1d1b18', '#2b2622', '#6b3e1f', '#a0522d', '#c9c0b2'];
export const SHIRTS = ['#0f5c55', '#e89b2d', '#c8432b', '#d6457f', '#6d4c9a', '#2f6b2a', '#1f6fb2', '#fbf8f2'];
export const PANTS = ['#3a4a6b', '#2f3a47', '#2b2622', '#6b4a2f'];
export const HAT_COLORS = ['#c8432b', '#1f6fb2', '#e89b2d', '#2f6b2a'];
export const HAIR_STYLES: { id: Look['hairStyle']; label: string }[] = [
  { id: 'round', label: 'สั้น' },
  { id: 'spiky', label: 'ตั้ง' },
  { id: 'long', label: 'ยาว' },
  { id: 'bun', label: 'มวย' },
];
export const HATS: { id: Look['hat']; label: string }[] = [
  { id: 'none', label: 'ไม่ใส่' },
  { id: 'cap', label: 'แก๊ป' },
  { id: 'helmet', label: 'หมวกนิรภัย' },
];

const pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)] as T;

export function randomLook(): Look {
  return {
    skin: pick(SKINS),
    hairStyle: pick(HAIR_STYLES).id,
    hair: pick(HAIRS),
    shirt: pick(SHIRTS),
    pants: pick(PANTS),
    hat: pick(HATS).id,
    hatColor: pick(HAT_COLORS),
    vest: Math.random() < 0.3,
  };
}

const hex = /^#[0-9a-f]{6}$/i;
/** A look that came over the network: anything odd falls back to a safe value. */
export function cleanLook(v: unknown): Look {
  const o = (v && typeof v === 'object' ? v : {}) as Record<string, unknown>;
  const color = (x: unknown, d: string) => (typeof x === 'string' && hex.test(x) ? x : d);
  const one = <T extends string>(x: unknown, ok: readonly T[], d: T): T => (ok.includes(x as T) ? (x as T) : d);
  return {
    skin: color(o.skin, '#e8b48a'),
    hairStyle: one(o.hairStyle, ['round', 'spiky', 'long', 'bun'], 'round'),
    hair: color(o.hair, '#2b2622'),
    shirt: color(o.shirt, '#0f5c55'),
    pants: color(o.pants, '#3a4a6b'),
    hat: one(o.hat, ['none', 'cap', 'helmet'], 'none'),
    hatColor: color(o.hatColor, '#c8432b'),
    vest: o.vest === true,
  };
}

export function cleanName(v: unknown): string {
  const s =
    typeof v === 'string'
      ? [...v]
          .filter((ch) => ch.charCodeAt(0) >= 32 && ch !== '<' && ch !== '>')
          .join('')
          .trim()
      : '';
  return [...s].slice(0, 10).join('') || 'ผู้เล่น';
}

/** One colour per player on the big screen, bright against the grey sky and the blue water and far apart from each other. */
export const PLAYER_COLORS = ['#ff4d4d', '#ffd23f', '#3ddc84', '#33c8ff', '#c77dff', '#ff8c1a', '#ff6fb5', '#f4f1ea'];
