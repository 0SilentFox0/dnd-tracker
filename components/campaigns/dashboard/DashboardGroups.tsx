'use client';

import { useMemo } from 'react';

import { NewPill } from '@/components/common/entity/NewPill';
import { HudTile } from '@/components/hud/page';
import {
    type DashboardContext,
    type DashboardSection,
    DEFAULT_DASHBOARD_CONTEXT,
    dmDashboardSectionsFor,
    PLAYER_DASHBOARD_SECTIONS,
} from '@/lib/constants/campaign-dashboard';
import { NOTIFICATION_TILE_TYPES } from '@/lib/constants/notifications';
import { useNotifications } from '@/lib/hooks/notifications';
import { useTranslator } from '@/lib/i18n/use-translator';
import { hasUnread } from '@/lib/utils/notifications/select';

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
    isDM,
    pendingDrafts,
    context = DEFAULT_DASHBOARD_CONTEXT,
    layout,
}: {
    campaignId: string;
    isDM: boolean;
    pendingDrafts: number;
    context?: DashboardContext;
    layout?: { hiddenKeys?: string[]; hostsDmBlocks?: boolean };
}) {
    const t = useTranslator('dashboard');

    const isPlayer = !isDM;

    const hostsDmBlocks = layout?.hostsDmBlocks ?? false;

    const { data: notifications } = useNotifications(campaignId, {
        enabled: isPlayer,
    });

    const sections = useMemo(
        () =>
            isDM
                ? dmDashboardSectionsFor(context)
                : PLAYER_DASHBOARD_SECTIONS,
        [isDM, context]
    );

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
                badge={
                    isPlayer &&
                    hasUnread(
                        notifications,
                        NOTIFICATION_TILE_TYPES[s.key] ?? []
                    ) ? (
                        <NewPill />
                    ) : undefined
                }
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
                    {isPlayer && (
                        <h2 className="hud-sc text-sm tracking-[.06em] text-hud-ink">
                            {t('groups.player')}
                        </h2>
                    )}
                    <div className={GRID}>{mainItems.map(tile)}</div>
                </div>
            )}
        </div>
    );
}
