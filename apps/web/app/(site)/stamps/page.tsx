import type { Metadata } from 'next';
import { PhotoCredit } from '../../_components/PhotoCredit';
import { STAMPS } from '../../_lib/games';
import { photos } from '../../_lib/photos';
import { StampBag } from './StampBag';

export const metadata: Metadata = {
  title: 'กระเป๋าแสตมป์ · จำลองภัย',
  description: 'แสตมป์ที่เก็บได้จากเกมและฉากซ้อมรับมือภัย แยกตามภัย เล่นจบเกมไหนได้ดวงของเกมนั้น',
};

const stamps = STAMPS.map((s) => ({ ...s, photo: photos[s.photo] }));

export default function StampsPage() {
  return (
    <>
      <StampBag stamps={stamps} />
      <ul className="flex flex-wrap gap-x-5 gap-y-1 px-[18px] py-5 text-[13px] text-ink-2">
        {stamps.map((s) => (
          <li key={s.id}>
            {s.name} <PhotoCredit photo={s.photo} className="text-inherit" />
          </li>
        ))}
      </ul>
    </>
  );
}
