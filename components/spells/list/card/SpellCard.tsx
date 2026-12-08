'use client';

import { memo, useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { SpellCardHeader } from './SpellCardHeader';
import { SpellCardMenu } from './SpellCardMenu';
import { SpellCardMeta } from './SpellCardMeta';
import { SpellCardStats } from './SpellCardStats';

import { HudCard } from '@/components/hud/page';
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
            className="group/card relative space-y-4 p-4 pb-12"
        >
            <SpellCardHeader spell={spell} model={model} />
            <SpellCardStats model={model} />
            <SpellCardMeta spell={spell} model={model} />
            {model.classes.length > 0 && (
                <p className="text-xs text-hud-muted">
                    {t('classes', { list: model.classes.join(', ') })}
                </p>
            )}
            <div className="absolute right-2 bottom-2 z-10 pointer-fine:opacity-0 pointer-fine:group-focus-within/card:opacity-100 pointer-fine:group-hover/card:opacity-100">
                <SpellCardMenu
                    spell={spell}
                    href={href}
                    spellGroups={spellGroups}
                    actions={actions}
                />
            </div>
        </HudCard>
    );
});
