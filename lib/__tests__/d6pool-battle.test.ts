import { beforeAll, describe, expect, it, vi } from 'vitest';

import { staticGraph } from './helpers/static-graph';

import {
    D6POOL_RESOLVED,
    D6POOL_SYSTEM,
} from '@/lib/__tests__/fixtures/d6pool/definition';
import { D6POOL_SERVER } from '@/lib/__tests__/fixtures/d6pool/server';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { noActions } from '@/lib/utils/battle/actions/none';
import type { BattleMutationContext } from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { SYSTEM_ROOTS } from '@/scripts/shared/system-ratchet';
import type { BattleAttack } from '@/types/battle';

let attackBodySchema: typeof import('@/lib/schemas/battle/battles').attackBodySchema;

let context: typeof import('@/lib/server/battles/__tests__/mutations/fixtures').context;

let attackMutation: typeof import('@/lib/server/battles/mutations/attack/attack-default').attackMutation;

let nextTurnMutation: typeof import('@/lib/server/battles/mutations/next-turn/next-turn-mutation').nextTurnMutation;

let createStartMutation: typeof import('@/lib/server/battles/mutations/start/start-mutation').createStartMutation;

let castSpell: typeof import('@/lib/utils/battle/spell').castSpell;

let placed: typeof import('@/lib/utils/battle/__tests__/fixtures/placed').placed;

let rollOutcomeOf: typeof import('@/lib/utils/battle/flows/attack/roll-outcome').rollOutcomeOf;

// the global setup already loaded the lookup modules; the mocks below only reach a fresh graph
beforeAll(async () => {
    vi.resetModules();

    ({ attackBodySchema } = await import('@/lib/schemas/battle/battles'));
    ({ context } = await import(
        '@/lib/server/battles/__tests__/mutations/fixtures'
    ));
    ({ attackMutation } = await import(
        '@/lib/server/battles/mutations/attack/attack-default'
    ));
    ({ nextTurnMutation } = await import(
        '@/lib/server/battles/mutations/next-turn/next-turn-mutation'
    ));
    ({ createStartMutation } = await import(
        '@/lib/server/battles/mutations/start/start-mutation'
    ));
    ({ castSpell } = await import('@/lib/utils/battle/spell'));
    ({ placed } = await import('@/lib/utils/battle/__tests__/fixtures/placed'));
    ({ rollOutcomeOf } = await import(
        '@/lib/utils/battle/flows/attack/roll-outcome'
    ));
});

vi.mock('@/lib/utils/rules/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    ruleSystemOf: () => D6POOL_RESOLVED,
    ruleSystemByKey: () => D6POOL_RESOLVED,
    allConditionRestacks: () => [],
}));

vi.mock('@/lib/server/systems/lookup', async (importOriginal) => ({
    ...(await importOriginal<object>()),
    systemServerOf: () => D6POOL_SERVER,
}));

const SPEAR: BattleAttack = {
    id: 's',
    name: 'Spear',
    type: AttackType.MELEE,
    attackBonus: 0,
    damageDice: '1d4',
    damageType: 'piercing',
};

const hpOf = (
    participants: {
        basicInfo: { id: string };
        combatStats: { currentHp: number };
    }[],
    id: string
) => participants.find((p) => p.basicInfo.id === id)?.combatStats.currentHp;

async function startedBattle() {
    const order = [
        placed('a', {
            side: ParticipantSide.ALLY,
            hp: 20,
            attacks: [SPEAR],
            at: { x: 1, y: 1 },
        }),
        placed('t', {
            side: ParticipantSide.ENEMY,
            hp: 2,
            attacks: [SPEAR],
            at: { x: 2, y: 1 },
        }),
    ];

    const prepared = context({ isDM: true, participants: [] });

    const ctx: BattleMutationContext = {
        ...prepared,
        scene: { ...prepared.scene, status: 'prepared', version: 0 },
        meta: {
            ...prepared.meta,
            setup: [{ id: 'u1', type: 'unit', side: 'enemy' }],
        },
    };

    const start = await createStartMutation(async () => ({
        order,
        reserve: [],
        triggerLogEntries: [],
    }))(ctx);

    return { ctx, start };
}

describe('start, attack and next-turn on a d6pool base', () => {
    it('plays a round with no d20 and no wfrp hooks', async () => {
        const { ctx, start } = await startedBattle();

        expect(start.scene).toMatchObject({
            status: 'active',
            round: 1,
            turnIndex: 0,
        });
        expect(start.participants?.map((p) => p.basicInfo.id)).toEqual([
            'a',
            't',
        ]);

        const active: BattleMutationContext = {
            ...ctx,
            scene: { ...ctx.scene, ...start.scene, turnIndex: 0 },
            participants: start.participants ?? [],
        } as BattleMutationContext;

        const hit = await attackMutation(
            active,
            attackBodySchema.parse({
                attackerId: 'a',
                targetId: 't',
                attackId: 's',
                d20Roll: 6,
                damageRolls: [2],
            })
        );

        expect(hpOf(hit.participants ?? [], 't')).toBe(0);

        const moved = nextTurnMutation({
            ...active,
            participants: hit.participants ?? active.participants,
            pending: hit.pending ?? active.pending,
            scene: { ...active.scene, ...hit.scene },
        } as BattleMutationContext);

        expect(moved.scene).toMatchObject({ round: 2, turnIndex: 0 });
        expect(moved.participants?.length).toBe(2);
        expect(hpOf(moved.participants ?? [], 't')).toBe(0);
    });

    it('a miss by the base leaves the target alive', async () => {
        const { ctx, start } = await startedBattle();

        const out = await attackMutation(
            {
                ...ctx,
                scene: { ...ctx.scene, ...start.scene, turnIndex: 0 },
                participants: start.participants ?? [],
            } as BattleMutationContext,
            attackBodySchema.parse({
                attackerId: 'a',
                targetId: 't',
                attackId: 's',
                d20Roll: 2,
                damageRolls: [2],
            })
        );

        expect(hpOf(out.participants ?? [], 't')).toBe(2);
    });
});

