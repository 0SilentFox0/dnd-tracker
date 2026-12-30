'use client';

import { useTranslations } from 'next-intl';

import { SpellPrice } from '@/components/spells/SpellPrice';
import { useSpellFacts } from '@/lib/hooks/spells';
import type { PricedSpell } from '@/lib/utils/battle/spell/pay/choice';
import type { SpellCardModel } from '@/lib/utils/spells/card-model';

export function SpellStatColumns({
    model,
    spell,
}: {
    model: SpellCardModel;
    spell: PricedSpell;
}) {
    const t = useTranslations('spells.card');

    const { time, range } = useSpellFacts()(model);

    const items = [
        { key: 'time', value: time },
        { key: 'range', value: range },
        { key: 'duration', value: model.duration },
        { key: 'components', value: model.components },
    ].filter((item) => item.value);

    return (
        <>
            {items.length > 0 && (
                <dl className="flex flex-wrap border-y border-hud-faint-deco/40 py-3">
                    {items.map((item) => (
                        <div
                            key={item.key}
                            className="min-w-32 flex-1 border-l border-hud-faint-deco/40 px-3 text-center first:border-l-0"
                        >
                            <dd className="text-lg break-words text-hud-ink">{item.value}</dd>
                            <dt className="text-xs text-hud-muted">
                                {t(`stats.${item.key}` as 'stats.time')}
                            </dt>
                        </div>
                    ))}
                </dl>
            )}
            <SpellPrice spell={spell} />
        </>
    );
}
