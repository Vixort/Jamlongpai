import { type Photo, photos } from '../../_lib/photos';

export interface Lesson {
  title: string;
  mins: string;
  /** Set once the lesson is written. */
  href?: string;
  photo: Photo;
  /** The simulator that goes with it. */
  sim?: { href: string; label: string };
}

/** Short lessons; the home page and `/learn` list them in this order. */
export const lessons: Lesson[] = [
  {
    title: 'ฝุ่น PM2.5 มาจากไหน และป้องกันตัวอย่างไรให้ได้ผล',
    mins: '5 นาที',
    href: '/learn/pm25',
    photo: photos.haze,
  },
  {
    title: 'ทำไมกรุงเทพฯ น้ำท่วมง่าย ทั้งที่มีท่อระบายน้ำ',
    mins: '5 นาที',
    photo: photos.floodStreet,
    sim: { href: '/simulate/dindaeng-ratchathewi', label: 'ลองจำลองน้ำท่วม' },
  },
  {
    title: 'ไฟป่าลามเร็วขึ้นเมื่อขึ้นเนินจริงไหม',
    mins: '4 นาที',
    photo: photos.wildfire,
    sim: { href: '/simulate/doi-suthep/wildfire', label: 'ลองจำลองไฟป่า' },
  },
  {
    title: 'อยู่ตึกสูงตอนแผ่นดินไหว ควรทำอะไรก่อน',
    mins: '6 นาที',
    photo: photos.quakeEvacuate,
    sim: { href: '/simulate/pathumwan-siam/quake', label: 'ลองจำลองแผ่นดินไหว' },
  },
];
