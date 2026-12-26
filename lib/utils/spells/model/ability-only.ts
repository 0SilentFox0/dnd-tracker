import {
    ABILITY_ONLY_EFFECTS,
    CheckSchema,
} from '@/lib/utils/abilities/schema/effects/effects';

const KINDS: ReadonlySet<unknown> = new Set(
    [...ABILITY_ONLY_EFFECTS, CheckSchema].map((s) => s.shape.kind.value)
);

/** True when no nested spell list holds a kind of abilities only; a granted ability may */
export function freeOfAbilityOnlyKinds(value: unknown): boolean {
    if (Array.isArray(value)) return value.every(freeOfAbilityOnlyKinds);

    if (!value || typeof value !== 'object') return true;

    return (
        !KINDS.has((value as { kind?: unknown }).kind) &&
        Object.entries(value).every(
            ([key, child]) =>
                key === 'ability' ||
                key === 'abilities' ||
                freeOfAbilityOnlyKinds(child)
        )
    );
}
