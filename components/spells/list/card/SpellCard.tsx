'use client';

import { memo, useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { SpellCardHeader } from './SpellCardHeader';
import { SpellCardMenu } from './SpellCardMenu';
import { SpellCardMeta } from './SpellCardMeta';
import { SpellCardStats } from './SpellCardStats';
import { SpellClasses } from './SpellClasses';

import { HexBadge } from '@/components/common/badges';
import { EntityPortrait } from '@/components/common/entity/EntityPortrait';
import { ORNATE_CARD_CLASS } from '@/components/common/entity/ornate-card';
import { HudCard } from '@/components/hud/page';
import { SpellIcon } from '@/components/spells/SpellIcon';
import { spellCardModel } from '@/lib/utils/spells/card-model';
import type { Spell, SpellGroup } from '@/types/spells';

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

    const href = `/campaigns/${campaignId}/dm/spells/${spell.id}`;

    return (
        <HudCard
            data-tour={dataTour}
            link={{ href, label: spell.name }}
            className={ORNATE_CARD_CLASS}
        >
            <div className="absolute top-2 right-2 z-10">
                <SpellCardMenu
                    spell={spell}
                    href={href}
                    spellGroups={spellGroups}
                    actions={actions}
                />
            </div>
            <div className="grid grid-cols-[6rem_minmax(0,1fr)] gap-4 p-4 @3xl:grid-cols-[10rem_minmax(0,1fr)]">
                <EntityPortrait
                    src={model.icon}
                    name={model.name}
                    fallback={<SpellIcon spell={spell} size={112} iconClassName="size-10" />}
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
                <div className="min-w-0 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                        <SpellCardHeader model={model} />
                        <SpellCardStats model={model} />
                    </div>
                    {model.lead && (
                        <p className="line-clamp-4 text-base text-hud-ink/90">{model.lead}</p>
                    )}
                    <SpellCardMeta spell={spell} model={model} />
                    <SpellClasses classes={model.classes} />
                </div>
            </div>
        </HudCard>
    );
});
