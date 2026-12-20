'use client';
import { useI18n } from '@/lib/i18n';

/** Top gridline for a peak value: an even, round number, so the axis reads 0, 2, 4 instead of 0, 2, 3. */
export function niceMax(peak: number) {
  if (!Number.isFinite(peak) || peak <= 2) return 2;
  const mag = 10 ** Math.floor(Math.log10(peak));
  for (const s of [1, 2, 3, 4, 5, 6, 8, 10]) {
    const c = s * mag;
    if (c >= peak) return c % 2 === 0 ? c : c + 1;
  }
  return Math.ceil(peak / 2) * 2;
}

export function LineChart({ data, series }: { data: { date: string; [k: string]: number | string }[]; series: { key: string; color: string; label: string }[] }) {
  const { t, fmt, locale } = useI18n(); const W = 640, H = 200, P = 24, GAP = 10;
  // The chart's label and its date ticks were hardcoded English and raw ISO on both sites: an Arabic
  // dashboard announced "Views: 30 days, 2026-11-08 to 2026-12-07. Totals: ..." to a screen reader.
  const day = (iso: string) => { const [y, m, d] = String(iso).split('-').map(Number); return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { day: 'numeric', month: 'short' }).format(new Date(y, (m || 1) - 1, d || 1)); };
  const peak = Math.max(0, ...data.flatMap((d) => series.map((s) => Number(d[s.key]) || 0)));
  const max = niceMax(peak);
  const axis = H - P; // the baseline the bars sit above
  const bottom = axis - GAP; // a zero value sits GAP above the axis, so a flat series is not mistaken for the border
  const x = (i: number) => P + (i * (W - 2 * P)) / Math.max(1, data.length - 1);
  const y = (v: number) => bottom - (v / max) * (bottom - P);
  const ticks = [0, max / 2, max];
  const totals = series.map((s) => ({ ...s, total: data.reduce((n, d) => n + (Number(d[s.key]) || 0), 0) }));
  const span = data.length > 1 ? `${day(data[0].date)} ${t('chart.to')} ${day(data[data.length - 1].date)}` : data[0] ? day(data[0].date) : '';
  const label = `${series.map((s) => s.label).join(', ')}: ${t('chart.dayCount')} ${fmt(data.length)}, ${span}. ${t('chart.totals')}: ${totals.map((s) => `${s.label} ${fmt(s.total)}`).join(', ')}.`;
  return (
    <figure data-testid="chart"><svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={label}>
      {ticks.map((v) => <g key={v}><line x1={P} x2={W - P} y1={y(v)} y2={y(v)} stroke="rgba(21,19,15,.12)" /><text data-tick={v} x={P - 6} y={y(v) + 4} fontSize="10" textAnchor="end" fill="#5C6E88">{fmt(v)}</text></g>)}
      <line data-axis="1" x1={P} x2={W - P} y1={axis} y2={axis} stroke="rgba(21,19,15,.35)" />
      {series.map((s) => { const pts = data.map((d, i) => `${x(i)},${y(Number(d[s.key]) || 0)}`); return <g key={s.key}><polyline data-series={s.key} fill="none" stroke={s.color} strokeWidth="2" points={pts.join(' ')} />{s === series[0] && <polygon fill={s.color} opacity=".08" points={`${P},${bottom} ${pts.join(' ')} ${W - P},${bottom}`} />}</g>; })}
      <text x={P} y={H - 6} fontSize="10" fill="#5C6E88">{data[0] ? day(data[0].date) : ''}</text><text x={W - P} y={H - 6} fontSize="10" textAnchor="end" fill="#5C6E88">{data.length ? day(data[data.length - 1].date) : ''}</text>
    </svg><figcaption className="flex gap-5 text-xs text-graphite mt-2">{series.map((s) => <span key={s.key} className="flex items-center gap-2"><i className="inline-block w-4 h-0.5" style={{ background: s.color }} />{s.label}</span>)}</figcaption>
      {/* The drawing is not readable without sight, and its label alone carries no numbers. The same data as a table. */}
      <table className="sr-only" data-testid="chart-data">
        <caption>{t('chart.data')}</caption>
        <thead><tr><th scope="col">{t('chart.date')}</th>{series.map((s) => <th key={s.key} scope="col">{s.label}</th>)}</tr></thead>
        <tbody>{data.map((d) => <tr key={d.date}><th scope="row">{day(d.date)}</th>{series.map((s) => <td key={s.key}>{fmt(Number(d[s.key]) || 0)}</td>)}</tr>)}</tbody>
      </table>
    </figure>
  );
}
export function Stat({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) { return <div className="border-t border-ink pt-3"><p className="kicker !text-graphite">{label}</p><p className="font-display text-5xl font-light mt-1" data-testid="stat-value">{value}</p>{sub && <p className="text-xs text-graphite mt-1">{sub}</p>}</div>; }
