import { CartesianGrid, XAxis, YAxis } from 'recharts';

import { seriesColor, type TimeFormats } from './chart-format';
import type { ChartSeries } from './types';

const TICK = { fill: 'var(--hud-muted)', fontSize: 12 };

const AXIS_LINE = { stroke: 'var(--hud-line)' };

export const chartAxes = ({
    tick,
    format,
    freeDomain,
}: {
    tick: TimeFormats['tick'];
    format: (v: number) => string;
    freeDomain: boolean;
}) => [
    <CartesianGrid key="grid" vertical={false} stroke="var(--hud-rule)" />,
    <XAxis
        key="x"
        dataKey="t"
        tick={TICK}
        tickLine={false}
        axisLine={AXIS_LINE}
        tickFormatter={tick}
        minTickGap={40}
        tickMargin={8}
    />,
    <YAxis
        key="y"
        width="auto"
        tick={TICK}
        tickLine={false}
        axisLine={false}
        tickFormatter={format}
        domain={freeDomain ? ['auto', 'auto'] : [0, 'auto']}
        allowDecimals={false}
    />,
];

const gradientId = (uid: string, id: string) => `${uid}-${id}`;

export const gradientFill = (uid: string, id: string) =>
    `url(#${gradientId(uid, id)})`;

export const areaGradients = (uid: string, series: ChartSeries[]) => (
    <defs>
        {series.map((s, i) => (
            <linearGradient
                key={s.id}
                id={gradientId(uid, s.id)}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
            >
                <stop
                    offset="0%"
                    stopColor={seriesColor(i)}
                    stopOpacity={0.35}
                />
                <stop
                    offset="100%"
                    stopColor={seriesColor(i)}
                    stopOpacity={0.02}
                />
            </linearGradient>
        ))}
    </defs>
);
