import { describe, expect, it, vi } from 'vitest';

import {
    makeEffect,
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import * as collect from '@/lib/utils/abilities/engine/core/collect-modifiers';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    passivePerception,
    rollCheck,
} from '@/systems/d20/rules/checks/roll-check';
import { rollSave } from '@/systems/d20/rules/saves/roll-save';
import type { BattleParticipant } from '@/types/battle';

const loaded = (...effects: StaticEffect[]): BattleParticipant => {
    const p = makeParticipant({ id: 't' });

    return {
        ...p,
        abilities: {
            ...p.abilities,
            proficiencyBonus: 3,
            skillProficiencies: ['stealth'],
        },
        battleData: {
            ...p.battleData,
            activeEffects: [makeEffect('e', { abilityEffects: effects })],
        },
    };
};

describe('проходи модифікаторів', () => {
    const spy = vi.spyOn(collect, 'collectModifiers');

    it('rollSave — не більше трьох проходів (прапорці, бонуси, rollModifier) і стабільні результати', () => {
        const t = loaded(
            { kind: 'flag', flag: 'saveAdvantage', abilities: 'all' },
            { kind: 'flag', flag: 'saveProficiency', abilities: ['dexterity'] },
            { kind: 'modifyStat', stat: 'savingThrow', flat: 1 }
        );

        spy.mockClear();

        const r = rollSave({
            target: t,
            ability: 'dexterity',
            dc: 12,
            participants: [t],
            rules: DEFAULT_RULES,
            rng: seq(0.1, 0.9),
            vsSpell: false,
            source: { creatureType: undefined, conditions: [] },
        });

        expect(spy.mock.calls.length).toBeLessThanOrEqual(3);
        expect(r).toMatchObject({ roll: 19, mode: 'advantage', bonus: 4 });
    });

    it('rollCheck — не більше трьох проходів', () => {
        const t = loaded(
            { kind: 'flag', flag: 'checkAdvantage', skills: 'all' },
            { kind: 'flag', flag: 'skillExpertise', skills: ['stealth'] }
        );

        spy.mockClear();

        const r = rollCheck({
            actor: t,
            subject: { skill: 'stealth' },
            participants: [t],
            rules: DEFAULT_RULES,
            rng: seq(0.1, 0.9),
        });

        expect(spy.mock.calls.length).toBeLessThanOrEqual(3);
        expect(r).toMatchObject({ mode: 'advantage', bonus: 6 });
    });

    it('passivePerception — не більше двох проходів (прапорці + checkBonus)', () => {
        const t = loaded({
            kind: 'flag',
            flag: 'checkAdvantage',
            skills: 'all',
        });

        spy.mockClear();

        expect(passivePerception(t, [t], DEFAULT_RULES)).toBeGreaterThanOrEqual(
            15
        );
        expect(spy.mock.calls.length).toBeLessThanOrEqual(2);
    });
});
