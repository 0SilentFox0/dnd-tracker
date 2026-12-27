import { compactResources, currentHp, withHp } from './hp';
import { type CopiesContext, editCopies } from './magic';
import { clampPool, resetPools } from './pools';
import { keptOnRest } from './rest';

import { isMagicPool } from '@/lib/utils/battle/spell/pay/keys';
import { applyHpChange } from '@/lib/utils/characters/hp';
import { clamp } from '@/lib/utils/common/clamp';
import { isConsumablePool } from '@/lib/utils/items/pools';
import type { ResourcePoolSpec } from '@/lib/utils/rules/systems/types';
import type { AbilityPool } from '@/types/battle';
import type {
    ResourcesEditBody,
    ResourcesStored,
} from '@/types/characters/operations';

type EditedPools = Record<
    string,
    Pick<AbilityPool, 'max' | 'rest' | 'volatile'> & { regain?: number }
>;

function editSlotsSpent(
    r: ResourcesStored,
    patch: NonNullable<ResourcesEditBody['slotsSpent']>,
    slotMax: Record<string, number>
): ResourcesStored {
    const slotsSpent = { ...r.slotsSpent };

    for (const [key, spent] of Object.entries(patch)) {
        const max = slotMax[key];

        if (max === undefined) continue;

        const n = clamp(spent, 0, max);

        if (n === 0) delete slotsSpent[key];
        else slotsSpent[key] = n;
    }

    return { ...r, slotsSpent };
}

function editCharges(
    r: ResourcesStored,
    patch: NonNullable<ResourcesEditBody['charges']>,
    pools: EditedPools
): ResourcesStored {
    const charges = { ...r.charges };

    for (const [key, used] of Object.entries(patch)) {
        const pool = pools[key];

        if (!pool || isConsumablePool(key)) continue;

        // a reserve that starts every battle anew is never stored
        if (isMagicPool(key) && pool.volatile) continue;

        const n = clamp(used, 0, pool.max);

        if (n === 0) delete charges[key];
        else
            charges[key] = {
                used: n,
                rest: pool.rest,
                ...(pool.regain && { regain: pool.regain }),
            };
    }

    return { ...r, charges };
}

export function editResources(
    r: ResourcesStored,
    patch: ResourcesEditBody,
    maxHp?: number,
    pools: EditedPools = {},
    opts: {
        pools?: readonly ResourcePoolSpec[];
        characteristics?: unknown;
        tempHp?: boolean;
        slotMax?: Record<string, number>;
        scales?: readonly { id: string; min: number; max: number }[];
        copies?: CopiesContext;
    } = {}
): ResourcesStored {
    const specs = opts.pools ?? [];

    const row = { characteristics: opts.characteristics, resources: r };

    if (patch.reset)
        return compactResources({
            ...resetPools(r, specs, row),
            ...keptOnRest(r),
        });

    let next: ResourcesStored = { ...r };

    if (patch.tempHp !== undefined && opts.tempHp !== false)
        next.tempHp = patch.tempHp;

    for (const [key, value] of Object.entries(patch.pools ?? {})) {
        const spec = specs.find((s) => s.key === key);

        if (spec) next = { ...next, [key]: clampPool(spec, row, value) };
    }

    if (patch.exhaustion !== undefined) next.exhaustion = patch.exhaustion;

    if (patch.hp !== undefined)
        next =
            maxHp === undefined
                ? { ...next, hp: patch.hp }
                : withHp(next, patch.hp, maxHp);

    if (patch.hpChange && maxHp !== undefined) {
        const { hp, tempHp } = applyHpChange(
            {
                hp: currentHp(next, maxHp),
                max: maxHp,
                temp: opts.tempHp === false ? 0 : (next.tempHp ?? 0),
            },
            patch.hpChange
        );

        next = withHp(
            opts.tempHp === false ? next : { ...next, tempHp },
            hp,
            maxHp
        );
    }

    if (patch.dead === true)
        next = { ...next, dead: true, hp: 0, tempHp: undefined };

    if (patch.dead === false)
        next = { ...next, dead: undefined, ...(next.hp === 0 && { hp: 1 }) };

    if (patch.slotsSpent && opts.slotMax)
        next = editSlotsSpent(next, patch.slotsSpent, opts.slotMax);

    for (const [id, value] of Object.entries(patch.scales ?? {})) {
        const scale = opts.scales?.find((s) => s.id === id);

        if (scale)
            next.scales = {
                ...next.scales,
                [id]: clamp(value, scale.min, scale.max),
            };
    }

    if (patch.charges) next = editCharges(next, patch.charges, pools);

    if (patch.copies && opts.copies)
        next = editCopies(next, patch.copies, opts.copies);

    return compactResources(next);
}
