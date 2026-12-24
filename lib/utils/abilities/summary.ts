import { type OwnerKind, readAbilities } from './read';
import { AbilitySchema } from './schema';
import { type AbilityFlowSummary } from './segments';
import { summarizeAbility, summarizeDraft } from './summarize-ability';

export type { AbilityFlowSummary };
export { summarizeAbility, summarizeDraft };

export function abilitySummary(
    kind: OwnerKind,
    row: { id: string; abilities?: unknown }
): AbilityFlowSummary[] {
    return readAbilities(kind, row)
        .abilities.filter((a) => AbilitySchema.safeParse(a).success)
        .map(summarizeAbility);
}

/** Replaces heavy ability/legacy columns of a list row with short summary lines. */
export function withAbilitySummary<
    T extends { id: string; abilities?: unknown },
    K extends keyof T = never,
>(kind: OwnerKind, row: T, drop: readonly K[] = []) {
    const summary = abilitySummary(kind, row);

    const rest = { ...row } as Record<string, unknown>;

    delete rest.abilities;

    for (const k of drop) delete rest[k as string];

    return { ...(rest as Omit<T, 'abilities' | K>), abilitySummary: summary };
}
