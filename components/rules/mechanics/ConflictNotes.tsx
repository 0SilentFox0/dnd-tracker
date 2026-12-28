'use client';

import { useTranslations } from 'next-intl';
import { TriangleAlert } from 'lucide-react';

import type { MechanicConflict } from '@/lib/utils/rules/mechanics/mechanic-conflicts';

export function useConflictText(): (conflict: MechanicConflict) => string {
    const t = useTranslations('rules.customMechanics.conflicts');

    return ({ code }) => t(code);
}

export function ConflictNotes<T extends { code: string }>({
    conflicts,
    textOf,
}: {
    conflicts: readonly T[];
    textOf: (conflict: T) => string;
}) {
    if (conflicts.length === 0) return null;

    return (
        <ul className="space-y-1 rounded-lg px-3 py-2 text-sm text-hud-ink shadow-[inset_0_0_0_1px_var(--color-hud-edge)]">
            {conflicts.map((c) => (
                <li key={c.code} className="flex gap-2">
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
