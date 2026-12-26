import { describe, expect, it } from 'vitest';

import { attackAbilityOf } from '../ability';
import { effectiveAttack } from '../effective-attack';
import { processAttack } from '../process';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { findAttack } from '@/lib/utils/battle/attack-phase/request';
import { attackDamageParts } from '@/lib/utils/battle/damage/attack-parts';
import { weaponPreview } from '@/lib/utils/battle/view/dock/hero';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type {
    BattleAttack,
    BattleParticipant,
    WeaponOverrideState,
} from '@/types/battle';

const CLUB: BattleAttack = {
    id: 'club',
    name: 'Club',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '1d4',
    damageType: 'bludgeoning',
};

const druid = (
    weaponOverride: WeaponOverrideState,
    over: { consumeOn?: 'ownAttack' } = {}
): BattleParticipant => {
    const p = makeParticipant({ id: 'a' });

    return {
        ...p,
        abilities: { ...p.abilities, strength: 8, wisdom: 16 },
        battleData: {
            ...p.battleData,
            attacks: [CLUB],
            activeEffects: [makeEffect('wo', { weaponOverride, ...over })],
        },
    };
};

const target = makeParticipant({
    id: 't',
    side: ParticipantSide.ENEMY,
    hp: 500,
    maxHp: 500,
});

const strike = (attacker: BattleParticipant) => {
    const attack = findAttack(attacker, 'club') as BattleAttack;

    const r = processAttack({
        rules: DEFAULT_RULES,
        attacker,
        target,
        attack,
        d20Roll: 15,
        damageRolls: [4],
        allParticipants: [attacker, target],
        currentRound: 1,
        battleId: 'b1',
        rng: seq(0.5),
    });

    return {
        attack,
        dealt: r.damage?.finalDamage ?? 0,
        after: r.allParticipantsUpdated?.find((p) => p.basicInfo.id === 'a'),
    };
};

describe('weapon override in the attack path', () => {
    const shillelagh: WeaponOverrideState = {
        appliesTo: 'melee',
        ability: 'wisdom',
        die: '1d8',
    };

    it('Shillelagh: WIS drives the roll and damage, die is 1d8', () => {
        const attacker = druid(shillelagh);

        const { attack, dealt } = strike(attacker);

        expect(attack.damageDice).toBe('1d8');
        expect(attackAbilityOf(DEFAULT_RULES, attacker, attack).key).toBe(
            'wisdom'
        );

        const plain = strike({
            ...attacker,
            battleData: { ...attacker.battleData, activeEffects: [] },
        });

        expect(dealt - plain.dealt).toBe(3 - -1);
    });

    it('findAttack returns the base attack when nothing applies', () => {
        const attacker = {
            ...druid(shillelagh),
            battleData: {
                ...druid(shillelagh).battleData,
                activeEffects: [],
            },
        };

        expect(findAttack(attacker, 'club')).toBe(CLUB);
    });

    it('True Strike: the effect is spent on the first attack', () => {
        const attacker = druid(
            { appliesTo: 'all', ability: 'wisdom', magical: true },
            { consumeOn: 'ownAttack' }
        );

        const first = strike(attacker);

        expect(first.attack.abilityOverride).toBe('wisdom');
        expect(first.after?.battleData.activeEffects).toHaveLength(0);

        const second = strike(first.after as BattleParticipant);

        expect(second.attack).toBe(CLUB);
    });

    it('the preview matches what the server resolves', () => {
        const attacker = druid({
            appliesTo: 'melee',
            attackBonus: 1,
            damageBonus: 2,
            die: '1d8',
        });

        const preview = weaponPreview(attacker, CLUB, DEFAULT_RULES, [
            attacker,
        ]);

        const server = effectiveAttack(attacker, CLUB);

        expect(preview.formula).toBe(
            attackDamageParts(attacker, server, DEFAULT_RULES).formula
        );
        expect(preview.formula).toContain('1d8');
        expect(preview.toHit).toBeGreaterThan(
            weaponPreview(
                {
                    ...attacker,
                    battleData: { ...attacker.battleData, activeEffects: [] },
                },
                CLUB,
                DEFAULT_RULES,
                [attacker]
            ).toHit
        );
        expect(server.attackBonus).toBe(1);
    });
});
