'use client';

import { useTranslations } from 'next-intl';
import { BookOpen, Clock, Flame, Hourglass, Target } from 'lucide-react';

import {
    type IconStatItem,
    IconStatRow,
} from '@/components/common/entity/IconStatRow';
import type { SpellCardModel } from '@/lib/utils/spells/card-model';

const COSTS = new Set(['action', 'bonusAction', 'reaction', 'long']);

export function SpellCardStats({ model }: { model: SpellCardModel }) {
    const t = useTranslations('spells.card');

    const tc = useTranslations('spells.costs');

    const unit = useTranslations('gameTerms.distanceUnit');

    const { timeLabelKey, range } = model;

    const rangeText = (value: string) =>
        value === 'self'
            ? t('self')
            : /^\d+$/.test(value)
              ? `${value} ${unit('ft')}`
              : value;

    const items: Array<IconStatItem | null> = [
        timeLabelKey
            ? {
                  icon: Clock,
                  value: COSTS.has(timeLabelKey)
                      ? tc(timeLabelKey as 'action')
                      : timeLabelKey,
                  label: t('stats.time'),
              }
            : null,
        range
            ? {
                  icon: Target,
                  value: rangeText(range),
                  label: t('stats.range'),
              }
            : null,
        model.damage
            ? {
                  icon: Flame,
                  value: model.damage,
                  label: t('stats.damage'),
                  tone: 'accent',
              }
            : null,
        model.duration
            ? { icon: Hourglass, value: model.duration, label: t('stats.duration') }
            : null,
        model.components
            ? { icon: BookOpen, value: model.components, label: t('stats.components') }
            : null,
    ];

    return <IconStatRow items={items} />;
}
