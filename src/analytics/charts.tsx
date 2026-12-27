import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { durationTicks, sum, type Bucket } from '../../shared/stats';
import { addDays, formatDuration } from '../../shared/time';
import { Dot } from '../components/ui';
import { ChartCard } from './ChartCard';
import { axisDuration, dayName } from './format';

/** A subject, or everything beyond the largest ones. */
export interface Series {
  id: number;
  name: string;
  color: string;
}

export const OTHER = -1;

const AXIS = { tick: { fill: 'var(--muted)', fontSize: 12 }, tickLine: false } as const;
const GRID = <CartesianGrid vertical={false} stroke="var(--raised)" />;
const HOVER = { fill: 'var(--raised)', opacity: 0.45 };

function Tip({ title, total, rows }: { title: string; total: number; rows: { name: string; color: string; ms: number }[] }) {
  return (
    <div className="max-w-64 rounded-xl border border-raised bg-bg px-3.5 py-2.5 text-sm">
      <p className="text-muted">{title}</p>
      <p className="digits font-semibold">{total > 0 ? formatDuration(total) : 'No study'}</p>
      {rows.map((r) => (
        <p key={r.name} className="mt-1 flex items-center gap-2">
          <span aria-hidden className="h-0.5 w-3 shrink-0 rounded-full" style={{ background: r.color }} />
          <span className="digits font-medium">{formatDuration(r.ms)}</span>
          <span className="truncate text-muted">{r.name}</span>
        </p>
      ))}
    </div>
  );
}

interface ShapeProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  fill?: string;
}

/** Rounded at the end of the bar, square on the axis, with a gap above the part below. */
function Piece({ x = 0, y = 0, width = 0, height = 0, fill, top, bottom }: ShapeProps & { top: boolean; bottom: boolean }) {
  const h = Math.max(height > 0 ? 1 : 0, height - (bottom ? 0 : 2));
  if (h <= 0) return null;
  const r = top ? Math.min(4, h, width / 2) : 0;
  return <path fill={fill} d={`M${x},${y + h}V${y + r}q0,${-r} ${r},${-r}H${x + width - r}q${r},0 ${r},${r}V${y + h}Z`} />;
}

export function DailyChart({ buckets, series }: { buckets: Bucket[]; series: Series[] }) {
  const shown = new Set(series.map((s) => s.id));
  const data = buckets.map((b) => {
    const parts = Object.fromEntries(series.map((s) => [s.id, b.totals.get(s.id) ?? 0])) as Record<number, number>;
    if (shown.has(OTHER)) parts[OTHER] = sum([...b.totals].filter(([id]) => !shown.has(id)).map(([, ms]) => ms));
    return { day: b.day, days: b.days, parts, total: sum(b.totals.values()) };
  });
  type Row = (typeof data)[number];
  const weekly = buckets.some((b) => b.days > 1);
  const label = (row: { day: string; days: number }) =>
    weekly ? `${dayName(row.day)} to ${dayName(addDays(row.day, row.days - 1))}` : dayName(row.day, { weekday: 'long', day: 'numeric', month: 'long' });
  const ticks = durationTicks(Math.max(0, ...data.map((d) => d.total)));
  const present = (row: Row) => series.filter((s) => row.parts[s.id]! > 0);

  return (
    <ChartCard
      title={weekly ? 'Time per week' : 'Time per day'}
      table={{
        head: [weekly ? 'Week' : 'Day', ...series.map((s) => s.name), ...(series.length > 1 ? ['Total'] : [])],
        rows: data.map((d) => [
          label(d),
          ...series.map((s) => (d.parts[s.id] ? formatDuration(d.parts[s.id]!) : '0')),
          ...(series.length > 1 ? [formatDuration(d.total)] : []),
        ]),
      }}
      legend={
        series.length > 1 && (
          <ul className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
            {series.map((s) => (
              <li key={s.id} className="flex min-w-0 items-center gap-1.5"><Dot color={s.color} className="rounded-[3px]!" /><span className="truncate">{s.name}</span></li>
            ))}
          </ul>
        )
      }
    >
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={data} margin={{ top: 6, right: 0, bottom: 0, left: 0 }} barCategoryGap="18%">
          {GRID}
          <XAxis dataKey="day" {...AXIS} axisLine={{ stroke: 'var(--raised)' }} minTickGap={24} tickFormatter={(d: string) => dayName(d)} />
          <YAxis {...AXIS} axisLine={false} width={58} ticks={ticks} domain={[0, ticks.at(-1)!]} tickFormatter={axisDuration} />
          <Tooltip
            cursor={HOVER}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as Row | undefined;
              if (!active || !row) return null;
              const rows = series.length > 1 ? present(row).map((s) => ({ ...s, ms: row.parts[s.id]! })).reverse() : [];
              return <Tip title={label(row)} total={row.total} rows={rows} />;
            }}
          />
          {series.map((s) => (
            <Bar
              key={s.id}
              dataKey={(row: Row) => row.parts[s.id]}
              name={s.name}
              stackId="time"
              fill={s.color}
              maxBarSize={24}
              isAnimationActive={false}
              shape={(props: unknown) => {
                const p = props as ShapeProps & { payload: Row };
                const parts = present(p.payload);
                return <Piece {...{ x: p.x, y: p.y, width: p.width, height: p.height, fill: p.fill }} top={parts.at(-1)?.id === s.id} bottom={parts[0]?.id === s.id} />;
              }}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}

const hourName = (h: number) => `${String(h % 24).padStart(2, '0')}:00`;

export function HoursChart({ hours }: { hours: number[] }) {
  const data = hours.map((ms, hour) => ({ hour, ms }));
  const ticks = durationTicks(Math.max(...hours));
  return (
    <ChartCard title="Time of day" table={{ head: ['Hour', 'Time'], rows: data.map((d) => [hourName(d.hour), formatDuration(d.ms)]) }}>
      <ResponsiveContainer width="100%" height={200}>
        <BarChart data={data} margin={{ top: 6, right: 0, bottom: 0, left: 0 }} barCategoryGap="18%">
          {GRID}
          <XAxis dataKey="hour" {...AXIS} axisLine={{ stroke: 'var(--raised)' }} ticks={[0, 6, 12, 18]} interval={0} tickFormatter={(h: number) => `${h}:00`} />
          <YAxis {...AXIS} axisLine={false} width={58} ticks={ticks} domain={[0, ticks.at(-1)!]} tickFormatter={axisDuration} />
          <Tooltip
            cursor={HOVER}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const row = payload?.[0]?.payload as (typeof data)[number] | undefined;
              return active && row ? <Tip title={`${hourName(row.hour)} to ${hourName(row.hour + 1)}`} total={row.ms} rows={[]} /> : null;
            }}
          />
          <Bar dataKey="ms" name="Time" fill="var(--accent)" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </ChartCard>
  );
}
