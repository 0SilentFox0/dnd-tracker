import { describe, expect, it } from 'vitest';

import { makeEffect, makeParticipant, resolved, seq } from './fixtures';

import { applyEffect } from '@/lib/utils/abilities/registry/effects';
import { splitHealPool } from '@/lib/utils/abilities/registry/effects/hp/heal-pool';
import {
    type CleanseFilter,
    matchesCleanse,
} from '@/lib/utils/abilities/registry/effects/state/cleanse-filter';
import type { Effect } from '@/lib/utils/abilities/schema';
import { CleanseSchema, HealSchema } from '@/lib/utils/abilities/schema/effects/state';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const state = (id: string, type: string): ActiveEffect =>
    makeEffect(id, {
        type: 'condition',
        effects: [{ type, value: 1 }],
    });

const spellFx = (id: string, spell: string): ActiveEffect =>
    makeEffect(id, { type: 'debuff', abilityKey: `spell:${spell}#0` });

const holder = (effects: ActiveEffect[], over: Partial<BattleParticipant['combatStats']> = {}) => {
    const p = makeParticipant({ id: 't' });

    return {
        ...p,
        combatStats: { ...p.combatStats, ...over },
        battleData: { ...p.battleData, activeEffects: effects },
    };
};

const cleanse = (p: BattleParticipant, filter: Partial<Extract<Effect, { kind: 'cleanse' }>>) => {
    const effect: Effect = { kind: 'cleanse', ...filter };

    return applyEffect({
        participants: [p],
        ability: resolved({
            trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
            effects: [effect],
        }),
        effectIndex: 0,
        ownerId: 't',
        effect,
        targetIds: ['t'],
        event: { type: 'spellCast', phase: 'after', actorId: 't', targetIds: ['t'] },
        ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
    }).participants[0];
};

const ids = (p: BattleParticipant) =>
    p.battleData.activeEffects.map((e) => e.id);

describe('cleanse filter', () => {
    it('keeps the old behaviour without the new fields', () => {
        const p = holder([
            makeEffect('d', { type: 'debuff' }),
            state('c', 'blinded'),
            makeEffect('b'),
        ]);

        expect(ids(cleanse(p, {}))).toEqual(['c', 'b']);
        expect(ids(cleanse(p, { includeConditions: true }))).toEqual(['b']);
        expect(
            ids(cleanse(p, { includeConditions: true, includeBuffs: true }))
        ).toEqual([]);
    });

    it('conditions removes only the listed states, not other states or debuffs', () => {
        const p = holder([
            state('p', 'poisoned'),
            state('b', 'blinded'),
            makeEffect('d', { type: 'debuff' }),
        ]);

        expect(ids(cleanse(p, { conditions: ['poisoned'] }))).toEqual(['b', 'd']);
    });

    it('spellIds removes that spell only', () => {
        const p = holder([
            spellFx('curse', 'bestow-curse'),
            spellFx('hex', 'hex'),
        ]);

        expect(ids(cleanse(p, { spellIds: ['bestow-curse'] }))).toEqual(['hex']);
    });

    it('exhaustion takes off one level', () => {
        const stack = makeEffect('x', {
            type: 'condition',
            effects: [{ type: 'exhaustion', value: 2 }],
        });

        const once = cleanse(holder([stack]), { exhaustion: 1 });

        expect(once.battleData.activeEffects[0].effects[0].value).toBe(1);
        expect(ids(cleanse(once, { exhaustion: 1 }))).toEqual([]);
    });

    it('reductions removes a max HP reduction and restores the maximum', () => {
        const p = holder(
            [makeEffect('r', { type: 'debuff', maxHpReduced: 10 }), state('b', 'blinded')],
            { maxHp: 10, currentHp: 10 }
        );

        const out = cleanse(p, { reductions: true });

        expect(ids(out)).toEqual(['b']);
        expect(out.combatStats.maxHp).toBe(20);
    });

    it('matchesCleanse is a pure predicate over the filter', () => {
        const f: CleanseFilter = { conditions: ['charmed'] };

        expect(matchesCleanse(state('a', 'charmed'), f)).toBe(true);
        expect(matchesCleanse(state('a', 'frightened'), f)).toBe(false);
        expect(matchesCleanse(spellFx('s', 'hex'), f)).toBe(false);
    });

    it('schemas accept the new fields and reject a bad exhaustion', () => {
        expect(
            CleanseSchema.safeParse({
                kind: 'cleanse',
                conditions: ['poisoned'],
                spellIds: ['x'],
                exhaustion: 1,
                reductions: true,
            }).success
        ).toBe(true);
        expect(CleanseSchema.safeParse({ kind: 'cleanse', exhaustion: 2 }).success).toBe(false);
        expect(
            HealSchema.safeParse({ kind: 'heal', amount: 70, upcastAmount: 10, pool: true })
                .success
        ).toBe(true);
    });
});

describe('heal pool', () => {
    it('shares equally and passes the surplus on to the rest', () => {
        const out = splitHealPool(700, [
            { id: 'a', room: 100 },
            { id: 'b', room: 300 },
            { id: 'c', room: 500 },
        ]);

        expect([...out]).toEqual([
            ['a', 100],
            ['b', 300],
            ['c', 300],
        ]);
    });

    it('never gives more than the total and spreads a remainder', () => {
        const out = splitHealPool(5, [
            { id: 'a', room: 10 },
            { id: 'b', room: 10 },
            { id: 'c', room: 10 },
        ]);

        expect([...out.values()].reduce((x, y) => x + y, 0)).toBe(5);
    });

    it('applies through the heal effect', () => {
        const mk = (id: string, missing: number) =>
            makeParticipant({ id, hp: 1000 - missing, maxHp: 1000 });

        const effect: Effect = { kind: 'heal', amount: 700, pool: true };

        const r = applyEffect({
            participants: [mk('a', 100), mk('b', 300), mk('c', 500)],
            ability: resolved({
                trigger: { event: 'spellCast', phase: 'after', role: 'caster' },
                effects: [effect],
            }),
            effectIndex: 0,
            ownerId: 'a',
            effect,
            targetIds: ['a', 'b', 'c'],
            event: {
                type: 'spellCast',
                phase: 'after',
                actorId: 'a',
                targetIds: ['a', 'b', 'c'],
            },
            ctx: { round: 1, rng: seq(0.5), rules: DEFAULT_RULES },
        });

        expect(r.participants.map((p) => p.combatStats.currentHp)).toEqual([
            1000, 1000, 800,
        ]);
    });
});
