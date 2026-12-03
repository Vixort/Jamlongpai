/** Plain text: no control characters, at most one blank line in a row. */
export function cleanText(v: FormDataEntryValue | null, max: number) {
  return (
    String(v ?? '')
      // biome-ignore lint/suspicious/noControlCharactersInRegex: removing them is the point
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
      .replace(/\r\n?/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim()
      .slice(0, max + 1)
  );
}
