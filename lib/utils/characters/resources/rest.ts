import { compactResources } from './hp';
import { restPools } from './pools';

import { isMagicPool, MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResourcePoolSpec } from '@/lib/utils/rules/systems/types';
import type {
    RestKind,
    RuleSystemRest,
} from '@/lib/utils/rules/systems/types/rest';
import type { HeroClassEntry } from '@/types/characters/hero-classes';
import type { CharacterResources } from '@/types/characters/state';

export type RestAction = RestKind | 'close';

/** The core's own entries: a rest or a reset of the sheet leaves them whatever a system builds */
const KEPT_ON_REST = ['scales', 'copies'] as const;

export const keptOnRest = (r: CharacterResources): CharacterResources =>
    Object.fromEntries(
        KEPT_ON_REST.flatMap((key) => (r[key] ? [[key, r[key]]] : []))
    );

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
    charges &&
    Object.fromEntries(
        Object.entries(charges).filter(([, c]) => c.rest === null)
    );

/** A base without rests gives back at a new session what is counted per rest, or it would stay spent for ever; magic reserves wait for a rest */
export function sessionCharges(r: CharacterResources): CharacterResources {
    const magic = Object.entries(r.charges ?? {}).filter(([key]) =>
        isMagicPool(key)
    );

    const charges = r.charges && {
        ...longRestCharges(r.charges),
        ...Object.fromEntries(magic),
    };

    return compactResources({ ...r, charges });
}

/** The rest of a base without rests of its own: mana comes back, everything else waits for its own rules */
export function restoreMana(r: CharacterResources): CharacterResources {
    const { [MANA_KEY]: spent, ...charges } = r.charges ?? {};

    return spent ? compactResources({ ...r, charges }) : r;
}

export function applyRest(
    action: RestAction,
    r: CharacterResources,
    opts: {
        rest: RuleSystemRest;
        rules: Ruleset;
        classes: readonly HeroClassEntry[];
        pools?: readonly ResourcePoolSpec[];
    }
): CharacterResources {
    if (action === 'close')
        return compactResources({ ...r, shortRestOpen: undefined });

    if (r.dead || !opts.rest.apply) return r;

    const period = action === 'short' ? shortRestCharges : longRestCharges;

    const rested = opts.rest.apply(
        action,
        { ...r, charges: period(r.charges) },
        {
            classes: opts.classes,
            kept: restPools(r, opts.pools ?? []),
            rules: opts.rules,
        }
    );

    return compactResources({ ...rested, ...keptOnRest(r) });
}
