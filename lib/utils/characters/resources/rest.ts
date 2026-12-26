import { compactResources } from './hp';
import { restPools } from './pools';

import type { Ruleset } from '@/lib/utils/rules/schema';
import type { ResourcePoolSpec } from '@/lib/utils/rules/systems/types';
import type {
    RestKind,
    RuleSystemRest,
} from '@/lib/utils/rules/systems/types/rest';
import type { HeroClassEntry } from '@/types/characters/hero-classes';
import type { CharacterResources } from '@/types/characters/state';

export type RestAction = RestKind | 'close';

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

/** A base without rests gives back at a new session what is counted per rest, or it would stay spent for ever */
export const sessionCharges = (r: CharacterResources): CharacterResources =>
    compactResources({ ...r, charges: longRestCharges(r.charges) });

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

    // a system builds its own answer; the scales are the core's
    return compactResources(
        r.scales ? { ...rested, scales: r.scales } : rested
    );
}
