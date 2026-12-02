import { describe, expect, it } from 'vitest';

import { WFRP_LEGACY_INPUT } from '../legacy-input';

describe('WFRP_LEGACY_INPUT', () => {
    it('moves old top-level resource pools into pools', () => {
        expect(
            WFRP_LEGACY_INPUT.resources({
                characterId: 'c',
                fortune: 2,
                sin: 3,
                hp: 5,
            })
        ).toEqual({ characterId: 'c', hp: 5, pools: { fortune: 2, sin: 3 } });
    });

    it('leaves the new resources shape unchanged', () => {
        const body = { characterId: 'c', pools: { fate: 1 } };

        expect(WFRP_LEGACY_INPUT.resources(body)).toBe(body);
    });

    it('moves old top-level test-roll fields into extra', () => {
        expect(
            WFRP_LEGACY_INPUT.roll({
                kind: 'test',
                characteristic: 'ws',
                fortune: 'reroll',
                rerolls: 2,
                critical: true,
            })
        ).toEqual({
            kind: 'test',
            characteristic: 'ws',
            extra: { fortune: 'reroll', rerolls: 2, critical: true },
        });
    });

    it('leaves the new roll shape and other kinds unchanged', () => {
        const test = { kind: 'test', skill: 's', extra: { fortune: 'x' } };

        const check = { kind: 'check', ability: 'str' };

        expect(WFRP_LEGACY_INPUT.roll(test)).toBe(test);
        expect(WFRP_LEGACY_INPUT.roll(check)).toBe(check);
    });
});
