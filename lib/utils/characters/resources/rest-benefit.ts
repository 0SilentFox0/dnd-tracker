import { compactResources, currentHp, withHp } from './hp';
import { shortRestCharges } from './rest';

import { mergeDiceFormulas, rollDice } from '@/lib/utils/common/dice';
import type { RuleSystemRest } from '@/lib/utils/rules/systems/types/rest';
import type { CharacterResources } from '@/types/characters/state';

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

/** The short rest benefits without opening its window: short-rest charges come back, plus what the system restores and `heal` HP */
export function applyRestBenefit(
    r: CharacterResources,
    heal: number,
    maxHp: number,
    benefit?: RuleSystemRest['benefit']
): CharacterResources {
    if (r.dead) return r;

    const next: CharacterResources = {
        ...(benefit?.restore(r) ?? r),
        charges: shortRestCharges(r.charges),
    };

    const healed =
        heal > 0 ? withHp(next, currentHp(r, maxHp) + heal, maxHp) : next;

    return compactResources(healed);
}
