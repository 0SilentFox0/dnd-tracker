import { describe, expect, it } from 'vitest';

import { applyFortune } from '../fortune';
import { freeRerollOf, withoutFreeReroll } from '../free-reroll';

import { AttackType } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { rollCrit } from '@/systems/wfrp/rules/combat/crit/table';
import { mitigateWfrpDamage } from '@/systems/wfrp/rules/combat/damage/mitigate';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { resolveWfrpAttack } from '@/systems/wfrp/rules/combat/resolve-attack';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { caster as castTarget } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { wfrpCastTest } from '@/systems/wfrpmagic/rules/cast-test';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const granted = (
    effect: Record<string, unknown>,
    consumeOnUse = true
): BattleParticipant => {
    const p = makeParticipant({ id: 'a', hp: 20, maxHp: 20 });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            ...wfrpAbilitiesOf(
                {
                    ...DEFAULT_CHARACTERISTICS,
                    base: { ...DEFAULT_CHARACTERISTICS.base, ws: 40 },
                },
                { ap: { head: 0, arm: 0, body: 0, leg: 0 } }
            ),
        },
        battleData: {
            ...p.battleData,
            activeEffects: [
                makeEffect('boon', {
                    granted: {
                        abilities: [trait([effect])],
                        casterId: 'c',
                        ...(consumeOnUse && { consumeOnUse: true }),
                    },
                }),
            ],
        },
    };
};

const REROLL = { kind: 'wfrpReroll', on: 'failedTest', mode: 'reroll' };

const CRIT = { kind: 'wfrpReroll', on: 'critInflicted', mode: 'keepBetter' };

describe('freeRerollOf / withoutFreeReroll', () => {
    it('reads the grant by its trigger and drops it once used', () => {
        const p = granted(REROLL);

        expect(freeRerollOf(p, 'failedTest')).toBe(true);
        expect(freeRerollOf(p, 'critInflicted')).toBe(false);

        const next = withoutFreeReroll(p, 'failedTest');

        expect(freeRerollOf(next, 'failedTest')).toBe(false);
        expect(next.battleData.activeEffects).toHaveLength(0);
    });

    it('ignores a mismatched mode and keeps a grant that is not one-shot', () => {
        expect(
            freeRerollOf(granted({ ...REROLL, mode: 'keepBetter' }), 'failedTest')
        ).toBe(false);

        const lasting = granted(REROLL, false);

        expect(
            withoutFreeReroll(lasting, 'failedTest').battleData.activeEffects
        ).toHaveLength(1);
    });
});

describe('applyFortune free reroll', () => {
    const pool = [90, 10, 80];

    const run = (opts: { free?: boolean }, kind?: 'reroll') => {
        let i = 0;

        return applyFortune<{ roll: number }>(
            () => ({ roll: pool[i++] }),
            kind ? { kind } : undefined,
            (r) => r.roll <= 50,
            undefined,
            opts
        );
    };

    it('rerolls a failed test without spending Fortune', () => {
        const out = run({ free: true });

        expect(out.result.roll).toBe(10);
        expect(out.free).toEqual({ firstRoll: 90 });
        expect(out.fortune).toBeUndefined();
    });

    it('leaves a passed test alone', () => {
        const out = applyFortune<{ roll: number }>(
            () => ({ roll: 10 }),
            undefined,
            (r) => r.roll <= 50,
            undefined,
            { free: true }
        );

        expect(out.free).toBeUndefined();
        expect(out.result.roll).toBe(10);
    });

    it('lets a Fortune reroll follow a failed free reroll', () => {
        const rolls = [90, 80, 20];

        let i = 0;

        const out = applyFortune<{ roll: number }>(
            () => ({ roll: rolls[i++] }),
            { kind: 'reroll' },
            (r) => r.roll <= 50,
            undefined,
            { free: true }
        );

        expect(out.result.roll).toBe(20);
        expect(out.free).toEqual({ firstRoll: 90 });
        expect(out.fortune).toMatchObject({ kind: 'reroll', spent: 1 });
    });

    it('without the option behaves as before', () => {
        const out = run({});

        expect(out.result.roll).toBe(90);
        expect(out.free).toBeUndefined();
    });
});

describe('rollCrit keepBetter', () => {
    const seq = (...rolls: number[]) => {
        let i = 0;

        return () => (rolls[i++] - 1) / 100 + 0.001;
    };

    it('rolls twice and keeps the higher row', () => {
        const kept = rollCrit('head', WFRP_RULES, seq(87), { preset: 12, keepBetter: true });

        expect(kept.id).toBe(rollCrit('head', WFRP_RULES, seq(), { preset: 87 }).id);
        expect(kept.id).not.toBe(rollCrit('head', WFRP_RULES, seq(), { preset: 12 }).id);
    });

    it('is a single roll without the flag', () => {
        expect(rollCrit('head', WFRP_RULES, seq(87), { preset: 12 }).id).toBe(
            rollCrit('head', WFRP_RULES, seq(), { preset: 12 }).id
        );
    });
});

