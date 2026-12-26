'use client';

import { useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';

import { useTranslator } from '@/lib/i18n/react/use-translator';
import type { MechanicConflict } from '@/lib/utils/rules/mechanics/mechanic-conflicts';

/** The texts that name the module doing the same */
const MODULE_KEYS: Partial<
    Record<
        MechanicConflict['code'],
        'extraTurnModule' | 'strikeBackModule' | 'freeStrikeModule'
    >
> = {
    extraTurnTwice: 'extraTurnModule',
    strikeBackTwice: 'strikeBackModule',
    freeStrikeTwice: 'freeStrikeModule',
};

export function useConflictText(): (conflict: MechanicConflict) => string {
    const t = useTranslations('rules.customMechanics.conflicts');

    const tTerms = useTranslator('gameTerms');

    return ({ code, module }) =>
        module
            ? t(MODULE_KEYS[code] ?? code, {
                  module: tTerms(`module.${module}.name`),
              })
            : t(code);
}

export function ConflictNotes({
    conflicts,
}: {
    conflicts: readonly MechanicConflict[];
}) {
    const textOf = useConflictText();

    if (conflicts.length === 0) return null;

    return (
        <ul className="space-y-1 rounded-lg px-3 py-2 text-sm text-hud-ink shadow-[inset_0_0_0_1px_var(--color-hud-edge)]">
            {conflicts.map((c) => (
                <li key={`${c.code}-${c.module ?? ''}`} className="flex gap-2">
                    <TriangleAlert
                        aria-hidden
                        className="mt-0.5 size-4 shrink-0 text-hud-accent-fg"
                    />
                    {textOf(c)}
                </li>
            ))}
        </ul>
    );
}
