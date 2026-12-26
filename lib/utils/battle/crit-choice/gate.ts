import type {
    CritPicker,
    CritTrigger,
    NegateOffer,
    NegatePicker,
    RiderOffer,
    RiderPicker,
} from './types';

import { rollDie } from '@/lib/utils/common/dice';
import { pick as pickRandom, type Rng } from '@/lib/utils/common/rng';
import type { HeldDieRules } from '@/lib/utils/rules/systems/types/combat';
import type { CritCatalog } from '@/types/battle/crits';

export interface SpentRider {
    holderId: string;
    effectId: string;
}

function riderPicker(opts: {
    rng: Rng;
    heldDie?: HeldDieRules;
    riderChoices?: Record<string, boolean>;
    offers: RiderOffer[];
    spent: SpentRider[];
}): RiderPicker {
    const riderSeen = new Map<string, number>();

    return (info) => {
        const held = opts.heldDie?.held(info.holder);

        if (
            !held ||
            info.total >= info.needed ||
            info.total + held.die < info.needed
        )
            return undefined;

        const holderId = info.holder.basicInfo.id;

        const base = `rider:${holderId}:${info.kind}`;

        const n = riderSeen.get(base) ?? 0;

        riderSeen.set(base, n + 1);

        const key = `${base}:${n}`;

        const bonus = rollDie(held.die, opts.rng);

        opts.offers.push({
            key,
            holderId,
            kind: info.kind,
            die: held.die,
            total: info.total,
        });

        if (!opts.riderChoices?.[key]) return undefined;

        opts.spent.push({ holderId, effectId: held.effectId });

        return { bonus, die: held.die };
    };
}

export function createCritGate(opts: {
    rng: Rng;
    heldDie?: HeldDieRules;
    choices?: Record<string, number>;
    /** Absent: a critical brings no effect and opens no choice */
    catalog?: CritCatalog;
    riderChoices?: Record<string, boolean>;
    negateChoices?: Record<string, boolean>;
}): {
    pick: CritPicker;
    triggers: CritTrigger[];
    offers: RiderOffer[];
    negations: NegateOffer[];
    spent: SpentRider[];
} {
    const triggers: CritTrigger[] = [];

    const offers: RiderOffer[] = [];

    const negations: NegateOffer[] = [];

    const negateSeen = new Map<string, number>();

    const spent: SpentRider[] = [];

    const seen = new Map<string, number>();

    const pick: CritPicker = (info) => {
        const options = opts.catalog?.effects(info.source, info.kind);

        if (!options) return undefined;

        // spends one roll even when the choice is known or nothing is left to pick: replays stay aligned
        const random = pickRandom(opts.rng, options);

        const base = `${info.source}:${info.actorId}:${info.targetId}`;

        const n = seen.get(base) ?? 0;

        seen.set(base, n + 1);

        const key = `${base}:${n}`;

        triggers.push({ ...info, key });

        const chosen = opts.choices?.[key];

        return (
            (chosen !== undefined && options.find((e) => e.id === chosen)) ||
            random
        );
    };

    const rider = riderPicker({ ...opts, offers, spent });

    const negate: NegatePicker = (info) => {
        const holderId = info.holder.basicInfo.id;

        const base = `negate:${holderId}`;

        const n = negateSeen.get(base) ?? 0;

        negateSeen.set(base, n + 1);

        const key = `${base}:${n}`;

        negations.push({
            key,
            holderId,
            actorId: info.actorId,
            cost: info.cost,
        });

        return !!opts.negateChoices?.[key];
    };

    return {
        pick: Object.assign(pick, { rider, negate }),
        triggers,
        offers,
        negations,
        spent,
    };
}
