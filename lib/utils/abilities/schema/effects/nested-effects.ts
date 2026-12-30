import type { CheckEffect, Effect, NonRandomEffect } from './effects';

const CHECK_BRANCHES = [
    'criticalSuccess',
    'success',
    'failure',
    'criticalFailure',
] as const;

export type CheckBranch = (typeof CHECK_BRANCHES)[number];

/** The only walk over the branches of a check */
export const checkBranches = (
    e: CheckEffect
): { key: CheckBranch; effects: NonRandomEffect[] }[] =>
    CHECK_BRANCHES.map((key) => ({ key, effects: e[key] ?? [] }));

export function nestedEffects(e: {
    kind: string;
}): NonRandomEffect[] | null {
    if (e.kind === 'randomOf')
        return (e as Extract<Effect, { kind: 'randomOf' }>).options;

    if (e.kind === 'when') {
        const w = e as Extract<Effect, { kind: 'when' }>;

        return [...w.then, ...(w.else ?? [])];
    }

    if (e.kind === 'check') {
        return checkBranches(e as CheckEffect).flatMap((b) => b.effects);
    }

    return null;
}

export const hasCheck = (effects: readonly { kind: string }[]): boolean =>
    effects.some(
        (e) => e.kind === 'check' || hasCheck(nestedEffects(e) ?? [])
    );

export const hasStrikeBack = (effects: readonly { kind: string }[]): boolean =>
    effects.some(
        (e) =>
            e.kind === 'strikeBack' || hasStrikeBack(nestedEffects(e) ?? [])
    );

/** A check somewhere inside has a branch only degrees of success reach */
export const hasCriticalBranch = (
    effects: readonly { kind: string }[]
): boolean =>
    effects.some((e) => {
        const c = e as CheckEffect;

        return (
            (e.kind === 'check' &&
                !!(c.criticalSuccess?.length || c.criticalFailure?.length)) ||
            hasCriticalBranch(nestedEffects(e) ?? [])
        );
    });
