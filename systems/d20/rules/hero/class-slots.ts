import { MAX_CLASS_LEVEL } from '@/lib/constants/characters/classes';
import { clamp } from '@/lib/utils/common/clamp';
import type { StoredSpellSlots } from '@/lib/utils/systems-kit/spells';
import {
    CASTER_LEVEL_DIVISOR,
    MULTICLASS_SLOTS,
    PACT_SLOTS,
} from '@/systems/d20/constants/classes';
import { PACT_KEY } from '@/systems/d20/constants/slots';
import type { ResolvedClassEntry } from '@/systems/d20/types/classes';

export type ClassSlots = Record<string, { max: number; level?: number }>;

const clampLevel = (level: number) =>
    clamp(Math.floor(level), 0, MAX_CLASS_LEVEL);

export function casterLevel(entries: ResolvedClassEntry[]): number {
    const casters = entries.filter(
        (e) => e.class && e.class.caster in CASTER_LEVEL_DIVISOR
    );

    if (casters.length === 0) return 0;

    if (casters.length === 1) {
        const { class: cls, level } = casters[0];

        if (cls?.caster === 'full') return clampLevel(level);

        if (cls?.caster === 'half')
            return level >= 1 ? clampLevel(Math.ceil(level / 2)) : 0;

        return level >= 3 ? clampLevel(Math.ceil(level / 3)) : 0;
    }

    const sum = casters.reduce((acc, { class: cls, level }) => {
        if (cls?.caster === 'full') return acc + level;

        if (cls?.caster === 'half') return acc + Math.ceil(level / 2);

        return acc + Math.floor(level / 3);
    }, 0);

    return clampLevel(sum);
}

export function classSpellSlots(entries: ResolvedClassEntry[]): ClassSlots {
    const slots: ClassSlots = {};

    const level = casterLevel(entries);

    if (level > 0) {
        MULTICLASS_SLOTS[level - 1].forEach((max, i) => {
            if (max > 0) slots[String(i + 1)] = { max };
        });
    }

    const pactLevel = clampLevel(
        entries
            .filter((e) => e.class?.caster === 'pact')
            .reduce((acc, e) => acc + e.level, 0)
    );

    if (pactLevel > 0) slots[PACT_KEY] = PACT_SLOTS[pactLevel - 1];

    return slots;
}

/** New class tables over a stored hero: what was spent stays spent, universal slots are not in the tables */
export function keepSpentSlots(
    next: StoredSpellSlots,
    stored: unknown
): StoredSpellSlots {
    const before = (stored ?? {}) as Partial<StoredSpellSlots>;

    const slots: StoredSpellSlots = Object.fromEntries(
        Object.entries(next).map(([key, slot]) => {
            const old = before[key];

            const spent = old ? Math.max(0, old.max - old.current) : 0;

            return [key, { ...slot, current: Math.max(0, slot.max - spent) }];
        })
    );

    return before.universal ? { ...slots, universal: before.universal } : slots;
}

export function maxSlotLevelFor(entry: ResolvedClassEntry): number {
    const slots = classSpellSlots([entry]);

    const regular = Object.keys(slots)
        .filter((k) => k !== PACT_KEY)
        .map(Number)
        .filter(Number.isFinite);

    return Math.max(0, slots[PACT_KEY]?.level ?? 0, ...regular);
}
