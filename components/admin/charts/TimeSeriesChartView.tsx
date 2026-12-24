'use client';

import { useId, useMemo } from 'react';
import { useLocale } from 'next-intl';
import {
    Area,
    AreaChart,
    Bar,
    BarChart,
    Line,
    LineChart,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
} from 'recharts';

import { areaGradients, chartAxes, gradientFill } from './chart-elements';
import {
    chartRows,
    legendItems,
    LIMIT_COLOR,
    seriesColor,
    timeFormats,
} from './chart-format';
import { ChartLegend } from './ChartLegend';
import { ChartTooltipBody, type TooltipEntry } from './ChartTooltip';
import type { TimeSeriesChartProps } from './types';

const ACTIVE_DOT = { r: 4, stroke: 'var(--hud-panel-2)', strokeWidth: 2 };

export default function TimeSeriesChartView({
    title,
    times,
    series,
    format,
    caption,
    options,
}: TimeSeriesChartProps) {
    const { kind = 'line', limit, height = 260 } = options ?? {};

    const locale = useLocale();

    const uid = useId().replace(/\W/g, '');

    const fmt = useMemo(() => timeFormats(locale, times), [locale, times]);

    const rows = useMemo(() => chartRows(times, series), [times, series]);

    const axes = [
        ...chartAxes({
            tick: fmt.tick,
            format,
            freeDomain: kind === 'bars',
        }),
        <Tooltip
            key="tip"
            cursor={{ stroke: 'var(--hud-muted)', strokeDasharray: '3 3' }}
            content={({ active, payload, label }) =>
                active && payload?.length ? (
                    <ChartTooltipBody
                        title={fmt.full(Number(label))}
                        entries={payload as unknown as TooltipEntry[]}
                        format={format}
                        single={series.length === 1}
                    />
                ) : null
            }
        />,
        ...(limit
            ? [
                  <ReferenceLine
                      ifOverflow="extendDomain"
                      key="limit"
                      y={limit.value}
                      stroke={LIMIT_COLOR}
                      strokeDasharray="6 4"
                      strokeWidth={1.5}
                  />,
              ]
            : []),
    ];

    const margin = { top: 8, right: 12, bottom: 0, left: 0 };

    return (
        <div
            className={
                height === 'fill'
                    ? 'flex h-full min-h-0 flex-col gap-2'
                    : 'space-y-2'
            }
        >
            <ChartLegend items={legendItems(series, limit)} caption={caption} />
            <div
                role="img"
                aria-label={title}
                className={height === 'fill' ? 'min-h-0 flex-1' : undefined}
                style={height === 'fill' ? undefined : { height }}
            >
                <ResponsiveContainer width="100%" height="100%">
                    {kind === 'bars' ? (
                        <BarChart
                            data={rows}
                            margin={margin}
                            stackOffset="sign"
                        >
                            {axes}
                            <ReferenceLine y={0} stroke="var(--hud-line)" />
                            {series.map((s, i) => (
                                <Bar
                                    key={s.id}
                                    dataKey={s.id}
                                    name={s.label}
                                    stackId="a"
                                    fill={seriesColor(i)}
                                    radius={2}
                                    maxBarSize={18}
                                    isAnimationActive={false}
                                />
                            ))}
                        </BarChart>
                    ) : kind === 'area' ? (
                        <AreaChart data={rows} margin={margin}>
                            {areaGradients(uid, series)}
                            {axes}
                            {series.map((s, i) => (
                                <Area
                                    key={s.id}
                                    dataKey={s.id}
                                    name={s.label}
                                    type="monotone"
                                    stroke={seriesColor(i)}
                                    strokeWidth={2}
                                    fill={gradientFill(uid, s.id)}
                                    dot={false}
                                    activeDot={ACTIVE_DOT}
                                    isAnimationActive={false}
                                />
                            ))}
                        </AreaChart>
                    ) : (
                        <LineChart data={rows} margin={margin}>
                            {axes}
                            {series.map((s, i) => (
                                <Line
                                    key={s.id}
                                    dataKey={s.id}
                                    name={s.label}
                                    type="monotone"
                                    stroke={seriesColor(i)}
                                    strokeWidth={2}
                                    dot={false}
                                    activeDot={ACTIVE_DOT}
                                    isAnimationActive={false}
                                />
                            ))}
                        </LineChart>
                    )}
                </ResponsiveContainer>
            </div>
        </div>
    );
}
