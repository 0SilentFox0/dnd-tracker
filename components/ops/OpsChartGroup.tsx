'use client';

import { useTranslations } from 'next-intl';

import { OpsTimeSeriesChart } from './TimeSeriesChart';

import { useOpsSeries } from '@/lib/hooks/ops';
import type { ChartGroup } from '@/lib/ops/chart-groups';
import type { OpsLimitRow, OpsRange } from '@/types/platform/ops';

export function OpsChartGroup({
    group,
    range,
    limits,
    fill = false,
}: {
    group: ChartGroup;
    range: OpsRange;
    limits: OpsLimitRow[];
    fill?: boolean;
}) {
    const t = useTranslations('ops.charts');

    const keys = group.charts.flatMap((c) => c.series.map((s) => s.key));

    const { data } = useOpsSeries(range, keys);

    const charts = group.charts.map((chart) => (
        <OpsTimeSeriesChart
            key={chart.id}
            chart={chart}
            response={data}
            limits={limits}
            fill={fill}
        />
    ));

    if (fill)
        return (
            <div
                aria-label={t(`groups.${group.id}`)}
                role="group"
                className="grid grid-cols-1 gap-3 lg:h-full lg:min-h-0 lg:auto-rows-fr lg:grid-cols-3"
            >
                {charts}
            </div>
        );

    return (
        <section
            aria-labelledby={`ops-group-${group.id}`}
            className="space-y-3"
        >
            <h3 id={`ops-group-${group.id}`} className="hud-sc text-base">
                {t(`groups.${group.id}`)}
            </h3>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {charts}
            </div>
        </section>
    );
}
