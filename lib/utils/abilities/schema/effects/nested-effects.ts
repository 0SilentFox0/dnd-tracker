import type { CheckEffect, Effect, NonRandomEffect } from './effects';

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
        const c = e as CheckEffect;

        return [...c.success, ...(c.failure ?? [])];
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
