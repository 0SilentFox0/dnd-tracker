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

    const { castingTime, range } = model;

    const items: Array<IconStatItem | null> = [
        castingTime
            ? {
                  icon: Clock,
                  value: COSTS.has(castingTime)
                      ? tc(castingTime as 'action')
                      : castingTime,
                  label: t('stats.time'),
              }
            : null,
        range
            ? {
                  icon: Target,
                  value:
                      range === 'self'
                          ? t('self')
                          : `${range} ${unit('ft')}`,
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

    const present = items.filter((i): i is IconStatItem => i !== null);

    return present.length ? <IconStatRow items={present} /> : null;
}
