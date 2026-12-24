'use client';

import { useTranslations } from 'next-intl';
import { BookOpen, Clock, Flame, Hourglass, Target } from 'lucide-react';

import {
    type IconStatItem,
    IconStatRow,
} from '@/components/common/entity/IconStatRow';
import { useSpellFacts } from '@/lib/hooks/spells';
import type { SpellCardModel } from '@/lib/utils/spells/card-model';

export function SpellCardStats({ model }: { model: SpellCardModel }) {
    const t = useTranslations('spells.card');

    const { time, range } = useSpellFacts()(model);

    const items: Array<IconStatItem | null> = [
        time ? { icon: Clock, value: time, label: t('stats.time') } : null,
        range ? { icon: Target, value: range, label: t('stats.range') } : null,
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
