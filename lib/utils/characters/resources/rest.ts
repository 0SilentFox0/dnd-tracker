import { type HitDiceEntry, restoreHitDice } from './hit-dice';
import { compactResources } from './hp';
import { restPools } from './pools';

import type { ResourcePoolSpec } from '@/lib/utils/rules/systems/types';
import { PACT_KEY } from '@/lib/utils/spells/slot-keys';
import type { CharacterResources } from '@/types/character-state';

export type RestAction = 'short' | 'long' | 'close';

function withoutKey<T>(
    record: Record<string, T> | undefined,
    drop: (key: string, value: T) => boolean
): Record<string, T> | undefined {
    return (
        record &&
        Object.fromEntries(
            Object.entries(record).filter(([k, v]) => !drop(k, v))
        )
    );
}

export function shortRestCharges(
    charges: CharacterResources['charges']
): CharacterResources['charges'] {
    const next = Object.entries(charges ?? {}).flatMap(([key, c]) => {
        if (c.rest === 'short') return [];

        const left = c.rest === 'long' && c.regain ? c.used - c.regain : c.used;

        return left > 0 ? [[key, { ...c, used: left }] as const] : [];
    });

    return charges && Object.fromEntries(next);
}

/** Every use counted per rest comes back; a charge that never recharges stays spent */
const longRestCharges = (charges: CharacterResources['charges']) =>
    withoutKey(charges, (_k, c) => c.rest !== null);

/** A base without rests gives back at a new session what is counted per rest, or it would stay spent for ever */
export const sessionCharges = (r: CharacterResources): CharacterResources =>
    compactResources({ ...r, charges: longRestCharges(r.charges) });

export function applyRest(
    action: RestAction,
    r: CharacterResources,
    opts: {
        pool: HitDiceEntry[];
        longRestHitDice: 'half' | 'all';
        pools?: readonly ResourcePoolSpec[];
    }
): CharacterResources {
    if (action === 'close')
        return compactResources({ ...r, shortRestOpen: undefined });

    if (r.dead) return r;

    if (action === 'short') {
        return compactResources({
            ...r,
            slotsSpent: withoutKey(r.slotsSpent, (k) => k === PACT_KEY),
            charges: shortRestCharges(r.charges),
            shortRestOpen: true,
        });
    }

    return compactResources({
        hitDiceSpent: restoreHitDice(
            r.hitDiceSpent,
            opts.pool,
            opts.longRestHitDice
        ),
        exhaustion: Math.max(0, (r.exhaustion ?? 0) - 1),
        charges: longRestCharges(r.charges),
        ...restPools(r, opts.pools ?? []),
    });
}