describe('melee with a free reroll grant', () => {
    const sword: BattleAttack = {
        id: 'sw',
        name: 'Sword',
        type: AttackType.MELEE,
        attackBonus: 0,
        damageDice: '1d6',
        damageType: 'slashing',
    };

    const run = (attacker: BattleParticipant, manualRoll: number) => {
        const target = makeParticipant({ id: 't', hp: 20, maxHp: 20 });

        return resolveWfrpAttack({
            attacker,
            target,
            attack: sword,
            participants: [attacker, target],
            rules: WFRP_RULES,
            rng: () => 0.05,
            manualRoll,
            sceneState: undefined,
        });
    };

    it('a failed attack rerolls and consumes the grant', () => {
        const a = granted(REROLL);

        const r = run(a, 95);

        expect(JSON.stringify(r.lines)).toContain('battleWfrp.log.freeReroll');
        expect(
            freeRerollOf(r.attackerUpdate?.(a) ?? a, 'failedTest')
        ).toBe(false);
    });

    it('a passed attack keeps the grant', () => {
        const a = granted(REROLL);

        const r = run(a, 5);

        expect(JSON.stringify(r.lines)).not.toContain(
            'battleWfrp.log.freeReroll'
        );
        expect(freeRerollOf(r.attackerUpdate?.(a) ?? a, 'failedTest')).toBe(
            true
        );
    });

    it('a crit grant does not trigger the test reroll', () => {
        const r = run(granted(CRIT), 95);

        expect(JSON.stringify(r.lines)).not.toContain(
            'battleWfrp.log.freeReroll'
        );
    });
});

describe('mitigation crit with a keepBetter grant', () => {
    const hit = (attacker: BattleParticipant, crit: boolean) =>
        mitigateWfrpDamage({
            attacker,
            target: makeParticipant({ id: 't', hp: 20, maxHp: 20 }),
            weapon: 5,
            amount: 5,
            margin: 2,
            location: 'body',
            crit,
            attack: {
                id: 'sw',
                name: 'Sword',
                type: AttackType.MELEE,
                attackBonus: 0,
                damageDice: '1d6',
                damageType: 'slashing',
            },
            rng: () => 0.5,
            rules: WFRP_RULES,
        });

    it('spends the grant when a crit is rolled', () => {
        const a = granted(CRIT);

        const r = hit(a, true);

        expect(r.attackerUpdate).toBeDefined();
        expect(freeRerollOf(r.attackerUpdate!(a), 'critInflicted')).toBe(false);
    });

    it('keeps it without a crit, and adds nothing without a grant', () => {
        expect(hit(granted(CRIT), false).attackerUpdate).toBeUndefined();
        expect(hit(granted(REROLL), true).attackerUpdate).toBeUndefined();
    });
});

describe('ranged with a free reroll grant', () => {
    const bow: BattleAttack = {
        id: 'bw',
        name: 'Bow',
        type: AttackType.RANGED,
        attackBonus: 0,
        damageDice: '1d6',
        damageType: 'piercing',
    };

    const run = (attacker: BattleParticipant, manualRoll: number) => {
        const target = makeParticipant({ id: 't', hp: 20, maxHp: 20 });

        return resolveWfrpAttack({
            attacker,
            target,
            attack: bow,
            participants: [attacker, target],
            rules: WFRP_RULES,
            rng: () => 0.05,
            manualRoll,
            sceneState: undefined,
        });
    };

    it('a failed shot rerolls and consumes the grant', () => {
        const a = granted(REROLL);

        const r = run(a, 95);

        expect(JSON.stringify(r.lines)).toContain('battleWfrp.log.freeReroll');
        expect(freeRerollOf(r.attackerUpdate?.(a) ?? a, 'failedTest')).toBe(
            false
        );
    });
});

describe('cast with a free reroll grant', () => {
    const withGrant = (): BattleParticipant => {
        const base = castTarget();

        return {
            ...base,
            battleData: {
                ...base.battleData,
                activeEffects: granted(REROLL).battleData.activeEffects,
            },
        };
    };

    const cast = (c: BattleParticipant, presetRoll: number) =>
        wfrpCastTest({
            caster: c,
            spell: {
                id: 's',
                name: 'Bolt',
                level: 1,
                groupId: null,
                definition: {},
            } as never,
            magic: { cn: 2, kind: 'arcane', overcast: null },
            rules: WFRP_RULES,
            rng: () => 0.05,
            presetRoll,
        });

    it('a failed cast test rerolls and consumes the grant', () => {
        const c = withGrant();

        const r = cast(c, 95);

        expect(freeRerollOf(c, 'failedTest')).toBe(true);
        expect(r.success).toBe(true);
        expect(
            freeRerollOf(r.casterUpdate?.(c) ?? c, 'failedTest')
        ).toBe(false);
    });

    it('a passed cast test keeps the grant', () => {
        const c = withGrant();

        const r = cast(c, 5);

        expect(freeRerollOf(r.casterUpdate?.(c) ?? c, 'failedTest')).toBe(
            true
        );
    });
});
