/**
 * Save the current setup, change things, and see the two side by side at the same moment:
 * the saved one also becomes the dashed line in the chart.
 */
export function ComparePanel({
  saved,
  disabled,
  onSave,
  onClear,
  rows,
}: {
  /** Description of the saved setup, or null when nothing is saved. */
  saved: string | null;
  /** During a mission the chart compares against the mission's storm instead. */
  disabled: boolean;
  onSave: () => void;
  onClear: () => void;
  /** Numbers now and for the saved setup at the same moment; null while it computes. */
  rows: { label: string; unit: string; now: number; was: number; digits?: number }[] | null;
}) {
  if (disabled) return null;
  return (
    <div className="flex flex-col gap-3 rounded-[20px] border border-line bg-surface p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-[18px]">เทียบสองแบบ</h3>
          <p className="text-ink-2 text-sm">
            {saved ? (
              <>
                บันทึกไว้: <span className="text-ink">{saved}</span> · เส้นประในกราฟคือแบบที่บันทึก
              </>
            ) : (
              'บันทึกแบบนี้ไว้ แล้วลองเปลี่ยนค่า วางเครื่องมือ จะเห็นผลต่างกันตรงไหน'
            )}
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onSave}
            className="min-h-11 cursor-pointer rounded-full bg-primary px-4 font-semibold text-white hover:bg-primary-strong"
          >
            {saved ? 'บันทึกแบบนี้แทน' : 'บันทึกแบบนี้ไว้เทียบ'}
          </button>
          {saved && (
            <button
              type="button"
              onClick={onClear}
              className="min-h-11 cursor-pointer rounded-full border border-line bg-paper px-4 font-semibold text-ink-2 hover:text-ink"
            >
              เลิกเทียบ
            </button>
          )}
        </div>
      </div>
      {saved && (
        <table className="w-full text-left text-sm">
          <thead className="text-ink-2">
            <tr>
              <th className="py-1 font-normal">ณ เวลาเดียวกัน</th>
              <th className="py-1 text-right font-normal">แบบที่บันทึก</th>
              <th className="py-1 text-right font-normal">ตอนนี้</th>
              <th className="py-1 text-right font-normal">ต่างกัน</th>
            </tr>
          </thead>
          <tbody>
            {rows ? (
              rows.map((r) => {
                const d = r.digits ?? 0;
                // Rounded first, so a tiny difference reads as equal rather than "-0.0".
                const diff = Number((r.now - r.was).toFixed(d));
                const fmt = (v: number) => v.toFixed(d);
                return (
                  <tr key={r.label} className="border-line border-t">
                    <td className="py-2">{r.label}</td>
                    <td className="py-2 text-right font-mono">{fmt(r.was)}</td>
                    <td className="py-2 text-right font-mono font-semibold">{fmt(r.now)}</td>
                    <td
                      className={`py-2 text-right font-mono font-semibold ${
                        diff === 0 ? 'text-ink-2' : diff < 0 ? 'text-primary' : 'text-alert'
                      }`}
                    >
                      {diff === 0 ? 'เท่ากัน' : `${diff > 0 ? '+' : ''}${fmt(diff)} ${r.unit}`}
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr className="border-line border-t">
                <td colSpan={4} className="py-2 text-ink-2">
                  กำลังคำนวณแบบที่บันทึก…
                </td>
              </tr>
            )}
          </tbody>
        </table>
      )}
    </div>
  );
}
