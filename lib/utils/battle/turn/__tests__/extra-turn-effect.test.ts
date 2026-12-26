import { describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import { ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import type { Ability } from '@/lib/utils/abilities/schema';
import type { BattleSceneState } from '@/lib/utils/battle/store';
import { advanceTurn } from '@/lib/utils/battle/turn';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    SpellDefinitionSchema,
    SpellEffectSchema,
    SpellResolutionSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleParticipant } from '@/types/battle';

const scene: BattleSceneState = {
    id: 'b1',
    campaignId: 'c1',
    status: 'active',
    round: 1,
    turnIndex: 1,
    version: 1,
    eventSeq: 0,
    pendingChoice: null,
    startedAt: null,
    completedAt: null,
};

const extraTurn = { kind: 'extraTurn' } as unknown as Ability['effects'][number];

const onTurnStart = (target?: 'allEnemies') =>
    resolved({
        trigger: { event: 'turnStart' },
        effects: [{ ...extraTurn, ...(target && { target }) } as typeof extraTurn],
    });

function duel(a: BattleParticipant, b: BattleParticipant) {
    let state = { participants: [a, b], scene };

    return () => {
        const out = advanceTurn({
            rules: DEFAULT_RULES,
            participants: state.participants,
            pending: [],
            scene: state.scene,
        });

        state = {
            participants: out.participants,
            scene: { ...state.scene, ...out.scene } as BattleSceneState,
        };

        const { turnIndex, round } = state.scene;

        return {
            turnIndex,
            round,
            who: state.participants[turnIndex],
        };
    };
}

const enemy = (abilities = [] as ReturnType<typeof onTurnStart>[]) =>
    makeParticipant({ id: 'b', side: ParticipantSide.ENEMY, abilities });

describe('extraTurn effect', () => {
    it('gives the turn back after everyone, then the round ends', () => {
        const next = duel(
            makeParticipant({ id: 'a', abilities: [onTurnStart()] }),
            enemy()
        );

        expect(next()).toMatchObject({ turnIndex: 0, round: 2 });
        expect(next()).toMatchObject({ turnIndex: 1, round: 2 });

        const extra = next();

        expect(extra).toMatchObject({ turnIndex: 0, round: 2 });
        expect(extra.who.battleData.extraTurnActive).toBe(true);
        expect(extra.who.battleData.extraTurnRound).toBe(2);

        const after = next();

        expect(after).toMatchObject({ turnIndex: 0, round: 3 });
        expect(after.who.battleData.extraTurnActive).toBe(false);
    });

    it('two who grant each other get one each per round', () => {
        const next = duel(
            makeParticipant({
                id: 'a',
                abilities: [onTurnStart('allEnemies')],
            }),
            enemy([onTurnStart('allEnemies')])
        );

        const order = Array.from({ length: 5 }, () => {
            const t = next();

            return `${t.round}${t.who.basicInfo.id}${t.who.battleData.extraTurnActive ? '+' : ''}`;
        });

        expect(order).toEqual(['2a', '2b', '2a+', '2b+', '3a']);
    });

    it.each([
        ['during an extra turn', { extraTurnActive: true }],
        ['after one in the same round', { extraTurnRound: 2 }],
        ['while airborne', { airborne: { since: 1 } as never }],
    ])('does nothing %s', (_, data) => {
        const a = makeParticipant({ id: 'a', abilities: [onTurnStart()] });

        const r = runAbilities(
            [{ ...a, battleData: { ...a.battleData, ...data } }],
            { type: 'turnStart', actorId: 'a' },
            { round: 2, rng: Math.random, rules: DEFAULT_RULES }
        );

        expect(r.participants[0].actionFlags.hasExtraTurn).toBe(false);
        expect(r.messages).toEqual([]);
    });

    it('writes its line once, and works again next round', () => {
        const a = makeParticipant({ id: 'a', abilities: [onTurnStart()] });

        const run = (ps: BattleParticipant[]) =>
            runAbilities(
                ps,
                { type: 'turnStart', actorId: 'a' },
                { round: 3, rng: Math.random, rules: DEFAULT_RULES }
            );

        const first = run([
            { ...a, battleData: { ...a.battleData, extraTurnRound: 2 } },
        ]);

        expect(first.messages).toEqual([
            expect.objectContaining({ message: 'abilityText.log.extraTurn' }),
        ]);
        expect(run(first.participants).messages).toEqual([]);
    });
});

describe('spells never hold ability-only effects', () => {
    const when = (inner: object) => ({
        kind: 'when',
        if: { type: 'selfHpBelow', percent: 50 },
        then: [inner],
    });

    const grantAbility = {
        kind: 'grantAbility',
        target: 'self',
        duration: { rounds: 1 },
        ability: {
            id: 'x',
            name: 'x',
            trigger: { event: 'turnStart' },
            effects: [{ kind: 'extraTurn' }],
        },
    };

    it.each([
        ['extraTurn', { kind: 'extraTurn' }],
        ['extraTurn in when', when({ kind: 'extraTurn' })],
        [
            'extraTurn in chooseOne',
            {
                kind: 'chooseOne',
                options: [{ kind: 'extraTurn' }, { kind: 'extraTurn' }],
            },
        ],
    ])('rejects %s', (_, effect) => {
        expect(SpellEffectSchema.safeParse(effect).success).toBe(false);
        expect(
            SpellDefinitionSchema.shape.effects.safeParse([effect]).success
        ).toBe(false);
    });

    it('rejects extraTurn among the effects of a passed save', () => {
        const resolution = {
            kind: 'save',
            ability: 'dexterity',
            onSuccess: 'none',
        };

        expect(SpellResolutionSchema.safeParse(resolution).success).toBe(true);
        expect(
            SpellResolutionSchema.safeParse({
                ...resolution,
                onSuccessEffects: [{ kind: 'extraTurn' }],
            }).success
        ).toBe(false);
    });

    it('an ability granted by a spell may give an extra turn', () => {
        expect(SpellEffectSchema.safeParse(grantAbility).success).toBe(true);
    });
});
