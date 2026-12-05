'use client';

const LOOKS = [
  { letter: 'ก', cls: 'bg-hz-flood text-white' },
  { letter: 'ข', cls: 'bg-accent text-ink' },
  { letter: 'ค', cls: 'bg-hz-quake text-white' },
  { letter: 'ง', cls: 'bg-alert text-white' },
];

export const letterOf = (i: number) => LOOKS[i]?.letter ?? '';

/**
 * The four big answer buttons, lettered ก ข ค ง like a Thai exam paper. Once `picked` is set the right
 * one keeps its colour and the others go dark. They stay focusable so a keyboard user is not thrown back
 * to the top of the page.
 */
export function AnswerTiles({
  choices,
  answer,
  picked,
  onPick,
  className = '',
}: {
  choices: string[];
  answer: number;
  /** `null` while waiting for an answer; -1 when time ran out. */
  picked: number | null;
  onPick: (i: number) => void;
  className?: string;
}) {
  const told = picked !== null;
  return (
    <div className={`grid grid-cols-2 ${className}`}>
      {choices.map((text, i) => {
        const look = LOOKS[i];
        const right = told && i === answer;
        const wrong = told && i === picked && !right;
        return (
          <button
            key={text}
            type="button"
            aria-disabled={told}
            onClick={() => !told && onPick(i)}
            className={`flex min-h-[104px] items-center gap-3 px-3 py-2.5 text-left font-display transition-colors duration-200 focus-visible:outline-4 focus-visible:outline-white focus-visible:-outline-offset-8 md:gap-6 md:px-8 xl:px-12 ${
              told ? 'cursor-default' : 'cursor-pointer hover:brightness-110 active:brightness-90'
            } ${told && !right ? 'bg-[#2C3836] text-[#D9D2C4]' : look?.cls}`}
          >
            <span className="font-bold text-[36px] leading-[1.3] md:text-[60px]">{look?.letter}</span>
            <span className="font-semibold text-[17px] leading-snug md:text-[24px] xl:text-[28px]">{text}</span>
            {(right || wrong) && (
              <svg
                viewBox="0 0 24 24"
                role="img"
                aria-label={right ? 'ข้อที่ถูก' : 'ข้อที่คุณเลือก ยังไม่ถูก'}
                className="jlp-in ml-auto size-7 flex-none md:size-9"
                fill="none"
                stroke="currentColor"
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={right ? 'M4 12.5l5.5 5.5L20 6.5' : 'M6 6l12 12M18 6L6 18'} />
              </svg>
            )}
          </button>
        );
      })}
    </div>
  );
}
