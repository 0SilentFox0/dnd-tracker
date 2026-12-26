'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { QueryState } from '@/components/common/states';
import { HudSegmented } from '@/components/hud/HudSegmented';
import { HudPanel } from '@/components/hud/page';
import { AlertList } from '@/components/ops/AlertList';
import { DbTopTable } from '@/components/ops/DbTopTable';
import { LimitGauge } from '@/components/ops/LimitGauge';
import { OpsChartGroup } from '@/components/ops/OpsChartGroup';
import { OpsRangeTabs } from '@/components/ops/OpsRangeTabs';
import { OpsStatusGrid } from '@/components/ops/OpsStatusGrid';
import { TestNotifyButton } from '@/components/ops/TestNotifyButton';
import {
    useMuteAlert,
    useOpsAlerts,
    useOpsDbTop,
    useOpsSummary,
} from '@/lib/hooks/ops';
import { CHART_GROUPS, type ChartGroup } from '@/lib/ops/chart-groups';
import type { OpsRange } from '@/types/platform/ops';

const SIDE_TABS = ['limits', 'alerts', 'slow'] as const;

export function OpsClient() {
    const t = useTranslations('ops');

    const [range, setRange] = useState<OpsRange>('6h');

    const [groupId, setGroupId] = useState<ChartGroup['id']>(
        CHART_GROUPS[0].id
    );

    const [side, setSide] = useState<(typeof SIDE_TABS)[number]>('limits');

    const summary = useOpsSummary();

    const alerts = useOpsAlerts();

    const dbTop = useOpsDbTop();

    const mute = useMuteAlert();

    const group = CHART_GROUPS.find((g) => g.id === groupId) ?? CHART_GROUPS[0];

    return (
        <div className="flex flex-col gap-3 lg:h-full lg:min-h-[36rem]">
            <QueryState query={summary}>
                {(data) => (
                    <HudPanel className="shrink-0">
                        <OpsStatusGrid summary={data} />
                    </HudPanel>
                )}
            </QueryState>
            <div className="grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
                <HudPanel
                    as="div"
                    className="flex min-w-0 flex-col gap-3 lg:col-span-8 lg:min-h-0"
                >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <HudSegmented
                            id="ops-group-tabs"
                            label={t('charts.title')}
                            value={group.id}
                            onValueChange={setGroupId}
                            options={CHART_GROUPS.map((g) => ({
                                value: g.id,
                                label: t(`charts.groups.${g.id}`),
                            }))}
                        />
                        <div className="flex flex-wrap items-center gap-2">
                            <OpsRangeTabs value={range} onChange={setRange} />
                            <TestNotifyButton />
                        </div>
                    </div>
                    <div
                        key={group.id}
                        className="min-h-0 flex-1 animate-in duration-300 fade-in-0"
                    >
                        <OpsChartGroup
                            group={group}
                            range={range}
                            limits={summary.data?.limits ?? []}
                            fill
                        />
                    </div>
                </HudPanel>
                <HudPanel
                    as="div"
                    className="flex min-w-0 flex-col gap-3 lg:col-span-4 lg:min-h-0"
                >
                    <HudSegmented
                        id="ops-side-tabs"
                        label={t('side.label')}
                        value={side}
                        onValueChange={setSide}
                        options={SIDE_TABS.map((k) => ({
                            value: k,
                            label: t(`side.${k}`),
                        }))}
                    />
                    <div
                        key={side}
                        className="min-h-0 flex-1 animate-in overflow-y-auto duration-300 fade-in-0"
                    >
                        {side === 'limits' && (
                            <QueryState query={summary}>
                                {(data) => (
                                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                        {data.limits.map((row) => (
                                            <LimitGauge
                                                key={row.id}
                                                row={row}
                                            />
                                        ))}
                                    </div>
                                )}
                            </QueryState>
                        )}
                        {side === 'alerts' && (
                            <QueryState query={alerts}>
                                {(data) => (
                                    <AlertList
                                        alerts={data}
                                        pending={mute.isPending}
                                        onMute={(rule, minutes) =>
                                            mute.mutate({ rule, minutes })
                                        }
                                    />
                                )}
                            </QueryState>
                        )}
                        {side === 'slow' && (
                            <QueryState query={dbTop}>
                                {(data) => <DbTopTable data={data} />}
                            </QueryState>
                        )}
                    </div>
                </HudPanel>
            </div>
        </div>
    );
}
