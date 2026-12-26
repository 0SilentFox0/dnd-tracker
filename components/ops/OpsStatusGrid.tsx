'use client';

import { useTranslations } from 'next-intl';
import {
    CircleCheck,
    CircleHelp,
    OctagonAlert,
    TriangleAlert,
} from 'lucide-react';

import { HudPanel } from '@/components/hud/page';
import { HudPill } from '@/components/hud/page';
import { PROVIDER_DASHBOARD_URLS } from '@/lib/ops/chart-groups';
import { providerNoSource } from '@/lib/ops/no-source';
import type { AlertStatus } from '@/lib/utils/ops/alert-state';
import { splitAge } from '@/lib/utils/ops/format';
import type { OpsSummary } from '@/types/platform/ops';

const STATE_ICON = {
    ok: CircleCheck,
    warn: TriangleAlert,
    crit: OctagonAlert,
    unknown: CircleHelp,
} as const;

const STATE_TONE: Record<AlertStatus | 'unknown', string> = {
    ok: 'text-emerald-600 dark:text-emerald-400',
    warn: 'text-amber-600 dark:text-amber-400',
    crit: 'text-red-600 dark:text-red-400',
    unknown: 'text-muted-foreground',
};

const SILENT_AFTER_SEC = 180;

export function OpsStatusGrid({ summary }: { summary: OpsSummary }) {
    const t = useTranslations('ops.status');

    const age = summary.heartbeatAgeSec;

    const silent = age === null || age > SILENT_AFTER_SEC;

    const parts = age === null ? null : splitAge(age);

    return (
        <section aria-labelledby="ops-status" className="space-y-3">
            <h2 id="ops-status" className="hud-sc text-lg">
                {t('title')}
            </h2>
            <p
                className={
                    silent
                        ? 'text-sm font-medium text-red-600 dark:text-red-400'
                        : 'text-sm text-muted-foreground'
                }
                data-testid="ops-heartbeat"
            >
                {parts
                    ? t('heartbeat', {
                          age: t(`age.${parts.unit}`, { value: parts.value }),
                      })
                    : t('heartbeatNever')}
            </p>
            {silent && (
                <p
                    role="alert"
                    className="text-sm font-medium text-red-600 dark:text-red-400"
                >
                    {t('collectorSilent')}
                </p>
            )}
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
                {summary.providers.map((p) => {
                    const state = p.available
                        ? (p.status ?? 'unknown')
                        : 'unknown';

                    const Icon = STATE_ICON[state];

                    const noSource = p.available
                        ? null
                        : providerNoSource(p.name, summary.limits);

                    return (
                        <li key={p.name}>
                            <HudPanel as="div" className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-medium">
                                        {t(`providers.${p.name}`)}
                                    </span>
                                    <HudPill>{t(`tier.${p.tier}`)}</HudPill>
                                </div>
                                <div
                                    className={`flex items-center gap-1.5 text-sm ${STATE_TONE[state]}`}
                                >
                                    <Icon className="size-4" aria-hidden />
                                    <span>
                                        {p.available
                                            ? t(`state.${state}`)
                                            : noSource
                                              ? t(`noSource.${noSource}`)
                                              : t('unavailable')}
                                    </span>
                                </div>
                                {!p.available && (
                                    <a
                                        href={PROVIDER_DASHBOARD_URLS[p.name]}
                                        target="_blank"
                                        rel="noreferrer noopener"
                                        className="text-xs text-muted-foreground underline"
                                    >
                                        {t('openDashboard')}
                                    </a>
                                )}
                            </HudPanel>
                        </li>
                    );
                })}
            </ul>
        </section>
    );
}
