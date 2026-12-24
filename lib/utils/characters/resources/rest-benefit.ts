import { compactResources, currentHp, withHp } from './hp';
import { shortRestCharges } from './rest';

import { mergeDiceFormulas, rollDice } from '@/lib/utils/common/dice';
import { PACT_KEY } from '@/lib/utils/spells/slot-keys';
import type { CharacterResources } from '@/types/character-state';

export interface RestBenefitSpec {
    heal?: string;
    upcastHeal?: string;
}

/** Healing dice rolled for a rest-benefit cast: the base dice plus one upcast group per slot level above the spell's */
export function restBenefitHeal(
    spec: RestBenefitSpec,
    steps: number,
    rng: () => number = Math.random
): number {
    if (!spec.heal) return 0;

    const extra =
        spec.upcastHeal && steps > 0
            ? Array.from({ length: steps }, () => spec.upcastHeal as string)
            : [];

    return rollDice(mergeDiceFormulas(spec.heal, ...extra), rng);
}

/** The Short Rest benefits without opening the Hit Dice window: short-rest charges and pact slots come back, plus `heal` HP */
export function applyRestBenefit(
    r: CharacterResources,
    heal: number,
    maxHp: number
): CharacterResources {
    if (r.dead) return r;

    const { [PACT_KEY]: _pact, ...slotsSpent } = r.slotsSpent ?? {};

    const next: CharacterResources = {
        ...r,
        slotsSpent: Object.keys(slotsSpent).length ? slotsSpent : undefined,
        charges: shortRestCharges(r.charges),
    };

    const healed =
        heal > 0 ? withHp(next, currentHp(r, maxHp) + heal, maxHp) : next;

    return compactResources(healed);
}

/** The pact slot the cast itself paid stays spent after the rest benefit refilled the pool. */
export function keepCastPactSpend(
    rested: CharacterResources,
    before: CharacterResources,
    cast: CharacterResources
): CharacterResources {
    const paid =
        (cast.slotsSpent?.[PACT_KEY] ?? 0) -
        (before.slotsSpent?.[PACT_KEY] ?? 0);

    return paid > 0
        ? {
              ...rested,
              slotsSpent: { ...rested.slotsSpent, [PACT_KEY]: paid },
          }
        : rested;
}
