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

import { useTranslator } from '@/lib/i18n/use-translator';
import type { SpellCardModel } from '@/lib/utils/spells/card-model';
import { getSpellGroupIcon } from '@/lib/utils/spells/spell-icons';
import type { Spell } from '@/types/spells';

const TARGET_ICONS: Record<string, LucideIcon> = {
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

function MetaIcon({
    icon: Icon,
    label,
    children,
}: {
    icon: LucideIcon;
    label: string;
    children?: string | number;
}) {
    return (
        <span
            title={label}
            className="inline-flex min-w-0 items-center gap-1.5 text-xs text-hud-muted"
        >
            <Icon aria-hidden className="size-4 shrink-0" />
            <span className="truncate">{label}</span>
            {children !== undefined && (
                <b className="hud-num text-hud-ink">{children}</b>
            )}
        </span>
    );
}

export function SpellCardMeta({
    spell,
    model,
}: {
    spell: Spell;
    model: SpellCardModel;
}) {
    const t = useTranslations('spells.card.meta');

    const tg = useTranslator('gameTerms');

    const { targetKind, dice, save } = model.meta;

    const GroupIcon = getSpellGroupIcon(spell.spellGroup);

    const groupName = spell.spellGroup?.name || tg('ungrouped.spellGroup');

    return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <MetaIcon icon={GroupIcon} label={groupName} />
            <MetaIcon
                icon={TARGET_ICONS[targetKind] ?? Crosshair}
                label={t(`target.${targetKind}` as 'target.self')}
            />
            {dice > 0 && (
                <MetaIcon icon={Dices} label={t('dice', { count: dice })}>
                    {dice}
                </MetaIcon>
            )}
            {save && (
                <MetaIcon icon={ShieldAlert} label={t('save')}>
                    {tg(`abilities.${save}.short` as 'abilities.strength.short')}
                </MetaIcon>
            )}
        </div>
    );
}
