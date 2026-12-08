'use client';

import { useTranslations } from 'next-intl';

import { HeartBadge, ShieldBadge } from '@/components/common/badges';
import { ZoomableEntityIcon } from '@/components/common/entity/ZoomableEntityIcon';
import { useCreatureTypeLabel } from '@/lib/i18n/use-creature-type';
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

    return (
        <div className="flex items-start gap-3">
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
            <div className="flex shrink-0 flex-col items-center gap-1">
                <HeartBadge value={model.hp} label={t('hp')} />
                <ShieldBadge value={model.ac} label={t('ac')} />
            </div>
        </div>
    );
}
