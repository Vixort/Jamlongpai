import { type Photo, photos } from '../../_lib/photos';
import type { GameId } from './room';

/** The games played on a big screen with phones as controllers. A new one is added here. */
export interface PartyGame {
  id: GameId;
  name: string;
  blurb: string;
  /** Opens a new room on the big screen. */
  host: string;
  cover: Photo;
}

export const PARTY_GAMES: Record<GameId, PartyGame> = {
  flood: {
    id: 'flood',
    name: 'น้ำมา!',
    blurb: 'วิ่งหนีคลื่น ป่วนเพื่อนด้วยของบนพื้น แล้วอุ้มคนแก่ไปโยนขึ้นรถกู้ภัย',
    host: '/flood',
    cover: photos.floodSandbag,
  },
  evac: {
    id: 'evac',
    name: 'ศูนย์อพยพป่วน!',
    blurb: 'สองทีมแข่งจัดถุงยังชีพให้ผู้อพยพ ระหว่างหลังคารั่ว ไฟดับ และอีกทีมที่แอบมาฉกของ',
    host: '/evac',
    cover: photos.floodShelter,
  },
  rally: {
    id: 'rally',
    name: 'ซิ่งกู้ภัย!',
    blurb: 'ทีมละ 2 คน คนหนึ่งซิ่งเรือกู้ภัย อีกคนโยนห่วงช่วยคุณยายบนหลังคา แข่งกันไปให้ถึงศูนย์อพยพ',
    host: '/rally',
    cover: photos.floodStreet,
  },
};

const list = Object.values(PARTY_GAMES);
/** Where "เลือกเกมแล้วเปิดบนจอใหญ่" goes: straight to the game while there is only one. */
export const hostHref = list.length === 1 && list[0] ? list[0].host : '/learn#party-games';
