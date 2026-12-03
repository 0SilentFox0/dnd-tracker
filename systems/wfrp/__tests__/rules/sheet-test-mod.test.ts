import { describe, expect, it } from 'vitest';

import { makeT } from '@/lib/i18n/test/mock-t';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { mulberry32 } from '@/lib/utils/common/rng';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { SheetTestInput } from '@/lib/utils/rules/systems/types';
import { rollWfrpSheetTest } from '@/systems/wfrp/rules/sheet-test';
import type { SheetPercentileRollResult } from '@/systems/wfrp/rules/sheet-test/types';
import type { BattleParticipant } from '@/types/battle';

const characteristics = {
    base: { int: 40, wp: 40 },
    advances: {},
    skillAdvances: { 'lore:theology': 5, cool: 5 },
};

const withMods = (...effects: object[]): BattleParticipant => {
    const p = makeParticipant({ id: 'h' });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: effects.map((e, i) =>
                resolved({
                    id: `a${i}`,
                    trigger: { event: 'passive' },
                    effects: [e],
                } as never)
            ),
        },
    };
};

const roll = (
    participant: BattleParticipant,
    body: object,
    presetRoll = 33
): SheetPercentileRollResult => {
    const r = rollWfrpSheetTest({
        participant,
        character: { characteristics },
        body: { kind: 'test', ...body } as never,
        rules: DEFAULT_RULES,
        rng: mulberry32(1),
        inspiration: false,
        t: makeT(),
        presetRoll,
    } as SheetTestInput);

    if (r.kind !== 'system') throw new Error('expected a system result');

    return r.data as unknown as SheetPercentileRollResult;
};

const lore = { skill: 'lore', spec: 'theology' };

describe('wfrpTestMod in sheet tests', () => {
    it('lore +1 SL adds one SL on a lore specialisation', () => {
        const base = roll(withMods(), lore);

        const boosted = roll(
            withMods({ kind: 'wfrpTestMod', test: 'lore', sl: 1 }),
            lore
        );

        expect(boosted.sl).toBe(base.sl + 1);
        expect(boosted.roll).toBe(base.roll);
    });

    it('a mod for another specialisation does not apply', () => {
        const base = roll(withMods(), lore);

        const other = roll(
            withMods({ kind: 'wfrpTestMod', test: 'lore:law', sl: 3 }),
            lore
        );

        expect(other.sl).toBe(base.sl);
    });

    it('difficulty step one easier from challenging acts as average', () => {
        const average = roll(withMods(), { ...lore, difficulty: 'average' });

        const stepped = roll(
            withMods({ kind: 'wfrpTestMod', test: 'lore', difficultyStep: 1 }),
            lore
        );

        expect(stepped.sl).toBe(average.sl);
    });

    it('advantage on cool switches the mode', () => {
        const r = roll(
            withMods({
                kind: 'wfrpTestMod',
                test: 'cool',
                advantage: 'advantage',
            }),
            { skill: 'cool' }
        );

        expect(r.mode).toBe('advantage');
    });

    it('a characteristic key applies to a characteristic test', () => {
        const base = roll(withMods(), { characteristic: 'wp' });

        const boosted = roll(
            withMods({ kind: 'wfrpTestMod', test: 'wp', sl: 2 }),
            { characteristic: 'wp' }
        );

        expect(boosted.sl).toBe(base.sl + 2);
    });

    it('without mods result is identical', () => {
        expect(roll(withMods(), lore)).toEqual(
            roll(makeParticipant({ id: 'h' }), lore)
        );
    });
});
