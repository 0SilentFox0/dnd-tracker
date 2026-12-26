'use client';

import { useTranslations } from 'next-intl';
import { Crosshair, Dices, ShieldAlert } from 'lucide-react';

import { IconChip } from '@/components/common/entity/IconChip';
import { TARGET_ICONS } from '@/components/spells/list/card/SpellCardMeta';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { SpellCardModel } from '@/lib/utils/spells/card-model';
import { getSpellGroupIcon } from '@/lib/utils/spells/spell-icons';
import type { Spell } from '@/types/content/spells';

export function SpellTagChips({ spell, model }: { spell: Spell; model: SpellCardModel }) {
    const t = useTranslations('spells.card.meta');

    const tg = useTranslator('gameTerms');

    const { targetKind, save } = model.meta;

    const GroupIcon = getSpellGroupIcon(spell.spellGroup);

    return (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <IconChip icon={GroupIcon} label={spell.spellGroup?.name || tg('ungrouped.spellGroup')} />
            <IconChip
                icon={TARGET_ICONS[targetKind] ?? Crosshair}
                label={t(`target.${targetKind}` as 'target.self')}
            />
            {model.damage && <IconChip icon={Dices} label={t('damage')} value={model.damage} />}
            {save && (
                <IconChip
                    icon={ShieldAlert}
                    label={t('save')}
                    value={tg(`abilities.${save}.short` as 'abilities.strength.short')}
                />
            )}
        </div>
    );
}
