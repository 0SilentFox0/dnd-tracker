'use client';

import { useTranslations } from 'next-intl';

import { useSpellFacts } from '@/lib/hooks/spells';
import type { SpellCardModel } from '@/lib/utils/spells/card-model';

export function SpellStatColumns({ model }: { model: SpellCardModel }) {
    const t = useTranslations('spells.card');

    const { time, range } = useSpellFacts()(model);

    const items = [
        { key: 'time', value: time },
        { key: 'range', value: range },
        { key: 'duration', value: model.duration },
        { key: 'components', value: model.components },
    ].filter((item) => item.value);

    if (!items.length) return null;

    return (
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
    );
}
