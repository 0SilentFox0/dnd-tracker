'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { PrintPageShell } from '@/components/common/shell/PrintPageShell';
import { SpellPrintCard } from '@/components/spells/list/SpellPrintCard';
import { groupDisplayName } from '@/lib/constants/content/ungrouped';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import {
    convertGroupedSpellsToArray,
    groupSpellsByGroupAndLevel,
} from '@/lib/utils/spells/spells';
import type { Spell } from '@/types/content/spells';

interface PrintSpellsPageClientProps {
    campaignName: string;
    initialSpells: Spell[];
}

export function PrintSpellsPageClient({
    campaignName,
    initialSpells,
}: PrintSpellsPageClientProps) {
    const t = useTranslations('spells.print');

    const tg = useTranslator('gameTerms');

    const groupedSpells = useMemo(
        () =>
            convertGroupedSpellsToArray(
                groupSpellsByGroupAndLevel(initialSpells)
            ),
        [initialSpells]
    );

    return (
        <PrintPageShell
            title={t('title', { campaignName })}
            hint={t('hint')}
            button={t('button')}
            empty={groupedSpells.length === 0 ? t('empty') : null}
        >
            {groupedSpells.map(([groupName, levels]) => {
                const totalSpells = levels.reduce(
                    (sum, [, spells]) => sum + spells.length,
                    0
                );

                return (
                    <section key={groupName} className="print-section mb-8">
                        <div className="mb-4 flex items-baseline gap-3 border-b py-3">
                            <h2 className="text-xl font-semibold">
                                {groupDisplayName(
                                    groupName,
                                    tg('ungrouped.spellGroup')
                                )}
                            </h2>
                            <span className="text-sm text-muted-foreground">
                                {t('count', { count: totalSpells })}
                            </span>
                        </div>

                        {levels.map(([level, levelSpells]) => (
                            <div key={level} className="mb-6">
                                <h3 className="mb-2 text-base font-semibold tracking-wide text-muted-foreground uppercase">
                                    {tg(`spellLevels.${level}`)}
                                    <span className="ml-2 text-xs font-normal">
                                        ({levelSpells.length})
                                    </span>
                                </h3>
                                <div className="flex flex-col gap-3">
                                    {levelSpells.map((spell) => (
                                        <div
                                            key={spell.id}
                                            className="print-card"
                                        >
                                            <SpellPrintCard spell={spell} />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </section>
                );
            })}
        </PrintPageShell>
    );
}
