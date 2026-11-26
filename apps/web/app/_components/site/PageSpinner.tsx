/** Shown while a page's data loads. */
export function PageSpinner() {
  return (
    <div role="status" className="flex flex-1 items-center justify-center gap-3 py-24 text-ink-2">
      <span className="size-5 animate-spin rounded-full border-2 border-line border-t-primary" />
      กำลังโหลด…
    </div>
  );
}
