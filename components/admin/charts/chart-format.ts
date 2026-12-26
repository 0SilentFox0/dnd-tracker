import type { LegendItem } from './ChartLegend';
import type { ChartSeries, TimeSeriesChartProps } from './types';

import { DAY_MS } from '@/lib/constants/platform/time';

export const SERIES_COLORS = [
    'var(--c1)',
    'var(--c2)',
    'var(--c3)',
    'var(--c4)',
    'var(--c5)',
];

export type TimeFormats = {
    tick: (t: number) => string;
    full: (t: number) => string;
};

export function timeFormats(locale: string, times: number[]): TimeFormats {
    const step = times.length > 1 ? times[1] - times[0] : DAY_MS;

    const span = times.length > 1 ? times[times.length - 1] - times[0] : 0;

    const daily = step >= DAY_MS * 0.9;

    const opts = (o: Intl.DateTimeFormatOptions) =>
        new Intl.DateTimeFormat(locale, {
            timeZone: daily ? 'UTC' : undefined,
            ...o,
        });

    const date = opts({ day: 'numeric', month: 'short' });

    const time = opts({ hour: '2-digit', minute: '2-digit' });

    const full = opts(
        daily
            ? { day: 'numeric', month: 'short', year: 'numeric' }
            : {
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
              }
    );

    return {
        tick: (t) =>
            daily || span > 2 * DAY_MS ? date.format(t) : time.format(t),
        full: (t) => full.format(t),
    };
}

export const seriesColor = (i: number) =>
    SERIES_COLORS[i % SERIES_COLORS.length];

export const LIMIT_COLOR = 'var(--hud-danger, #ef4444)';

export const chartRows = (times: number[], series: ChartSeries[]) =>
    times.map((t, i) => {
        const row: Record<string, number | null> = { t };

        for (const s of series) row[s.id] = s.values[i] ?? null;

        return row;
    });

export const legendItems = (
    series: ChartSeries[],
    limit: NonNullable<TimeSeriesChartProps['options']>['limit']
): LegendItem[] => [
    ...series.map((s, i) => ({
        id: s.id,
        label: s.label,
        color: seriesColor(i),
    })),
    ...(limit
        ? [
              {
                  id: 'limit',
                  label: limit.label,
                  color: LIMIT_COLOR,
                  dashed: true,
              },
          ]
        : []),
];
