'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { signed } from '@/lib/utils/common/format';
import type { UnitPageModel } from '@/lib/utils/units/page-model';

interface FactsPanelProps {
    facts: UnitPageModel['facts'];
    cr: { label: string | null; xp: number | null };
}

export function UnitFactsPanel({ facts, cr }: FactsPanelProps) {
    const t = useTranslations('units.view.facts');

    const tg = useTranslations('gameTerms');

    const tm = useTranslations('gameTerms.monster');

    const rows: Array<[string, ReactNode]> = [];

    if (facts.saves.length)
        rows.push([
            t('saves'),
            facts.saves
                .map(s => `${tg(`abilities.${s.key}.short`)} ${signed(s.mod)}`)
                .join(', '),
        ]);

    const senses = [
        ...facts.senses.list.map(s =>
            tm('distance', { label: tm(`senses.${s.key}`), value: s.value })
        ),
        facts.senses.passivePerception === null
            ? null
            : t('passivePerception', { value: facts.senses.passivePerception }),
    ].filter(Boolean);

    if (senses.length) rows.push([t('senses'), senses.join(', ')]);

    const movement = [
        ...facts.movement.list.map(m =>
            tm('distance', { label: tm(m.key), value: m.value })
        ),
        facts.movement.hover ? t('hover') : null,
    ].filter(Boolean);

    if (movement.length) rows.push([t('movement'), movement.join(', ')]);

    const languages = [
        facts.languages,
        facts.telepathy === null
            ? null
            : t('telepathy', { value: facts.telepathy }),
    ].filter(Boolean);

    if (languages.length) rows.push([t('languages'), languages.join(', ')]);

    if (facts.immunities.length)
        rows.push([t('immunities'), facts.immunities.join(', ')]);

    if (cr.label !== null)
        rows.push([
            t('challenge'),
            cr.xp === null ? cr.label : `${cr.label} (${t('xp', { value: cr.xp })})`,
        ]);

    if (!rows.length) return null;

    return (
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-y border-hud-faint-deco/50 py-3 sm:grid-cols-3 xl:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]">
            {rows.map(([label, value], i) => (
                <div
                    key={label}
                    className={
                        i > 0
                            ? 'min-w-0 xl:border-l xl:border-hud-faint-deco/50 xl:pl-4'
                            : 'min-w-0'
                    }
                >
                    <dt className="hud-label">{label}</dt>
                    <dd className="text-base break-words text-hud-ink">{value}</dd>
                </div>
            ))}
        </dl>
    );
}
