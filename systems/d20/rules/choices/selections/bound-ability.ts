import { type AbilityKey, isAbilityKey } from '@/lib/constants/abilities';
import type { Choice } from '@/systems/d20/types/choices';
import type { Ability } from '@/types/abilities';
import type { Picks } from '@/types/characters/picks';

const CHOSEN_MOD_RE = /\bchosen_mod\b/g;

const CHOSEN_SCORE_RE = /\bchosen_score\b/g;

const abbr = (key: AbilityKey) => key.slice(0, 3);

/** Chosen key, the allowed keys while nothing is picked yet, or null without a binding choice. */
export function boundAbilityOf(
    defs: readonly Choice[],
    picks: Picks
): AbilityKey | AbilityKey[] | null {
    const choice = defs.find((c) => c.bindsAbility);

    if (!choice) return null;

    const chosen = (picks[choice.id] ?? []).find((p) => isAbilityKey(p.id));

    if (chosen) return chosen.id as AbilityKey;

    const allowed =
        choice.kind === 'option'
            ? (choice.options ?? []).map((o) => o.id).filter(isAbilityKey)
            : (choice.abilities ?? []);

    return allowed.length > 0 ? allowed : null;
}

const maxOf = (names: string[]): string =>
    names.length === 1
        ? names[0]
        : `max(${names[0]}, ${maxOf(names.slice(1))})`;

function substitute(formula: string, bound: AbilityKey | AbilityKey[]) {
    const keys = Array.isArray(bound) ? bound : [bound];

    return formula
        .replace(CHOSEN_MOD_RE, maxOf(keys.map((k) => `${abbr(k)}_mod`)))
        .replace(CHOSEN_SCORE_RE, maxOf(keys.map((k) => `${abbr(k)}_score`)));
}

function walk<T>(value: T, bound: AbilityKey | AbilityKey[]): T {
    if (Array.isArray(value)) return value.map((v) => walk(v, bound)) as T;

    if (!value || typeof value !== 'object') return value;

    return Object.fromEntries(
        Object.entries(value).map(([k, v]) => [
            k,
            k === 'formula' && typeof v === 'string'
                ? substitute(v, bound)
                : walk(v, bound),
        ])
    ) as T;
}

export function withBoundAbility<T extends Ability>(
    abilities: T[],
    bound: AbilityKey | AbilityKey[] | null
): T[] {
    if (!bound || !/chosen_(mod|score)/.test(JSON.stringify(abilities)))
        return abilities;

    return walk(abilities, bound);
}
