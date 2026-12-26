'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import { BookOpen } from 'lucide-react';

import { SpellIcon } from '@/components/spells/SpellIcon';
import type { SpellLookup } from '@/lib/hooks/units';
import { signed } from '@/lib/utils/common/format/format';
import type { UnitListRow } from '@/lib/utils/units/view/list-row';
import type { BookSpell } from '@/types/content/spells';


type Caster = Pick<UnitListRow, 'spellcasting' | 'knownSpells'>;

function resolveSpells(unit: Caster, lookup: SpellLookup): BookSpell[] {
    const ids = new Set([
        ...(unit.spellcasting?.spells ?? []).map(s => s.spellId),
        ...(unit.knownSpells ?? []),
    ]);

    return [...ids].flatMap(id => lookup(id) ?? []);
}

function byLevel(spells: BookSpell[]): Array<[number, BookSpell[]]> {
    const groups = new Map<number, BookSpell[]>();

    for (const spell of spells)
        groups.set(spell.level, [...(groups.get(spell.level) ?? []), spell]);

    return [...groups].sort(([a], [b]) => a - b);
}

export function UnitMagicBlock({
    unit,
    lookup,
}: {
    unit: Caster;
    lookup: SpellLookup;
}) {
    const t = useTranslations('units.card.magic');

    const tg = useTranslations('gameTerms.abilities');

    const { spellcasting } = unit;

    const groups = useMemo(
        () => byLevel(resolveSpells(unit, lookup)),
        [unit, lookup]
    );

    if (!groups.length && spellcasting?.dc == null && spellcasting?.attackBonus == null)
        return null;

    return (
        <section className="space-y-3">
            <div className="flex items-center gap-3 text-sm">
                <BookOpen aria-hidden className="size-5 text-hud-muted" />
                <h4 className="hud-label flex-1">
                    {t('title')}
                    {spellcasting?.ability && ` · ${tg(`${spellcasting.ability}.short`)}`}
                </h4>
                {spellcasting?.dc != null && (
                    <span className="text-xs text-hud-muted">
                        {t('dc')} <b className="hud-num text-hud-ink">{spellcasting.dc}</b>
                    </span>
                )}
                {spellcasting?.attackBonus != null && (
                    <span className="text-xs text-hud-muted">
                        {t('attack')}{' '}
                        <b className="hud-num text-hud-ink">{signed(spellcasting.attackBonus)}</b>
                    </span>
                )}
            </div>
            {groups.map(([level, spells]) => (
                <div key={level} className="space-y-1.5">
                    <h5 className="hud-label border-b border-hud-rule pb-1">
                        {level === 0 ? t('cantrips') : t('level', { level })}
                    </h5>
                    <ul className="grid grid-cols-1 gap-2">
                        {spells.map(spell => (
                            <li key={spell.id} className="flex items-center gap-3">
                                <span className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-hud-line">
                                    <SpellIcon spell={spell} size={64} className="size-full object-cover" />
                                </span>
                                <span data-testid="magic-spell" className="min-w-0 text-base break-words text-hud-ink">
                                    {spell.name}
                                </span>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </section>
    );
}
