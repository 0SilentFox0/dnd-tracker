import { type WfrpRulesRef, wfrpExt } from '../extensions';
import { woundsBreakdown, woundsChange, woundsMax } from './derive';
import type { CharacteristicModifiers } from './extension-types';
import type { CharacteristicKey, Characteristics } from './keys';
import { omitParts, partKeys } from './readers';

import { clamp } from '@/lib/utils/common/clamp';

const foldsOf = (c: Characteristics, rules?: WfrpRulesRef) =>
    (wfrpExt(rules).characteristicFolds ?? []).map((f) => ({
        ...f.modifiers(c),
        woundsLine: f.woundsLine,
    }));

export function modifiersOf(
    c: Characteristics,
    rules?: WfrpRulesRef
): CharacteristicModifiers {
    const out = {
        characteristics: {} as CharacteristicModifiers['characteristics'],
        move: 0,
        maxWounds: 0,
    };

    for (const mods of foldsOf(c, rules)) {
        out.move += mods.move;
        out.maxWounds += mods.maxWounds;

        for (const [key, amount] of Object.entries(mods.characteristics) as [
            CharacteristicKey,
            number,
        ][])
            out.characteristics[key] =
                (out.characteristics[key] ?? 0) + amount;
    }

    return out;
}

/** Bakes the modifiers of the groups into base/advances/move and drops their sheet-only state; a second pass changes nothing */
export function foldCharacteristics(
    c: Characteristics,
    rules?: WfrpRulesRef
): Characteristics {
    const mods = modifiersOf(c, rules);

    const base = { ...c.base };

    const advances = { ...c.advances };

    for (const [key, amount] of Object.entries(mods.characteristics) as [
        CharacteristicKey,
        number,
    ][]) {
        const target = clamp(c.base[key] + c.advances[key] + amount, 1, 200);

        base[key] = clamp(target - c.advances[key], 1, 100);
        advances[key] = target - base[key];
    }

    return {
        ...omitParts(c, partKeys((r) => r.sheetOnly)),
        base,
        advances,
        move: clamp(c.move + mods.move, 1, 12),
    };
}

/** Max Wounds of a stored hero, with a line per group that changes them */
export function heroWounds(
    c: Characteristics,
    rules?: WfrpRulesRef
): { max: number; breakdown: ReturnType<typeof woundsBreakdown> } {
    const folded = foldCharacteristics(c, rules);

    const changes = foldsOf(c, rules).filter((f) => f.maxWounds !== 0);

    return {
        max: woundsMax(
            folded,
            changes.reduce((sum, f) => sum + f.maxWounds, 0)
        ),
        breakdown: [
            ...woundsBreakdown(folded),
            ...changes.map((f) => woundsChange(f.woundsLine, f.maxWounds)),
        ],
    };
}

