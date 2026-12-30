'use client';

import { lazy, memo, Suspense } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen } from 'lucide-react';

import { SpellCardHeader } from './SpellCardHeader';
import { SpellCardMenu } from './SpellCardMenu';
import { SpellCardMeta } from './SpellCardMeta';
import { SpellCardStats } from './SpellCardStats';
import { SpellClasses } from './SpellClasses';

import { HexBadge } from '@/components/common/badges';
import {
    EntityPortrait,
    LIST_PORTRAIT_CLASS,
} from '@/components/common/entity/images/EntityPortrait';
import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { OrnateCorners } from '@/components/common/entity/OrnateCorners';
import { HudCard } from '@/components/hud/page';
import { SpellIcon } from '@/components/spells/SpellIcon';
import { useCanEditContent } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { SpellListRow } from '@/lib/utils/spells/list-row';
import type { SpellGroup } from '@/types/content/spells';

const CARD_BG = 'bg-[color-mix(in_srgb,var(--color-hud-panel)_86%,black)]';

interface SpellCardProps {
    spell: SpellListRow;
    campaignId: string;
    spellGroups: SpellGroup[];
    actions?: {
        onRemoveFromGroup?: (spellId: string) => void;
        onMoveToGroup?: (spellId: string, groupId: string | null) => void;
    };
    'data-tour'?: string;
}

// the rule systems a price reads stay out of the list's first load
const SpellPrice = lazy(() => import('@/components/spells/SpellPrice'));

export const SpellCard = memo(function SpellCard({
    spell,
    campaignId,
    spellGroups,
    actions,
    'data-tour': dataTour,
}: SpellCardProps) {
    const t = useTranslations('spells.card');

    const writable = useCanEditContent();

    const href = `/campaigns/${campaignId}/dm/spells/${spell.id}`;

    return (
        <HudCard
            state={{ tour: dataTour }}
            link={{ href, label: spell.name }}
            className={cn(ORNATE_CARD_CLASS, CARD_BG)}
        >
            <OrnateCorners />
            {writable && (
                <div className="absolute top-3 right-3 z-10">
                    <SpellCardMenu
                        spell={spell}
                        editHref={`${href}/edit`}
                        spellGroups={spellGroups}
                        actions={actions}
                    />
                </div>
            )}
            <div className="grid grid-cols-[9rem_minmax(0,1fr)] grid-rows-[auto_1fr] gap-4 p-5 pb-9 @3xl:grid-cols-[15rem_minmax(0,1fr)]">
                <EntityPortrait
                    src={spell.icon}
                    name={spell.name}
                    className={cn(LIST_PORTRAIT_CLASS, 'col-start-1 row-start-2 @md:row-span-2 @md:row-start-1')}
                    fallback={
                        <SpellIcon
                            spell={spell}
                            size={112}
                            iconClassName="size-10"
                        />
                    }
                    badge={
                        <HexBadge
                            value={spell.level}
                            label={t('level')}
                            tone={spell.level === 0 ? 'neutral' : 'accent'}
                            caption={{ text: t('levelShort'), below: true }}
                            className="size-16"
                        />
                    }
                />
                <div className="col-span-2 row-start-1 flex min-w-0 flex-wrap items-start justify-between gap-x-6 gap-y-3 @md:col-span-1 @md:col-start-2 @md:pr-12">
                    <SpellCardHeader model={spell} />
                    <SpellCardStats model={spell} />
                </div>
                <div className="col-start-2 row-start-2 min-w-0 space-y-4">
                    {spell.material && (
                        <p className="flex items-start gap-2 text-sm break-words text-hud-muted">
                            <BookOpen
                                aria-hidden
                                className="mt-0.5 size-4 shrink-0"
                            />
                            <span className="min-w-0">{spell.material}</span>
                        </p>
                    )}
                    {spell.lead && (
                        <p className="line-clamp-4 text-base text-hud-ink/90">
                            {spell.lead}
                        </p>
                    )}
                    <Suspense fallback={null}>
                        <SpellPrice spell={spell} />
                    </Suspense>
                    <SpellCardMeta spell={spell} />
                    <SpellClasses classes={spell.classes} />
                </div>
            </div>
        </HudCard>
    );
});
