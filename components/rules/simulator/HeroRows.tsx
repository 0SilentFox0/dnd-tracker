'use client';

import { useSimNumbers } from './useSimNumbers';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import type {
    SideSummary,
    SimPack,
} from '@/lib/utils/battle/simulation/types';

const COLUMNS = ['downRate', 'damage', 'hpShare'] as const;

const GRID = 'sm:grid sm:grid-cols-[minmax(0,1fr)_repeat(3,7.5rem)] sm:gap-2';

/** A card per hero on a phone, a row of a table from the small breakpoint */
export function HeroRows({
    stored,
    draft,
    heroes,
}: {
    stored: SideSummary;
    draft: SideSummary | null;
    heroes: SimPack['heroes'];
}) {
    const t = useTranslator('rulesSimulator');

    const { amount, share } = useSimNumbers();

    const format = { downRate: share, damage: amount, hpShare: share };

    return (
        <div className="text-sm">
            <div
                aria-hidden
                className={`hidden py-1 text-right text-hud-muted ${GRID}`}
            >
                <span className="text-left">{t('result.hero')}</span>
                {COLUMNS.map((column) => (
                    <span key={column}>{t(`result.${column}`)}</span>
                ))}
            </div>
            <ul className="space-y-2 sm:space-y-0">
                {stored.heroes.map((hero) => {
                    const after = draft?.heroes.find((h) => h.id === hero.id);

                    return (
                        <li
                            key={hero.id}
                            className={`rounded-md border border-hud-rule p-3 sm:rounded-none sm:border-0 sm:border-t sm:px-0 sm:py-1.5 ${GRID}`}
                        >
                            <p className="truncate text-hud-ink">
                                {heroes.find((h) => h.id === hero.id)?.name}
                            </p>
                            {COLUMNS.map((column) => (
                                <p
                                    key={column}
                                    className="flex justify-between gap-2 tabular-nums sm:justify-end"
                                >
                                    <span className="text-hud-muted sm:sr-only">
                                        {t(`result.${column}`)}
                                    </span>
                                    <span>
                                        {after
                                            ? t('result.change', {
                                                  before: format[column](
                                                      hero[column]
                                                  ),
                                                  after: format[column](
                                                      after[column]
                                                  ),
                                              })
                                            : format[column](hero[column])}
                                    </span>
                                </p>
                            ))}
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
