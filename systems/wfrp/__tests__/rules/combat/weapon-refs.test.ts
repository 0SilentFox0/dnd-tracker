import { describe, expect, it } from 'vitest';

import { AttackType } from '@/lib/constants/battle';
import { makeParticipant, resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { withStats } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import { UNARMED_ID } from '@/systems/wfrp/rules/combat/weapons/extract-attacks';
import {
    weaponDamageOf,
    type WeaponQualityEffect,
    weaponRefsOf,
    withEffectQualities,
} from '@/systems/wfrp/rules/combat/weapons/refs';
import { canonWeaponUse } from '@/systems/wfrp/rules/combat/weapons/use';
import { wearWeapon } from '@/systems/wfrp/rules/combat/weapons/wear';
import { ATTACK_SLOT } from '@/systems/wfrp/rules/slots';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const weapon = (id = 'sword', type: string = AttackType.MELEE): BattleAttack =>
    ({
        id,
        name: id,
        type,
        attackBonus: 0,
        damageDice: '',
        damageBonus: 6,
        damageType: 'physical',
        system: ATTACK_SLOT.write({ qualities: [], flaws: [] }),
    }) as unknown as BattleAttack;

const bearer = (...effects: object[]): BattleParticipant =>
    withStats(
        makeParticipant({
            id: 'w',
            abilities: effects.map((e, i) =>
                resolved({
                    id: `a${i}`,
                    trigger: { event: 'passive' },
                    effects: [e],
                } as never)
            ),
        }),
        { sb: 0 }
    );

const eff = (over: object) => ({
    kind: 'wfrpWeaponQuality',
    appliesTo: 'all',
    ...over,
});

describe('weaponRefsOf', () => {
    it('adds effect qualities to canonWeaponUse refs', () => {
        const w = bearer(eff({ qualities: [{ key: 'damaging' }] }));

        expect(canonWeaponUse(w, weapon()).refs.qualities).toEqual([
            { key: 'damaging' },
        ]);
        expect(canonWeaponUse(bearer(), weapon()).refs.qualities).toEqual([]);
    });

    it('lets the effect win per key', () => {
        const w = bearer(
            eff({ qualities: [{ key: 'blast', value: 3 }] })
        );

        const a = {
            ...weapon(),
            system: ATTACK_SLOT.write({
                qualities: [{ key: 'blast', value: 1 }],
                flaws: [],
            }),
        } as BattleAttack;

        expect(weaponRefsOf(w, a).qualities).toEqual([
            { key: 'blast', value: 3 },
        ]);
    });

    it('unarmed effect skips a sword but covers the unarmed strike', () => {
        const w = bearer(
            eff({ appliesTo: 'unarmed', qualities: [{ key: 'damaging' }] })
        );

        expect(weaponRefsOf(w, weapon()).qualities).toEqual([]);
        expect(weaponRefsOf(w, weapon(UNARMED_ID)).qualities).toEqual([
            { key: 'damaging' },
        ]);
    });

    it('melee effect skips ranged attacks', () => {
        const w = bearer(
            eff({ appliesTo: 'melee', qualities: [{ key: 'damaging' }] })
        );

        expect(
            weaponRefsOf(w, weapon('bow', AttackType.RANGED)).qualities
        ).toEqual([]);
    });

    it('unbreakable from an effect saves the weapon', () => {
        const w = bearer(eff({ qualities: [{ key: 'unbreakable' }] }));

        const refs = weaponRefsOf(w, weapon()).qualities;

        expect(wearWeapon(w, 'sword', refs)).toBe(w);
        expect(wearWeapon(w, 'sword', [])).not.toBe(w);
    });
});

describe('weaponDamageOf', () => {
    it('adds a formula and sets a flat value', () => {
        const add = bearer(eff({ damage: 'wpb' }));

        expect(weaponDamageOf(add, weapon(), 6).weapon).toBe(9);

        const set = bearer(eff({ damage: 'wpb', damageMode: 'set' }));

        expect(weaponDamageOf(set, weapon(), 6).weapon).toBe(3);
    });

    it('reports ignoreAp only while the effect is present', () => {
        expect(
            weaponDamageOf(bearer(eff({ ignoreAp: true })), weapon(), 6).ignoreAp
        ).toBe(true);
        expect(weaponDamageOf(bearer(), weapon(), 6)).toEqual({
            weapon: 6,
            ignoreAp: false,
        });
    });
});

describe('spell-granted qualities gated by SL', () => {
    const effect = (castSl?: number): WeaponQualityEffect =>
        ({
            kind: 'wfrpWeaponQuality',
            appliesTo: 'all',
            qualities: [{ key: 'unbreakable' }, { key: 'damaging', minSl: 3 }],
            ...(castSl !== undefined && { castSl }),
        }) as WeaponQualityEffect;

    it('adds the gated quality once the cast SL reaches minSl', () => {
        expect(withEffectQualities([], [effect(3)])).toEqual([
            { key: 'unbreakable' },
            { key: 'damaging' },
        ]);
    });

    it('drops the gated quality below minSl or without a frozen SL', () => {
        expect(withEffectQualities([], [effect(2)])).toEqual([{ key: 'unbreakable' }]);
        expect(withEffectQualities([], [effect()])).toEqual([{ key: 'unbreakable' }]);
    });
});
