'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import { HudPill } from '@/components/hud/page';
import type { SpellFormData } from '@/components/spells/form/spell-form-defaults';
import { SpellCardStats } from '@/components/spells/list/card/SpellCardStats';
import { SpellIcon } from '@/components/spells/SpellIcon';
import { spellCardModel } from '@/lib/utils/spells/card-model';
import { spellDescriptionBody } from '@/lib/utils/spells/description-body';
import type { Spell } from '@/types/spells';

export function SpellPreviewCard({
    data,
    groupName,
}: {
    data: SpellFormData;
    groupName: string | null;
}) {
    const tc = useTranslations('spells.card');

    const tg = useTranslations('gameTerms');

    const card = useMemo(
        () =>
            spellCardModel({
                ...data,
                id: '',
                spellGroup: groupName ? { name: groupName } : null,
            } as unknown as Spell),
        [data, groupName]
    );

    const levelLabel = tg(`spellLevels.${card.level}` as 'spellLevels.0');

    const body = spellDescriptionBody(data.description ?? '');

    return (
        <EntityPreviewCard
            name={card.name}
            title={card.name || '…'}
            portrait={{
                src: card.icon,
                fallback: (
                    <SpellIcon
                        spell={{ icon: null, spellGroup: null }}
                        size={64}
                        iconClassName="size-8"
                    />
                ),
            }}
            badge={
                <HudPill tone="meta">
                    {card.level === 0
                        ? levelLabel
                        : `${tc('levelShort')} ${card.level}`}
                </HudPill>
            }
            eyebrow={card.school ?? levelLabel}
            footer={[groupName, levelLabel].filter(Boolean).join(' · ')}
        >
            <SpellCardStats model={card} />
            {body && (
                <p className="line-clamp-5 text-sm break-words text-hud-ink/90">
                    {body}
                </p>
            )}
        </EntityPreviewCard>
    );
}
