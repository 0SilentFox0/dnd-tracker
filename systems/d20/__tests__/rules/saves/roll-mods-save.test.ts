import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { applyRollUses } from '@/lib/utils/abilities/engine/core/run/usage';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { CORE_ACTION_HANDLERS } from '@/systems/d20/rules/actions/run/handlers';
import { rollCheck } from '@/systems/d20/rules/checks/roll-check';
import { rollSave } from '@/systems/d20/rules/saves/roll-save';
import { rollSaveEnds } from '@/systems/d20/rules/saves/save-ends';

const fate = (limits: object | undefined = { perBattle: 1 }) =>
    resolved({
        id: 'fate',
        trigger: { event: 'passive' },
        ...(limits && { limits }),
        effects: [
            {
                kind: 'rollModifier',
                roll: 'd20',
                mode: 'addDice',
                dice: '1d4',
                target: 'allAllies',
            },
        ],
    } as never);

const holder = () => makeParticipant({ id: 'h', side: ParticipantSide.ALLY });

const owner = (limits?: object | undefined) =>
    makeParticipant({
        id: 'o',
        side: ParticipantSide.ALLY,
        abilities: [fate(limits)],
    });

const save = (ps: ReturnType<typeof holder>[], over: object = {}) =>
    rollSave({
        target: ps[0],
        ability: 'constitution',
        dc: 12,
        participants: ps,
        rules: DEFAULT_RULES,
        rng: seq(0.99),
        presetRoll: 10,
        round: 1,
        vsSpell: false,
        source: { creatureType: undefined, conditions: [] },
        ...over,
    });

describe('rollSave roll modifiers', () => {
    it('an ally limited bonus flips a failed save, records the use and logs', () => {
        const r = save([holder(), owner()]);

        expect(r.success).toBe(true);
        expect(r.uses).toEqual([{ ownerId: 'o', abilityKey: fate().key }]);
        expect(r.rollModLines).toHaveLength(1);
    });

    it('does nothing without a dc', () => {
        const r = save([holder(), owner()], { dc: undefined });

        expect(r.success).toBe(false);
        expect(r.uses).toBeUndefined();
    });

    it('without modifiers the result has no uses or lines', () => {
        const r = save([holder()]);

        expect(r.success).toBe(false);
        expect(r).not.toHaveProperty('uses');
        expect(r).not.toHaveProperty('rollModLines');
    });
});

describe('rollCheck roll modifiers', () => {
    it('without needed the addDice mod is skipped', () => {
        const r = rollCheck({
            actor: holder(),
            subject: { skill: 'stealth' },
            participants: [holder(), owner()],
            rules: DEFAULT_RULES,
            rng: seq(0.99),
            presetRoll: 5,
            round: 1,
        });

        expect(r).not.toHaveProperty('uses');
    });
});

describe('hide with an ally Improve Fate', () => {
    it('rolls against the passive perception DC and spends the use', () => {
        const actor = holder();

        const foe = makeParticipant({ id: 'f', side: ParticipantSide.ENEMY });

        const ps = [actor, owner(), foe];

        const done = (_i: string, next: typeof actor, tail?: unknown) => ({
            participants: ps.map((p) =>
                p.basicInfo.id === next.basicInfo.id ? next : p
            ),
            messages: tail ? [tail as never] : [],
        });

        const r = CORE_ACTION_HANDLERS.hide(
            {
                actor,
                spent: actor,
                participants: ps,
                map: null,
                round: 1,
                rules: DEFAULT_RULES,
                rng: seq(0.2, 0.99),
                name: 'H',
                actionName: 'hide' as never,
                done,
            },
            { action: 'hide' } as never
        );

        const o = r.participants.find((p) => p.basicInfo.id === 'o');

        expect(o?.battleData.abilityUsage?.[fate().key]?.battle).toBe(1);
        expect(r.messages).toHaveLength(2);
    });
});

describe('save-ends with an ally Improve Fate', () => {
    const withSaves = () => {
        const p = holder();

        return {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: ['a', 'b'].map((id) =>
                    makeEffect(id, {
                        name: id,
                        saveEnds: { ability: 'wisdom', dc: 12 },
                    })
                ),
            },
        };
    };

    it('flips one save, records the ally use, and does not fire on the next', () => {
        const h = withSaves();

        const ps = [h, owner()];

        const r = rollSaveEnds(h, ps, DEFAULT_RULES, seq(0.45, 0.99, 0.45), 1);

        expect(r.results?.map((e) => e.success)).toEqual([true, false]);
        expect(r.uses).toHaveLength(1);
        expect(r.uses?.[0].ownerId).toBe('o');

        const after = applyRollUses(ps, r.uses, 1);

        expect(
            after.find((p) => p.basicInfo.id === 'o')?.battleData
                .abilityUsage?.[fate().key]?.battle
        ).toBe(1);
    });
});
