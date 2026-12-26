import type { Effect, NonRandomEffect } from './effects';

export function nestedEffects(e: {
    kind: string;
}): NonRandomEffect[] | null {
    if (e.kind === 'randomOf')
        return (e as Extract<Effect, { kind: 'randomOf' }>).options;

    if (e.kind === 'when') {
        const w = e as Extract<Effect, { kind: 'when' }>;

        return [...w.then, ...(w.else ?? [])];
    }

    return null;
}
