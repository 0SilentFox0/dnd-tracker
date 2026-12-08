'use client';

import { useTranslations } from 'next-intl';
import { Eye, Footprints, Skull, Star, Zap } from 'lucide-react';

import { HeartBadge, ShieldBadge } from '@/components/common/badges';
import {
    type IconStatItem,
    IconStatRow,
} from '@/components/common/entity/IconStatRow';
import { ZoomableEntityIcon } from '@/components/common/entity/ZoomableEntityIcon';
import { useCreatureTypeLabel } from '@/lib/i18n/use-creature-type';
import { signed } from '@/lib/utils/common/format';
import type { UnitCardModel } from '@/lib/utils/units/card-model';

export function UnitCardHeader({ model }: { model: UnitCardModel }) {
    const t = useTranslations('units.card.stats');

    const tc = useTranslations('units.card');

    const tm = useTranslations('gameTerms.monster');

    const creatureTypeLabel = useCreatureTypeLabel();

    const { creatureType, size } = model.typeLine;

    const typeLine = [
        tc('level', { level: model.level }),
        creatureType ? creatureTypeLabel(creatureType) : null,
        size ? tm(`sizes.${size}`) : null,
    ].filter(Boolean);

    const { stats } = model;

    const items: Array<IconStatItem | null> = [
        { icon: Zap, value: signed(stats.initiative), label: t('initiative') },
        { icon: Footprints, value: stats.speed, label: t('speed') },
        stats.cr === null
            ? null
            : { icon: Skull, value: stats.cr, label: t('cr'), tone: 'accent' },
        stats.xp === null ? null : { icon: Star, value: stats.xp, label: t('xp') },
        stats.passivePerception === null
            ? null
            : { icon: Eye, value: stats.passivePerception, label: t('perception') },
    ];

    return (
        <div className="flex flex-wrap items-start gap-x-3 gap-y-3">
            <div className="flex min-w-0 flex-1 basis-56 items-start gap-3">
                <ZoomableEntityIcon
                    src={model.avatar}
                    name={model.name}
                    size={128}
                    className="size-28 text-3xl"
                />
                <div className="min-w-0 flex-1 pt-1">
                    {typeLine.length > 0 && (
                        <p className="truncate text-xs text-hud-accent-fg">
                            {typeLine.join(' · ')}
                        </p>
                    )}
                    <h3 className="line-clamp-3 text-lg font-semibold break-words text-hud-ink">
                        {model.name}
                    </h3>
                </div>
            </div>
            <div className="ml-auto grid shrink-0 grid-cols-4 items-center justify-items-center gap-x-3 gap-y-2">
                <HeartBadge value={model.hp} label={t('hp')} />
                <ShieldBadge value={model.ac} label={t('ac')} />
                <IconStatRow items={items} className="contents" />
            </div>
        </div>
    );
}
