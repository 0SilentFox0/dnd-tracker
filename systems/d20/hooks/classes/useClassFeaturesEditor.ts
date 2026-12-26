import { useState } from 'react';

import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { useErrorTotals } from '@/lib/hooks/common';
import type { Choice } from '@/systems/d20/types/choices';
import type { ClassFeature } from '@/systems/d20/types/classes';
import type { Ability } from '@/types/abilities';

export function useClassFeaturesEditor(
    value: ClassFeature[],
    onChange: (next: ClassFeature[]) => void,
    onValidityChange?: (ok: boolean, errorCount: number) => void
) {
    const { report, drop } = useErrorTotals(onValidityChange);

    const used = new Set(value.map((f) => f.level));

    const free = Array.from(
        { length: MAX_CLASS_LEVEL },
        (_, i) => i + 1
    ).filter((l) => !used.has(l));

    const [picked, setPicked] = useState<number | null>(null);

    const [active, setActive] = useState<number | null>(null);

    const [levelErrors, setLevelErrors] = useState<Record<string, number>>({});

    const next =
        picked !== null && free.includes(picked) ? picked : (free[0] ?? null);

    const sorted = [...value].sort((a, b) => a.level - b.level);

    const current =
        active !== null && used.has(active)
            ? active
            : (sorted[0]?.level ?? null);

    const reportLevel = (key: string, count: number) => {
        report(key, count);
        setLevelErrors((p) => (p[key] === count ? p : { ...p, [key]: count }));
    };

    const hasErrors = (level: number) =>
        (levelErrors[String(level)] ?? 0) +
            (levelErrors[`choices-${level}`] ?? 0) >
        0;

    const add = () => {
        if (next === null) return;

        onChange(
            [...value, { level: next, abilities: [] }].sort(
                (a, b) => a.level - b.level
            )
        );
        setActive(next);
        setPicked(null);
    };

    const remove = (level: number) => {
        drop(String(level));
        drop(`choices-${level}`);
        setLevelErrors(
            ({ [String(level)]: _a, [`choices-${level}`]: _b, ...rest }) => rest
        );
        onChange(value.filter((f) => f.level !== level));
    };

    const setAbilities = (level: number, abilities: Ability[]) =>
        onChange(
            value.map((f) => (f.level === level ? { ...f, abilities } : f))
        );

    const setChoices = (level: number, choices: Choice[]) =>
        onChange(
            value.map((f) =>
                f.level !== level
                    ? f
                    : choices.length > 0
                      ? { ...f, choices }
                      : { level: f.level, abilities: f.abilities }
            )
        );

    return {
        free,
        next,
        sorted,
        current,
        hasErrors,
        setPicked,
        setActive,
        reportLevel,
        add,
        remove,
        setAbilities,
        setChoices,
    };
}
