'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Footprints, Heart, Shield, Star } from 'lucide-react';

import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import {
    type IconStatItem,
    IconStatRow,
} from '@/components/common/entity/IconStatRow';
import { useCreatureTypeLabel } from '@/lib/i18n/use-creature-type';
import { signed } from '@/lib/utils/common/format';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import { unitCardModel } from '@/lib/utils/units/card-model';
import type { Unit } from '@/types/units';

export function UnitPreviewCard({
    data,
    system,
}: {
    data: Partial<Unit>;
    system?: RuleSystemDefinition;
}) {
    const t = useTranslations('units.card');

    const tm = useTranslations('gameTerms.monster');

    const ta = useTranslations('gameTerms.abilities');

    const creatureTypeLabel = useCreatureTypeLabel();

    const card = useMemo(
        () => unitCardModel({ name: '', ...data } as Unit, system),
        [data, system]
    );

    const { creatureType, size } = card.typeLine;

    const eyebrow = [
        t('level', { level: card.level }),
        creatureType ? creatureTypeLabel(creatureType) : null,
        size ? tm(`sizes.${size}`) : null,
    ]
        .filter(Boolean)
        .join(' · ');

    const items: Array<IconStatItem | null> = [
        { icon: Shield, value: card.ac, label: t('stats.ac') },
        { icon: Heart, value: card.hp, label: t('stats.hp') },
        { icon: Footprints, value: card.stats.speed, label: t('stats.speed') },
        card.stats.cr
            ? { icon: Star, value: card.stats.cr, label: t('stats.cr') }
            : null,
    ];

    return (
        <EntityPreviewCard
            heading={{ name: card.name, title: card.name || '…', eyebrow }}
            portrait={{ src: card.avatar }}
        >
            <IconStatRow items={items} />
            <ul className="grid grid-cols-6 gap-1 border-t border-hud-rule pt-3 text-center">
                {card.abilities.map(({ key, score, mod }) => (
                    <li key={key} className="min-w-0">
                        <span className="block text-xs text-hud-muted uppercase">
                            {ta(`${key}.short`)}
                        </span>
                        <b className="hud-num block text-base text-hud-ink">
                            {score}
                        </b>
                        <span className="block text-xs text-hud-muted">
                            {signed(mod)}
                        </span>
                    </li>
                ))}
            </ul>
            {card.actions.length > 0 && (
                <ul className="space-y-1 border-t border-hud-rule pt-3 text-sm text-hud-ink/90">
                    {card.actions.map((a, i) => (
                        <li key={i} className="flex justify-between gap-2">
                            <span className="truncate">{a.name}</span>
                            <span className="hud-num shrink-0 text-hud-muted">
                                {signed(a.toHit)} · {a.damage}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </EntityPreviewCard>
    );
}
