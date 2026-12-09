'use client';

import { useTranslations } from 'next-intl';

import type { SpellCardModel } from '@/lib/utils/spells/card-model';

const COSTS = new Set(['action', 'bonusAction', 'reaction', 'long']);

export function SpellStatColumns({ model }: { model: SpellCardModel }) {
    const t = useTranslations('spells.card');

    const tc = useTranslations('spells.costs');

    const unit = useTranslations('gameTerms.distanceUnit');

    const { timeLabelKey, range } = model;

    const rangeText =
        range === 'self' ? t('self') : range && /^\d+$/.test(range) ? `${range} ${unit('ft')}` : range;

    const items = [
        {
            key: 'time',
            value: timeLabelKey && (COSTS.has(timeLabelKey) ? tc(timeLabelKey as 'action') : timeLabelKey),
        },
        { key: 'range', value: rangeText },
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
