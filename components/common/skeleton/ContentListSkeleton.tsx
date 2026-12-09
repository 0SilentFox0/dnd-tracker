import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { Bone } from './Bone';
import { PageHeaderSkeleton } from './PageHeaderSkeleton';
import { SkeletonPage } from './SkeletonPage';

import { DmCardGrid } from '@/components/common/entity/DmListBody';
import { HudCard } from '@/components/hud/page';

const PILL_WIDTHS = ['w-16', 'w-24', 'w-20', 'w-14'];

/** Mirrors `DmEntityCard` / `RaceCard`: icon + title row, then pill rows and optional text blocks */
export function EntityCardSkeleton({
    icon = true,
    pills = 3,
    blocks = 0,
}: {
    icon?: boolean;
    pills?: number;
    blocks?: number;
}) {
    return (
        <HudCard className="flex h-full flex-col gap-3">
            <div
                data-slot="skeleton-entity-card"
                className="flex items-start justify-between gap-2"
            >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                    {icon && <Bone className="size-20 shrink-0" />}
                    <Bone className="h-6 w-2/5" />
                </div>
                <Bone className="size-8" />
            </div>
            {blocks > 0 && (
                <div className="space-y-2">
                    {Array.from({ length: blocks }, (_, i) => (
                        <Bone key={i} className="h-4 w-full" />
                    ))}
                </div>
            )}
            <div className="flex flex-wrap gap-2">
                {Array.from({ length: pills }, (_, i) => (
                    <Bone
                        key={i}
                        className={`h-6 rounded-full ${PILL_WIDTHS[i % PILL_WIDTHS.length]}`}
                    />
                ))}
            </div>
        </HudCard>
    );
}

/** Mirrors the DM content lists (races, feats, classes, ...): header, optional chips and search, card grid */
export function ContentListSkeleton({
    actions = 3,
    chips = 0,
    search = false,
    cards = 6,
    card = <EntityCardSkeleton />,
}: {
    actions?: number;
    chips?: number;
    search?: boolean;
    cards?: number;
    card?: ReactNode;
}) {
    const t = useTranslations('common.loading');

    return (
        <SkeletonPage label={t('list')} width="list">
            <PageHeaderSkeleton actions={actions} />
            {chips > 0 && (
                <div className="flex gap-1.5 px-1 py-1">
                    {Array.from({ length: chips }, (_, i) => (
                        <Bone key={i} className="h-8 w-24 rounded-full" />
                    ))}
                </div>
            )}
            {search && <Bone className="h-10 w-full" />}
            <DmCardGrid>
                {Array.from({ length: cards }, (_, i) => (
                    <div key={i} data-slot="skeleton-list-card">
                        {card}
                    </div>
                ))}
            </DmCardGrid>
        </SkeletonPage>
    );
}
