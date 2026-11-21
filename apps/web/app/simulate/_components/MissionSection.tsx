import type { Mission, MissionResult } from '../_lib/missions';
import { missions } from '../_lib/missions';

/** Pick a challenge, see how many tools are left, and whether the goal was met. */
export function MissionSection({
  active,
  result,
  valid,
  used,
  onStart,
  onStop,
}: {
  active: Mission | null;
  result: MissionResult | null;
  /** False once the storm settings have been changed away from the mission's. */
  valid: boolean;
  used: number;
  onStart: (m: Mission) => void;
  onStop: () => void;
}) {
  return (
    <section aria-labelledby="mission-h" className="bg-surface px-4 pt-2 pb-10 md:px-8">
      <div className="mx-auto flex max-w-[1240px] flex-col gap-4">
        <header className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="mission-h" className="font-bold text-[22px] md:text-[26px]">
            ภารกิจ
          </h2>
          <p className="text-ink-2 text-sm">เลือกภารกิจ แล้วใช้เครื่องมือทางซ้ายของฉากเมืองให้ผ่านเป้าหมาย</p>
        </header>
        <div className="grid gap-3 md:grid-cols-2">
          {missions.map((m) => {
            const on = active?.id === m.id;
            return (
              <article
                key={m.id}
                className={`flex flex-col gap-2 rounded-[20px] border-2 p-4 ${on ? 'border-primary bg-primary-tint' : 'border-line bg-paper'}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold text-[18px]">{m.title}</h3>
                  <span className="whitespace-nowrap rounded-full bg-surface px-2.5 py-1 text-[13px] text-ink-2">
                    เครื่องมือ {on ? `${used}/` : ''}
                    {m.maxTools} ชิ้น
                  </span>
                </div>
                <p className="text-ink-2 text-sm">{m.brief}</p>
                {on && <p className="text-sm">เคล็ดลับ: {m.hint}</p>}
                {on && (
                  <p
                    aria-live="polite"
                    className={`rounded-[12px] px-3 py-2 font-semibold text-sm ${
                      !valid
                        ? 'bg-surface-muted text-ink-2'
                        : !result || result.pending
                          ? 'bg-[#E1EEF8] text-[#1F5A92]'
                          : result.passed
                            ? 'bg-primary text-white'
                            : 'bg-alert-tint text-alert'
                    }`}
                  >
                    {!valid
                      ? 'เปลี่ยนค่าฝนหรือท่อไปแล้ว ภารกิจนี้ไม่นับ กดเริ่มใหม่เพื่อเล่นต่อ'
                      : !result || result.pending
                        ? `เป้าหมาย: ${m.goal.text} · กำลังคำนวณ…`
                        : `${result.passed ? 'ผ่านแล้ว!' : 'ยังไม่ผ่าน'} ${result.detail}`}
                  </p>
                )}
                <div className="mt-auto flex gap-2">
                  <button
                    type="button"
                    onClick={() => onStart(m)}
                    className="min-h-11 cursor-pointer rounded-full bg-primary px-4 font-semibold text-white hover:bg-primary-strong"
                  >
                    {on ? 'เริ่มใหม่' : 'เริ่มภารกิจ'}
                  </button>
                  {on && (
                    <button
                      type="button"
                      onClick={onStop}
                      className="min-h-11 cursor-pointer rounded-full border border-line bg-surface px-4 font-semibold text-ink-2 hover:text-ink"
                    >
                      ออกจากภารกิจ
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
