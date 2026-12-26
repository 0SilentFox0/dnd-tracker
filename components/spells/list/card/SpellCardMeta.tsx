'use client';

import { useTranslations } from 'next-intl';
import {
    Crosshair,
    Dices,
    Globe,
    HeartHandshake,
    type LucideIcon,
    Radius,
    ShieldAlert,
    Skull,
    Sword,
    User,
    Users,
} from 'lucide-react';

import { IconChip } from '@/components/common/entity/IconChip';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { SpellListRow } from '@/lib/utils/spells/list-row';
import { getSpellGroupIcon } from '@/lib/utils/spells/spell-icons';

export const TARGET_ICONS: Record<string, LucideIcon> = {
    self: User,
    ally: HeartHandshake,
    enemy: Sword,
    allyDead: Skull,
    allAlliesDead: Skull,
    area: Radius,
    template: Crosshair,
    allAllies: Users,
    allEnemies: Users,
    everyone: Globe,
};

export function SpellCardMeta({ spell }: { spell: SpellListRow }) {
    const t = useTranslations('spells.card.meta');

    const tg = useTranslator('gameTerms');

    const { targetKind, dice, save } = spell.meta;

    const GroupIcon = getSpellGroupIcon(spell.spellGroup);

    const groupName = spell.spellGroup?.name || tg('ungrouped.spellGroup');

    return (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-hud-faint-deco/40 pt-3">
            <IconChip icon={GroupIcon} label={groupName} />
            <IconChip
                icon={TARGET_ICONS[targetKind] ?? Crosshair}
                label={t(`target.${targetKind}` as 'target.self')}
            />
            {dice > 0 && (
                <IconChip icon={Dices} label={t('dice', { count: dice })} value={dice} />
            )}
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
