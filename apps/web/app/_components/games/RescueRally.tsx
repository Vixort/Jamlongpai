/**
 * The covers of ซิ่งกู้ภัย!, rendered in Blender from the game's own models by scripts/rally-cover.py:
 * `main` for the game, `flood` and `fire` for its two courses. Made for this site; nothing to credit.
 */
const COVERS = {
  main: 'ภาพเกมซิ่งกู้ภัย: เรือกู้ภัยดริฟต์ผ่านประตูวัดในหมู่บ้านน้ำท่วม คนบนเรือโยนห่วงให้คุณยายที่โบกมือบนกำแพงวัด มีอีกเรือไล่ตามมา',
  flood: 'ภาพด่านน้ำท่วม: เรือกู้ภัยสี่ลำแข่งกันฝ่าตลาดน้ำ มีโคมแดงห้อยข้ามคลองและเมืองอยู่ไกลๆ',
  fire: 'ภาพด่านไฟลาม: รถกระบะกู้ภัยขับฝ่าฝุ่นและควันไฟในสวนยางที่กำลังไหม้',
};

export function RescueRally({
  className = '',
  variant = 'main',
}: {
  className?: string;
  variant?: keyof typeof COVERS;
}) {
  return (
    // biome-ignore lint/performance/noImgElement: fixed pictures from public/, already sized for the cards
    <img
      src={`/games/rally/cover-${variant}.jpg`}
      alt={COVERS[variant]}
      width={1600}
      height={900}
      className={className}
    />
  );
}
