'use client';

import { useTranslations } from 'next-intl';

import { HudPill } from '@/components/hud/page';
import type { SpellCardModel } from '@/lib/utils/spells/card-model';

export function SpellCardHeader({ model }: { model: SpellCardModel }) {
    const t = useTranslations('spells.card');

    const tg = useTranslations('gameTerms');

    const typeLine = model.school
        ? [model.school]
        : [tg(`spellLevels.${model.level}` as 'spellLevels.0')];

    return (
        <header className="min-w-0 pr-10 @3xl:pr-0">
            <p className="truncate text-sm text-hud-accent-fg">{typeLine.join(' · ')}</p>
            <h3 className="hud-sc line-clamp-2 text-lg break-words text-hud-ink @md:text-xl @3xl:text-2xl">
                {model.name}
            </h3>
            {(model.concentration || model.ritual) && (
                <div className="mt-2 flex flex-wrap gap-1">
                    {model.concentration && <HudPill>{t('concentration')}</HudPill>}
                    {model.ritual && <HudPill>{t('ritual')}</HudPill>}
                </div>
            )}
        </header>
    );
}
