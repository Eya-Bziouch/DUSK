import { ChartColumn, Table2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { IconButton } from '../components/ui';

interface Props {
  title: string;
  /** The same numbers as text. The first cell of each row is its name. */
  table: { head: string[]; rows: string[][] };
  children: ReactNode;
  legend?: ReactNode;
}

/** A chart that can also be read as a table. */
export function ChartCard({ title, table, legend, children }: Props) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section aria-label={title} className="min-w-0 rounded-3xl bg-card px-6 py-5">
      <header className="flex items-center justify-between gap-3">
        <h2 className="font-display text-xl">{title}</h2>
        <IconButton label={asTable ? 'Show as a chart' : 'Show as a table'} onClick={() => setAsTable(!asTable)}>
          {asTable ? <ChartColumn size={17} /> : <Table2 size={17} />}
        </IconButton>
      </header>
      {asTable ? (
        <div className="mt-2 max-h-72 overflow-auto">
          <table className="digits w-full text-left text-sm">
            <thead className="sticky top-0 bg-card text-muted">
              <tr>{table.head.map((h, i) => <th key={i} className={`py-1.5 pr-4 font-normal ${i ? 'text-right' : ''}`}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {table.rows.map((row, r) => (
                <tr key={r} className="border-t border-raised">
                  {row.map((cell, i) => i === 0
                    ? <th key={i} scope="row" className="py-1.5 pr-4 font-normal whitespace-nowrap">{cell}</th>
                    : <td key={i} className="py-1.5 pr-4 text-right whitespace-nowrap">{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          {legend}
          <div className="mt-3">{children}</div>
        </>
      )}
    </section>
  );
}
