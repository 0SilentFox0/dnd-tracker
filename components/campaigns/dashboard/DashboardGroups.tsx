'use client';

import { useMemo } from 'react';

import { NewPill } from '@/components/common/entity/NewPill';
import { HudPill, HudTile } from '@/components/hud/page';
import {
    type DashboardContext,
    type DashboardSection,
    DEFAULT_DASHBOARD_CONTEXT,
    DM_HOSTED_SECTION_KEYS,
    dmDashboardSectionsFor,
    PLAYER_DASHBOARD_SECTIONS,
    playerLibrarySectionsFor,
} from '@/lib/constants/campaign-dashboard';
import { NOTIFICATION_TILE_TYPES } from '@/lib/constants/notifications';
import { useNotifications } from '@/lib/hooks/notifications';
import { ruleSystemLabelKey } from '@/lib/i18n/system-scope';
import { useTranslator } from '@/lib/i18n/use-translator';
import { hasUnread } from '@/lib/utils/notifications/select';
import { composition } from '@/lib/utils/rules/systems/catalog';

const GRID = 'grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3';

const libraryGrid = (count: number) =>
    `grid grid-cols-1 gap-2 sm:grid-cols-2 ${count % 4 === 0 || count % 3 !== 0 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`;

export function DashboardGroups({
    campaignId,
    isDM,
    pendingDrafts,
    context = DEFAULT_DASHBOARD_CONTEXT,
    layout,
    libraryCounts,
}: {
    campaignId: string;
    isDM: boolean;
    pendingDrafts: number;
    context?: DashboardContext;
    layout?: { hiddenKeys?: string[]; hostsDmBlocks?: boolean };
    libraryCounts?: Record<string, number>;
}) {
    const t = useTranslator('dashboard');

    const tTerms = useTranslator('gameTerms');

    const isPlayer = !isDM;

    const hostsDmBlocks = layout?.hostsDmBlocks ?? false;

    const { data: notifications } = useNotifications(campaignId, {
        enabled: isPlayer,
    });

    const sections = useMemo(
        () =>
            isDM
                ? dmDashboardSectionsFor(context)
                : [
                      ...PLAYER_DASHBOARD_SECTIONS,
                      ...playerLibrarySectionsFor(context),
                  ],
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

        const rulesSystem = s.key === 'rules' ? context.system : undefined;

        const moduleCount = rulesSystem
            ? composition(rulesSystem).modules.length
            : 0;

        return (
            <HudTile
                className="hud-frame"
                key={s.key}
                href={s.href(campaignId)}
                icon={<Icon className="size-5" />}
                title={t(`sections.${s.key}.title`)}
                subtitle={
                    rulesSystem
                        ? tTerms(ruleSystemLabelKey(rulesSystem.key))
                        : subtitle
                }
                badge={
                    rulesSystem ? (
                        moduleCount > 0 ? (
                            <HudPill tone="meta">
                                {t('rulesModules', { count: moduleCount })}
                            </HudPill>
                        ) : undefined
                    ) : libraryCounts?.[s.key] !== undefined ? (
                        <HudPill tone="meta">{libraryCounts[s.key]}</HudPill>
                    ) : isPlayer &&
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

    const isLibrary = (s: DashboardSection) => s.group === 'libraries';

    const hosted = hostsDmBlocks ? DM_HOSTED_SECTION_KEYS : [];

    const libraryItems = base.filter(isLibrary);

    const mainItems = base.filter(
        (s) => !isLibrary(s) && !hosted.includes(s.key)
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
            {libraryItems.length > 0 && (
                <div
                    className="space-y-3 border-b border-hud-rule pb-4"
                    data-tour="dashboard.group-libraries"
                >
                    <h2 className="hud-sc text-sm tracking-[.06em] text-hud-ink">
                        {t('groups.libraries')}
                    </h2>
                    <div className={libraryGrid(libraryItems.length)}>
                        {libraryItems.map(tile)}
                    </div>
                </div>
            )}
        </div>
    );
}
