'use client';

import { useTranslations } from 'next-intl';

import { useCreatureTypeLabel } from '@/lib/i18n/react/use-creature-type';
import type { UnitCardModel } from '@/lib/utils/units/view/card-model';

export function UnitCardHeader({ model }: { model: UnitCardModel }) {
    const tc = useTranslations('units.card');

    const tm = useTranslations('gameTerms.monster');

    const creatureTypeLabel = useCreatureTypeLabel();

    const { creatureType, size } = model.typeLine;

    const typeLine = [
        model.level === null ? null : tc('level', { level: model.level }),
        creatureType ? creatureTypeLabel(creatureType) : null,
        size ? tm(`sizes.${size}`) : null,
    ].filter(Boolean);

    return (
        <header className="col-span-2 row-start-1 min-w-0 pr-10 pl-5 @md:col-span-1 @md:col-start-2 @md:-mb-1 @md:pl-0 @3xl:pr-0">
            {typeLine.length > 0 && (
                <p className="truncate text-sm text-hud-accent-fg">
                    {typeLine.join(' · ')}
                </p>
            )}
            <h3 className="hud-sc line-clamp-2 text-lg break-words text-hud-ink @md:text-xl @3xl:text-2xl">
                {model.name}
            </h3>
        </header>
    );
}
