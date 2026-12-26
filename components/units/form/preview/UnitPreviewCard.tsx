'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { Footprints, Heart, Shield, Star } from 'lucide-react';

import { EntityPreviewCard } from '@/components/common/entity/EntityPreviewCard';
import {
    type IconStatItem,
    IconStatRow,
} from '@/components/common/entity/IconStatRow';
import { useCreatureTypeLabel } from '@/lib/i18n/react/use-creature-type';
import { useText } from '@/lib/i18n/react/use-text';
import { cn } from '@/lib/utils';
import { signed } from '@/lib/utils/common/format/format';
import type { RuleSystemDefinition } from '@/lib/utils/rules/systems/types';
import {
    type UnitCardModel,
    unitCardModel,
} from '@/lib/utils/units/view/card-model';
import type { Unit } from '@/types/content/units';

function PreviewScores({ scores }: Pick<UnitCardModel, 'scores'>) {
    const text = useText();

    if (scores.length === 0) return null;

    return (
        <ul
            className={cn(
                'grid',
                scores.length > 6 ? 'grid-cols-5' : 'grid-cols-6',
                'gap-1 border-t border-hud-rule pt-3 text-center'
            )}
        >
            {scores.map(({ key, short, value, mod }) => (
                <li key={key} className="min-w-0">
                    <span className="block text-xs text-hud-muted">
                        {text(short)}
                    </span>
                    <b className="hud-num block text-base text-hud-ink">
                        {value}
                    </b>
                    {mod !== undefined && (
                        <span className="block text-xs text-hud-muted">
                            {signed(mod)}
                        </span>
                    )}
                </li>
            ))}
        </ul>
    );
}

export function UnitPreviewCard({
    data,
    system,
}: {
    data: Partial<Unit>;
    system?: RuleSystemDefinition;
}) {
    const t = useTranslations('units.card');

    const tm = useTranslations('gameTerms.monster');

    const text = useText();

    const creatureTypeLabel = useCreatureTypeLabel();

    const card = useMemo(
        () => unitCardModel({ name: '', ...data } as Unit, system),
        [data, system]
    );

    const { creatureType, size } = card.typeLine;

    const eyebrow = [
        card.level === null ? null : t('level', { level: card.level }),
        creatureType ? creatureTypeLabel(creatureType) : null,
        size ? tm(`sizes.${size}`) : null,
    ]
        .filter(Boolean)
        .join(' · ');

    const items: Array<IconStatItem | null> = [
        card.ac === null
            ? null
            : { icon: Shield, value: card.ac, label: t('stats.ac') },
        {
            icon: Heart,
            value: card.hp,
            label: card.hpName ? text(card.hpName) : t('stats.hp'),
        },
        card.stats.speed === null
            ? null
            : {
                  icon: Footprints,
                  value: card.stats.speed,
                  label: t('stats.speed'),
              },
        card.move
            ? {
                  icon: Footprints,
                  value: card.move.value,
                  label: text(card.move.label),
              }
            : null,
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
            <PreviewScores scores={card.scores} />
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
