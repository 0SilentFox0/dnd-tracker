import { describe, expect, it } from 'vitest';

import { WFRP_EFFECT_SCHEMAS } from '../ability-effects';
import { caster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { wfrpCastModSl } from '@/systems/wfrpmagic/rules/cast-mod';
import { wfrpTestBonus } from '../percentile/test-bonus';
import { psychologyOf } from '../traits/read';

import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const withEffect = (effect: object, wp = 42): BattleParticipant => {
    const p = caster({ base: { wp } });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            resolvedAbilities: [
                resolved({
                    id: 'a',
                    trigger: { event: 'passive' },
                    effects: [effect],
                } as never),
            ],
        },
    };
};

const parse = (effect: object) =>
    WFRP_EFFECT_SCHEMAS.some((s) => s.safeParse(effect).success);

describe('wfrp fields accept { cast }', () => {
    it('armour, ward, psychology, cast mod, test mod, weapon quality', () => {
        expect(
            parse({ kind: 'wfrpArmour', head: { cast: 'wpb' }, body: 1, arm: 1, leg: 1 })
        ).toBe(true);
        expect(parse({ kind: 'wfrpWard', value: { cast: 'wpb' } })).toBe(true);
        expect(
            parse({ kind: 'wfrpPsychology', psychology: 'fear', value: { cast: 'sl' } })
        ).toBe(true);
        expect(
            parse({ kind: 'wfrpCastMod', direction: 'outgoing', sl: { cast: 'wpb' } })
        ).toBe(true);
        expect(parse({ kind: 'wfrpTestMod', test: 'cool', sl: { cast: 'wpb' } })).toBe(true);
        expect(
            parse({ kind: 'wfrpWeaponQuality', appliesTo: 'all', damage: { cast: 'wpb' } })
        ).toBe(true);
    });

    it('still rejects junk', () => {
        expect(parse({ kind: 'wfrpWard', value: { cast: '' } })).toBe(false);
        expect(parse({ kind: 'wfrpWard', value: { formula: 'wpb' } })).toBe(false);
    });
});

describe('readers', () => {
    const cm = (sl: unknown) =>
        withEffect({ kind: 'wfrpCastMod', direction: 'outgoing', sl });

    it('a frozen 0 does nothing and does not throw', () => {
        const p = cm(0);

        expect(wfrpCastModSl([p], 'c', 'outgoing')).toBe(0);
    });

    it('a frozen 9 clamps to 6', () => {
        const p = cm(9);

        expect(wfrpCastModSl([p], 'c', 'outgoing')).toBe(6);
    });

    it('an unfrozen { cast } reads from the bearer with sl = 0', () => {
        expect(wfrpCastModSl([cm({ cast: 'wpb' })], 'c', 'outgoing')).toBe(4);
        expect(wfrpCastModSl([cm({ cast: 'sl' })], 'c', 'outgoing')).toBe(0);
    });

    it('test mod and psychology read it too', () => {
        const t = withEffect({ kind: 'wfrpTestMod', test: 'cool', sl: { cast: 'wpb' } });

        const ref = { characteristic: 'wp', skill: 'cool' } as never;

        expect(wfrpTestBonus([t], 'c', ref).sl).toBe(4);

        const f = withEffect({ kind: 'wfrpPsychology', psychology: 'fear', value: { cast: 'wpb' } });

        expect(psychologyOf(f)).toEqual([{ kind: 'fear', value: 4 }]);
    });
});
