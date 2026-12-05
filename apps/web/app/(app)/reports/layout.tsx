import { hand } from '../../_components/reports/hand';

export default function ReportsLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${hand.variable} flex flex-1 flex-col`}>{children}</div>;
}
