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
import { parseWfrpSheetExtra } from '@/systems/wfrp/rules/sheet-test/extra';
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
    presetRoll = 33,
    extra?: object
): SheetPercentileRollResult => {
    const r = rollWfrpSheetTest({
        participant,
        character: { characteristics },
        body: { kind: 'test', ...body } as never,
        extra,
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

describe('situational mods on the sheet', () => {
    const fearMod = withMods({
        kind: 'wfrpTestMod',
        test: 'cool',
        advantage: 'advantage',
        when: 'fear',
    });

    it('a plain Cool test ignores a when-fear mod', () => {
        expect(roll(fearMod, { skill: 'cool' }).mode).toBe('normal');
    });

    it('a declared situation switches it on and is reported', () => {
        const r = roll(fearMod, { skill: 'cool' }, 33, {
            situations: ['fear'],
        });

        expect(r.mode).toBe('advantage');
        expect(r.situations).toEqual(['fear']);
    });
});

describe('parseWfrpSheetExtra situations', () => {
    it('accepts known situations, at most ten', () => {
        expect(parseWfrpSheetExtra({ situations: ['begging', 'fear'] })).toEqual(
            { situations: ['begging', 'fear'] }
        );
        expect(
            parseWfrpSheetExtra({ situations: Array(11).fill('begging') })
        ).toBeUndefined();
    });

    it('rejects engine-only and unknown keys', () => {
        expect(parseWfrpSheetExtra({ situations: ['magick'] })).toBeUndefined();
        expect(
            parseWfrpSheetExtra({ situations: ['corruption'] })
        ).toBeUndefined();
        expect(parseWfrpSheetExtra({ situations: ['nope'] })).toBeUndefined();
    });
});

describe('wfrpTestMod unitsSl in sheet tests', () => {
    const tradesman = withMods({ kind: 'wfrpTestMod', test: 'cool', unitsSl: true });

    it('a success takes the unit die when it beats the SL', () => {
        const r = roll(tradesman, { skill: 'cool' }, 37);

        expect(r.sl).toBe(7);
        expect(r.unitsUsed).toBe(true);
    });

    it('a failure keeps the SL and reports no unit die', () => {
        const base = roll(withMods(), { skill: 'cool' }, 77);

        const r = roll(tradesman, { skill: 'cool' }, 77);

        expect(r.sl).toBe(base.sl);
        expect(r.unitsUsed).toBeUndefined();
    });

    it('a mod without unitsSl behaves as before', () => {
        const r = roll(withMods({ kind: 'wfrpTestMod', test: 'cool', sl: 1 }), {
            skill: 'cool',
        });

        expect(r.unitsUsed).toBeUndefined();
    });
});
