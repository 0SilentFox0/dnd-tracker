import { describe, expect, it, vi } from 'vitest';

import { createCritGate } from '../gate';

import {
    AttackType,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { makeParticipant, seq } from '@/lib/utils/abilities/__tests__/fixtures';
import { resolveRetaliation } from '@/lib/utils/battle/attack/__tests__/helpers';
import { mulberry32 } from '@/lib/utils/common/rng';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { calculateAttackRoll } from '@/systems/d20/rules/attack/roll';
import { critEffectsFor, d20CritCatalog } from '@/systems/d20/rules/crit/catalog';
import type { BattleAttack } from '@/types/battle';

const info = {
    source: 'attack',
    kind: 'success',
    actorId: 'a',
    targetId: 't',
} as const;

const catalogOff = (disabledSuccess: string[] = []) =>
    d20CritCatalog({
        criticals: { ...DEFAULT_RULES.criticals, disabledSuccess },
    });

const catalog = catalogOff();

describe('createCritGate', () => {
    it('без каталогу: ні ефекту, ні вибору, ні витраченого rng', () => {
        const rng = vi.fn(() => 0);

        const gate = createCritGate({ rng });

        expect(gate.pick(info)).toBeUndefined();
        expect(gate.triggers).toEqual([]);
        expect(rng).not.toHaveBeenCalled();
    });

    it('нумерує ключі тригерів одного актора й цілі', () => {
        const gate = createCritGate({ rng: mulberry32(1), catalog });

        gate.pick(info);
        gate.pick(info);

        expect(gate.triggers.map((t) => t.key)).toEqual([
            'attack:a:t:0',
            'attack:a:t:1',
        ]);
    });

    it('повертає обраний ефект, без вибору - випадковий', () => {
        const target = critEffectsFor('attack', 'success')[2];

        const chosen = createCritGate({
            rng: mulberry32(1),
            catalog,
            choices: { 'attack:a:t:0': target.id },
        });

        expect(chosen.pick(info)).toBe(target);

        const random = createCritGate({ rng: mulberry32(1), catalog });

        expect(critEffectsFor('attack', 'success')).toContain(
            random.pick(info)
        );
    });

    it('потік rng не залежить від вибору', () => {
        const rngA = mulberry32(7);

        const rngB = mulberry32(7);

        const withChoice = createCritGate({
            rng: rngA,
            catalog,
            choices: {
                'attack:a:t:0': critEffectsFor('attack', 'success')[1].id,
            },
        });

        const without = createCritGate({ rng: rngB, catalog });

        for (let i = 0; i < 3; i++) {
            withChoice.pick(info);
            without.pick(info);
        }

        expect(rngA()).toBe(rngB());
    });
});

const sword: BattleAttack = {
    id: 'sw',
    name: 'Меч',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

describe('crit picker plumbing', () => {
    const attacker = makeParticipant({
        id: 'a',
        side: ParticipantSide.ALLY,
        hp: 30,
        maxHp: 30,
    });

    it('calculateAttackRoll кличе picker на 20 і 1, не кличе на 10', () => {
        const crit = vi.fn(() => critEffectsFor('attack', 'success')[0]);

        calculateAttackRoll(attacker, sword, 20, undefined, undefined, {
            rules: DEFAULT_RULES,
            targetId: 't',
            crit,
        });
        expect(crit).toHaveBeenLastCalledWith({
            source: 'attack',
            kind: 'success',
            actorId: 'a',
            targetId: 't',
        });

        calculateAttackRoll(attacker, sword, 1, undefined, undefined, {
            rules: DEFAULT_RULES,
            targetId: 't',
            crit,
        });
        expect(crit).toHaveBeenLastCalledWith({
            source: 'attack',
            kind: 'fail',
            actorId: 'a',
            targetId: 't',
        });

        crit.mockClear();
        calculateAttackRoll(attacker, sword, 10, undefined, undefined, {
            rules: DEFAULT_RULES,
            targetId: 't',
            crit,
        });
        expect(crit).not.toHaveBeenCalled();
    });

    it('відсіч з нат. 1 передає picker', () => {
        const unit = (id: string, side: ParticipantSide) => {
            const p = makeParticipant({ id, side, hp: 30, maxHp: 30 });

            return {
                ...p,
                basicInfo: {
                    ...p.basicInfo,
                    sourceType: ParticipantSourceType.UNIT,
                },
                battleData: { ...p.battleData, attacks: [sword] },
            };
        };

        const crit = vi.fn(() => critEffectsFor('attack', 'fail')[0]);

        resolveRetaliation({
            rules: DEFAULT_RULES,
            participants: [
                unit('a', ParticipantSide.ALLY),
                unit('d', ParticipantSide.ENEMY),
            ],
            attackerId: 'a',
            defenderId: 'd',
            attack: sword,
            attackRoll: { isCriticalFail: false },
            round: 1,
            battleId: 'b1',
            rng: seq(0, 0.5, 0.5, 0.5),
            crit,
        });

        expect(crit).toHaveBeenCalledWith({
            source: 'attack',
            kind: 'fail',
            actorId: 'd',
            targetId: 'a',
        });
    });

    it('disabled виключає ефекти з випадкового вибору атаки рівно одним rng()', () => {
        const all = critEffectsFor('attack', 'success');

        const keep = all[all.length - 1];

        const rng = vi.fn(() => 0);

        const gate = createCritGate({
            rng,
            catalog: catalogOff(all.slice(0, -1).map((e) => String(e.id))),
        });

        expect(gate.pick(info)).toBe(keep);
        expect(rng).toHaveBeenCalledTimes(1);
    });

    it('усі вимкнені: ефекту немає; таблиці save disabled не зачіпає', () => {
        const all = critEffectsFor('attack', 'success').map((e) =>
            String(e.id)
        );

        const gate = createCritGate({
            rng: () => 0,
            catalog: catalogOff(all),
        });

        expect(gate.pick(info)).toBeUndefined();
        expect(gate.pick({ ...info, source: 'save' })).toBe(
            critEffectsFor('save', 'success')[0]
        );
    });

    it('вимкнений обраний id ігнорується (випадковий замість нього)', () => {
        const [first, second] = critEffectsFor('attack', 'success');

        const gate = createCritGate({
            rng: () => 0,
            choices: { 'attack:a:t:0': first.id },
            catalog: catalogOff([String(first.id)]),
        });

        expect(gate.pick(info)).toBe(second);
    });
});
