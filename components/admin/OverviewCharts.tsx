'use client';

import { useMemo, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';

import { type ChartSeries, TimeSeriesChart } from '@/components/admin/charts';
import { HudSegmented } from '@/components/hud/HudSegmented';
import { HudPanel } from '@/components/hud/page';
import type { AdminOverview } from '@/types/platform/admin';

type SeriesKey = keyof Omit<AdminOverview['series'], 'days'>;

export function OverviewCharts({
    series,
}: {
    series: AdminOverview['series'];
}) {
    const t = useTranslations('admin.overview.charts');

    const locale = useLocale();

    const times = useMemo(
        () => series.days.map((d) => Date.parse(`${d}T00:00:00Z`)),
        [series.days]
    );

    const format = useMemo(() => {
        const nf = new Intl.NumberFormat(locale, { notation: 'compact' });

        return (v: number) => nf.format(Math.abs(v));
    }, [locale]);

    const line = (key: SeriesKey, values = series[key]): ChartSeries => ({
        id: key,
        label: t(key),
        values,
    });

    const has = (list: ChartSeries[]) =>
        list.some((s) => s.values.some((v) => v !== 0));

    const panels: {
        id: string;
        title: string;
        kind: 'line' | 'area' | 'bars';
        list: ChartSeries[];
    }[] = [
        {
            id: 'total',
            title: t('total'),
            kind: 'area',
            list: [line('usersTotal')],
        },
        {
            id: 'growth',
            title: t('growth'),
            kind: 'bars',
            list: [
                line('signups'),
                line(
                    'deletions',
                    series.deletions.map((n) => -n)
                ),
            ],
        },
        {
            id: 'activity',
            title: t('activity'),
            kind: 'line',
            list: [line('dau'), line('wau'), line('mau')],
        },
        {
            id: 'content',
            title: t('content'),
            kind: 'line',
            list: [line('campaigns'), line('battles'), line('characters')],
        },
    ];

    const [active, setActive] = useState(panels[0].id);

    const p = panels.find((x) => x.id === active) ?? panels[0];

    return (
        <HudPanel
            as="div"
            className="admin-chart flex h-full min-h-0 min-w-0 flex-col gap-3"
        >
            <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="hud-sc text-sm">{p.title}</h3>
                <HudSegmented
                    id="admin-chart-tabs"
                    label={t('tabs')}
                    value={active}
                    onValueChange={setActive}
                    options={panels.map((x) => ({
                        value: x.id,
                        label: x.title,
                    }))}
                />
            </div>
            <div
                key={p.id}
                className="min-h-64 flex-1 animate-in duration-300 fade-in-0 lg:min-h-0"
            >
                {has(p.list) ? (
                    <TimeSeriesChart
                        title={p.title}
                        times={times}
                        series={p.list}
                        options={{ kind: p.kind, height: 'fill' }}
                        format={format}
                        caption={t('perDay')}
                    />
                ) : (
                    <p className="py-10 text-center text-sm text-hud-muted">
                        {t('noData')}
                    </p>
                )}
            </div>
        </HudPanel>
    );
}
