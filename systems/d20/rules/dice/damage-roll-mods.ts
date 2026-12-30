import {
    attackKindOf,
    attackSourceOf,
    type RollModUse,
} from '@/lib/utils/battle/kit';
import { rollDie } from '@/lib/utils/common/dice';
import type { Rng } from '@/lib/utils/common/rng';
import type {
    DamageDiceAdjust,
    DamageDiceCtx,
} from '@/lib/utils/rules/systems/types';
import {
    claim,
    lineOf,
    type RollModEntry,
    rollModsFor,
    sumOf,
    trackerOf,
} from '@/systems/_shared/rules/d20roll/roll-mods';
import type { LogLine } from '@/types/text';

export function applyDamageRollMods(i: {
    rolls: number[];
    slots: number[];
    mods: RollModEntry[];
    rng: Rng;
}): {
    rolls: number[];
    rerolled: boolean;
    uses: RollModUse[];
    lines: LogLine[];
} {
    let rolls = i.rolls;

    let rerolled = false;

    const { uses, lines, spent, record, ofMode } = trackerOf(i.mods);

    for (const m of ofMode('reroll')) {
        const below = m.effect.below ?? 0;

        if (!rolls.some((r) => r <= below) || !claim(m, spent)) continue;

        const next = rolls.map((r, idx) =>
            r <= below && i.slots[idx] ? rollDie(i.slots[idx], i.rng) : r
        );

        lines.push(lineOf('reroll', m, rolls.join('+'), next.join('+')));
        rolls = next;
        rerolled = true;
        record(m);
    }

    for (const m of ofMode('keepHigher')) {
        if (!rolls.length || !claim(m, spent)) continue;

        const second = rolls.map((_, idx) =>
            i.slots[idx] ? rollDie(i.slots[idx], i.rng) : 0
        );

        if (sumOf(second) > sumOf(rolls)) {
            lines.push(lineOf('keepHigher', m, sumOf(rolls), sumOf(second)));
            rolls = second;
            rerolled = true;
            record(m);
        }
    }

    for (const m of ofMode('floor')) {
        const min = m.effect.min ?? 1;

        const next = rolls.map((r, idx) => {
            const lowest = Math.min(min, i.slots[idx] ?? min);

            return r < lowest ? lowest : r;
        });

        if (next.every((r, idx) => r === rolls[idx]) || !claim(m, spent))
            continue;

        lines.push(lineOf('floor', m, rolls.join('+'), next.join('+')));
        rolls = next;
        record(m);
    }

    return { rolls, rerolled, uses, lines };
}

export function adjustDamageDice(c: DamageDiceCtx): DamageDiceAdjust {
    const mods = rollModsFor({
        participants: c.participants,
        holderId: c.attackerId,
        roll: 'damage',
        event: {
            type: 'hit',
            actorId: c.attackerId,
            targetId: c.targetId,
            attackKind: attackKindOf(c.attack.type),
            ...attackSourceOf(c.attack),
            damage: 0,
            damageType: c.attack.damageType,
            ...(c.attack.traits?.length && { attackTraits: c.attack.traits }),
        },
        round: c.round,
        map: c.map,
        rules: c.rules,
    });

    return applyDamageRollMods({
        rolls: c.rolls,
        slots: c.slots,
        mods,
        rng: c.rng,
    });
}
