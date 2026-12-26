import { describe, expect, it } from 'vitest';

import { validateCoreAction } from '../availability';
import { escapableEffect, runEscape } from '../grapple';

import { ParticipantSide } from '@/lib/constants/battle';
import { textRef } from '@/lib/i18n/translate/text-ref';
import {
    makeEffect,
    makeParticipant,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { ActiveEffect, BattleParticipant } from '@/types/battle';

const HIGH = seq(0.99);

const LOW = seq(0);

const cond = (
    id: string,
    type: 'grappled' | 'restrained',
    over: Partial<ActiveEffect> = {}
) =>
    makeEffect(id, {
        type: 'condition',
        effects: [{ type, value: 0 }],
        source: { participantId: 'x', name: 'x' },
        ...over,
    });

const withEffects = (effects: ActiveEffect[]): BattleParticipant => {
    const p = makeParticipant({ id: 'me', side: ParticipantSide.ALLY });

    return { ...p, battleData: { ...p.battleData, activeEffects: effects } };
};

const run = (me: BattleParticipant, rng: () => number) => {
    const x = makeParticipant({ id: 'x', side: ParticipantSide.ENEMY });

    return runEscape({
        actor: me,
        participants: [me, x],
        map: null,
        round: 1,
        rules: DEFAULT_RULES,
        rng,
    });
};

const types = (ps: BattleParticipant[]) =>
    ps[0].battleData.activeEffects.map((e) => e.id);

describe('escape', () => {
    it('grappled with a fixed escapeDc checks against that DC', () => {
        const me = withEffects([cond('g', 'grappled', { escapeDc: 14 })]);

        const result = run(me, LOW);

        expect(JSON.stringify(result.message)).toContain('"dc":14');
    });

    it('restrained with escapeDc makes the action available and frees on success', () => {
        const me = withEffects([cond('r', 'restrained', { escapeDc: 13 })]);

        expect(
            validateCoreAction('escape', me, [me], null, DEFAULT_RULES)
        ).toBeNull();

        expect(types(run(me, HIGH).participants)).toEqual([]);
    });

    it('restrained without escapeDc is not escapable', () => {
        const me = withEffects([cond('r', 'restrained')]);

        expect(escapableEffect(me)).toBeUndefined();

        expect(
            validateCoreAction('escape', me, [me], null, DEFAULT_RULES)
        ).toEqual(textRef('battleActions.reject.notGrappled'));
    });

    it('constrict: success removes grappled and restrained of the same ability', () => {
        const me = withEffects([
            cond('g', 'grappled', { abilityKey: 'ab#1@x', escapeDc: 14 }),
            cond('r', 'restrained', { abilityKey: 'ab#2@x', escapeDc: 14 }),
            cond('other', 'grappled', {
                abilityKey: 'zz#1@y',
                source: { participantId: 'y', name: 'y' },
            }),
        ]);

        expect(types(run(me, HIGH).participants)).toEqual(['other']);
    });

    it('failure removes nothing', () => {
        const me = withEffects([
            cond('g', 'grappled', { abilityKey: 'ab#1@x', escapeDc: 14 }),
            cond('r', 'restrained', { abilityKey: 'ab#2@x', escapeDc: 14 }),
        ]);

        expect(types(run(me, LOW).participants)).toEqual(['g', 'r']);
    });

    it('plain grapple without escapeDc still uses a contest', () => {
        const me = withEffects([cond('g', 'grappled')]);

        const result = run(me, HIGH);

        expect(JSON.stringify(result.message)).not.toContain('contestDc');

        expect(escapableEffect(me)?.id).toBe('g');
    });
});

describe('escape from off-map effects', () => {
    const swallowed = (dc: number) =>
        withEffects([
            makeEffect('eng', {
                type: 'buff',
                effects: [],
                offMap: {
                    mode: 'engulfed',
                    hostId: 'x',
                    escape: { ability: 'strength', dc },
                },
            }),
        ]);

    it('is offered as an escapable effect', () => {
        expect(escapableEffect(swallowed(10))?.id).toBe('eng');
    });

    it('success removes the off-map effect', () => {
        const result = run(swallowed(5), HIGH);

        expect(types(result.participants)).toEqual([]);
    });

    it('failure keeps the effect and checks against its dc', () => {
        const result = run(swallowed(40), LOW);

        expect(types(result.participants)).toEqual(['eng']);
        expect(JSON.stringify(result.message)).toContain('escapeFail');
    });

    it('success also removes sibling off-map effects of the same ability and source', () => {
        const eng = (id: string, index: number, over = {}) =>
            makeEffect(id, {
                type: 'buff',
                effects: [],
                abilityKey: `maw#${index}@x`,
                source: { participantId: 'x', name: 'x' },
                offMap: { mode: 'engulfed', hostId: 'x' },
                ...over,
            });

        const me = withEffects([
            eng('a', 0, {
                offMap: {
                    mode: 'engulfed',
                    hostId: 'x',
                    escape: { ability: 'strength', dc: 5 },
                },
            }),
            eng('b', 1),
            eng('other', 0, { abilityKey: 'other#0@x' }),
        ]);

        expect(types(run(me, HIGH).participants)).toEqual(['other']);
    });
});
