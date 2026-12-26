'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import '@/components/admin/charts/charts.css';
import { BarBreakdown } from '@/components/admin/charts';
import { HudSegmented } from '@/components/hud/HudSegmented';
import { HudPanel } from '@/components/hud/page';
import type { AdminOverview } from '@/types/platform/admin';

const KEYS = ['locale', 'system', 'country'] as const;

type Key = (typeof KEYS)[number];

export function BreakdownTabs({
    breakdowns,
}: {
    breakdowns: AdminOverview['breakdowns'];
}) {
    const t = useTranslations('admin');

    const [active, setActive] = useState<Key>('locale');

    const title = t(`overview.breakdowns.${active}`);

    const rows = breakdowns[active];

    return (
        <HudPanel
            as="div"
            className="admin-chart flex h-full min-h-0 min-w-0 flex-col gap-2"
        >
            <HudSegmented
                id="admin-breakdown-tabs"
                label={t('overview.breakdowns.title')}
                value={active}
                onValueChange={setActive}
                options={KEYS.map((k) => ({
                    value: k,
                    label: t(`overview.breakdowns.${k}`),
                }))}
            />
            <div
                key={active}
                className="min-h-0 flex-1 animate-in overflow-y-auto duration-300 fade-in-0"
            >
                {rows.length === 0 ? (
                    <p className="py-6 text-center text-sm text-hud-muted">
                        {t('overview.charts.noData')}
                    </p>
                ) : (
                    <BarBreakdown
                        title={title}
                        rows={rows.map((r) => ({
                            key: r.key,
                            label: r.key === 'none' ? t('common.none') : r.key,
                            value: r.n,
                        }))}
                    />
                )}
            </div>
        </HudPanel>
    );
}
