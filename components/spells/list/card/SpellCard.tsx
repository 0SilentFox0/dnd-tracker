'use client';

import { memo, useMemo } from 'react';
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
} from '@/components/common/entity/EntityPortrait';
import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { OrnateCorners } from '@/components/common/entity/OrnateCorners';
import { HudCard } from '@/components/hud/page';
import { SpellIcon } from '@/components/spells/SpellIcon';
import { useCanEditContent } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { spellCardModel } from '@/lib/utils/spells/card-model';
import type { Spell, SpellGroup } from '@/types/spells';

const CARD_BG = 'bg-[color-mix(in_srgb,var(--color-hud-panel)_86%,black)]';

interface SpellCardProps {
    spell: Spell;
    campaignId: string;
    spellGroups: SpellGroup[];
    actions?: {
        onRemoveFromGroup?: (spellId: string) => void;
        onMoveToGroup?: (spellId: string, groupId: string | null) => void;
    };
    'data-tour'?: string;
}

export const SpellCard = memo(function SpellCard({
    spell,
    campaignId,
    spellGroups,
    actions,
    'data-tour': dataTour,
}: SpellCardProps) {
    const t = useTranslations('spells.card');

    const model = useMemo(() => spellCardModel(spell), [spell]);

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
                    src={model.icon}
                    name={model.name}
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
                            value={model.level}
                            label={t('level')}
                            tone={model.level === 0 ? 'neutral' : 'accent'}
                            caption={{ text: t('levelShort'), below: true }}
                            className="size-16"
                        />
                    }
                />
                <div className="col-span-2 row-start-1 flex min-w-0 flex-wrap items-start justify-between gap-x-6 gap-y-3 @md:col-span-1 @md:col-start-2 @md:pr-12">
                    <SpellCardHeader model={model} />
                    <SpellCardStats model={model} />
                </div>
                <div className="col-start-2 row-start-2 min-w-0 space-y-4">
                    {model.material && (
                        <p className="flex items-start gap-2 text-sm break-words text-hud-muted">
                            <BookOpen
                                aria-hidden
                                className="mt-0.5 size-4 shrink-0"
                            />
                            <span className="min-w-0">{model.material}</span>
                        </p>
                    )}
                    {model.lead && (
                        <p className="line-clamp-4 text-base text-hud-ink/90">
                            {model.lead}
                        </p>
                    )}
                    <SpellCardMeta spell={spell} model={model} />
                    <SpellClasses classes={model.classes} />
                </div>
            </div>
        </HudCard>
    );
});
