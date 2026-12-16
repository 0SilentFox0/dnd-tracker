'use client';

import { useMemo } from 'react';

import { HudTile } from '@/components/hud/page';
import {
    type DashboardContext,
    type DashboardSection,
    DEFAULT_DASHBOARD_CONTEXT,
    dmDashboardSectionsFor,
} from '@/lib/constants/campaign-dashboard';
import { useTranslator } from '@/lib/i18n/use-translator';

const GRID = 'grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3';

const DM_HOSTED_SECTION_KEYS: readonly string[] = [
    'scenario',
    'battles',
    'characters',
    'show',
    'music',
    'graph',
    'acquaintances',
    'ai',
];

export function DashboardGroups({
    campaignId,
    pendingDrafts,
    context = DEFAULT_DASHBOARD_CONTEXT,
    layout,
}: {
    campaignId: string;
    pendingDrafts: number;
    context?: DashboardContext;
    layout?: { hiddenKeys?: string[]; hostsDmBlocks?: boolean };
}) {
    const t = useTranslator('dashboard');

    const hostsDmBlocks = layout?.hostsDmBlocks ?? false;

    const sections = useMemo(() => dmDashboardSectionsFor(context), [context]);

    const base = useMemo(
        () => sections.filter((s) => !layout?.hiddenKeys?.includes(s.key)),
        [sections, layout?.hiddenKeys]
    );

    const tile = (s: DashboardSection) => {
        const Icon = s.icon;

        const sectionSubtitle = t(`sections.${s.key}.subtitle`);

        const subtitle =
            s.key === 'characters' && pendingDrafts > 0
                ? t('pendingSubtitle', {
                      subtitle: sectionSubtitle,
                      count: pendingDrafts,
                  })
                : sectionSubtitle;

        return (
            <HudTile
                className="hud-frame"
                key={s.key}
                href={s.href(campaignId)}
                icon={<Icon className="size-5" />}
                title={t(`sections.${s.key}.title`)}
                subtitle={subtitle}
            />
        );
    };

    const hosted = hostsDmBlocks ? DM_HOSTED_SECTION_KEYS : [];

    const mainItems = base.filter(
        (s) => s.group !== 'libraries' && !hosted.includes(s.key)
    );

    return (
        <div className="space-y-4">
            {mainItems.length > 0 && (
                <div
                    className="space-y-3 border-b border-hud-rule pb-4"
                    data-tour="dashboard.sections"
                >
                    <div className={GRID}>{mainItems.map(tile)}</div>
                </div>
            )}
        </div>
    );
}