describe('the client of a d6pool base', () => {
    it.each([1, 2, 3, 4, 5, 6])(
        'predicts for a roll of %i what the server judges',
        (face) => {
            const attacker = placed('a', { side: ParticipantSide.ALLY });

            const target = placed('t', { side: ParticipantSide.ENEMY });

            const order = [attacker, target];

            const server = D6POOL_RESOLVED.combat.resolveAttack({
                attacker,
                target,
                attack: SPEAR,
                participants: order,
                rules: DEFAULT_RULES,
                rng: () => 0,
                manualRoll: face,
            });

            expect(
                rollOutcomeOf(
                    attacker,
                    target,
                    SPEAR,
                    { order, round: 1, rules: DEFAULT_RULES },
                    { d20: face, mode: 'normal' }
                )
            ).toBe(server.isHit ? 'hit' : 'miss');
        }
    );
});

describe('core actions of a base without them', () => {
    it('has no catalog, so dash is neither listed nor runnable', () => {
        const actions = D6POOL_SYSTEM.combat.actions ?? noActions;

        expect(actions.enabled({} as never)).toBe(false);
        expect(actions.catalog).toEqual({});
        expect('dash' in actions.catalog).toBe(false);
        expect(
            actions.available('dash', {} as never, [], null, {} as never).ok
        ).toBe(false);
        expect(() =>
            actions.run({
                body: { action: 'dash', participantId: 'a' },
            } as never)
        ).toThrow();
    });
});

describe('5e tables of a base without them', () => {
    it('has no random critical effect and no encounter budget', async () => {
        const { critCatalogOf } = await import(
            '@/lib/utils/battle/attack/crit/rules'
        );

        const { encounterBudgetOf } = await import(
            '@/lib/utils/battle/balance/xp-budget'
        );

        expect(critCatalogOf(DEFAULT_RULES)).toBeUndefined();
        expect(
            encounterBudgetOf({
                ...DEFAULT_RULES,
                encounters: { ...DEFAULT_RULES.encounters, balance: 'xp' },
            })
        ).toBeUndefined();
    });
});

describe('import graph of the d6pool battle test', () => {
    it('stops at the generated system roots and reaches no systems/*', () => {
        const graph = staticGraph(
            ['lib/__tests__/d6pool-battle.test.ts'],
            new Set(SYSTEM_ROOTS)
        );

        expect(
            [...graph.files].filter((f) => f.startsWith('systems/'))
        ).toEqual([]);
    });
});

describe('spell attack of a base without a spell attack roll', () => {
    it('hits without rolling and the damage lands', () => {
        const caster = placed('c', {
            side: ParticipantSide.ALLY,
            hp: 20,
            at: { x: 1, y: 1 },
        });

        const target = placed('t', {
            side: ParticipantSide.ENEMY,
            hp: 20,
            at: { x: 2, y: 1 },
        });

        const out = castSpell({
            caster,
            spell: {
                id: 'sp',
                name: 'Bolt',
                level: 0,
                groupId: 'g',
                definition: {
                    dice: 1,
                    cost: 'action',
                    targeting: { kind: 'enemy', range: 60 },
                    resolution: { kind: 'attack' },
                    effects: [
                        {
                            kind: 'dealDamage',
                            amount: { spellRoll: 100 },
                            damageType: 'fire',
                        },
                    ],
                    raceModifiers: [],
                },
            },
            targetIds: ['t'],
            allParticipants: [caster, target],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [4],
            dice: { count: 1, sides: 6 },
            rng: () => 0.5,
            rules: DEFAULT_RULES,
        });

        expect(hpOf(out.allParticipantsUpdated, 't')).toBeLessThan(20);
    });
});

describe('battle plan triggers on a d6pool base', () => {
    it('hpCrossBelow and down fire without any 5e field', async () => {
        const { detectEvents, eventMatches } = await import(
            '@/lib/utils/battle/plan/events'
        );

        const hero = placed('a', { side: ParticipantSide.ALLY, hp: 20 });

        const hurt = {
            ...hero,
            combatStats: {
                ...hero.combatStats,
                currentHp: 0,
                status: 'dead' as const,
            },
        };

        const frame = (participants: (typeof hero)[]) => ({
            participants,
            round: 1,
            turnIndex: 0,
        });

        const before = frame([hero]);

        const after = frame([hurt]);

        const events = detectEvents(before, after);

        expect(
            eventMatches(
                { type: 'hpCrossBelow', who: 'any', percent: 50 },
                events,
                after
            )
        ).toBe(true);
        expect(eventMatches({ type: 'down', who: 'any' }, events, after)).toBe(
            true
        );
    });
});
