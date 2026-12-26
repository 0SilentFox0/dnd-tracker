import { describe, expect, it } from 'vitest';

import '@/lib/server/systems/registry';
import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    attackBodySchema,
    checkRollSchema,
} from '@/lib/schemas/battle/battles';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createAttackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { checkRollMutation } from '@/lib/server/battles/mutations/check-roll/check-roll-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { mechanicAbilities } from '@/lib/utils/abilities/build/mechanics';
import { scaleAbilities, withScales } from '@/lib/utils/abilities/build/scales';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { openChecksOf } from '@/lib/utils/battle/checks/queue';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { settleCheckPause } from '@/lib/utils/battle/pipeline/run-battle-mutation/check-pause';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import { BattleRuleError } from '@/lib/utils/battle/store';
import { fireFirstTurnMechanics } from '@/lib/utils/battle/turn/start/first-turn';
import { mulberry32, pick, randInt, type Rng } from '@/lib/utils/common/rng';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type CustomMechanic,
    CustomMechanicSchema,
} from '@/lib/utils/rules/mechanics/custom-mechanics';
import { SCALE_COLORS } from '@/lib/utils/rules/scales/constants';
import { type Scale, ScaleSchema } from '@/lib/utils/rules/scales/schema';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const SEEDS = 100;

const ROUNDS = 5;

const SYSTEMS: Record<string, Ruleset> = {
    d20: { ...DEFAULT_RULES, system: { key: 'd20' } },
    dnd5e: { ...DEFAULT_RULES, system: { key: 'dnd5e' } },
    homm: { ...DEFAULT_RULES, system: { key: 'homm' } },
    wfrp: WFRP_RULES,
};

const TRIGGERS = [
    { event: 'passive' },
    { event: 'battleStart' },
    { event: 'roundStart' },
    { event: 'roundEnd' },
    { event: 'turnStart' },
    { event: 'turnEnd' },
    { event: 'attack', phase: 'before', role: 'attacker' },
    { event: 'attack', phase: 'after', role: 'target' },
    { event: 'hit', role: 'attacker' },
    { event: 'hit', role: 'target', whose: 'ally' },
    { event: 'miss', role: 'attacker' },
    { event: 'damageTaken', role: 'target' },
    { event: 'damageTaken', role: 'source' },
    { event: 'healed', role: 'target' },
    { event: 'saveResolved', result: 'any', role: 'saver' },
    { event: 'moved', cause: 'any' },
    { event: 'kill', role: 'victimSide' },
    { event: 'lethalDamage' },
    { event: 'effectExpired' },
    { event: 'spellCast', phase: 'after', role: 'caster' },
    { event: 'moraleCheck', result: 'any', whose: 'self' },
    { event: 'reaction', on: 'hitAgainst' },
    { event: 'bonusAction' },
    { event: 'action' },
];

const TARGETS = [
    undefined,
    'self',
    'eventTarget',
    'eventActor',
    'allAllies',
    'allEnemies',
    'everyone',
    'nearbyAllies',
];

const rounds = { rounds: 2 };

const EFFECTS: readonly ((rng: Rng) => object)[] = [
    () => ({ kind: 'extraTurn' }),
    () => ({ kind: 'tempHp', amount: 3 }),
    () => ({ kind: 'heal', amount: 2, revive: true }),
    () => ({ kind: 'dealDamage', amount: 4, damageType: 'fire' }),
    () => ({ kind: 'note', text: 'x' }),
    () => ({ kind: 'applyCondition', condition: 'prone', duration: rounds }),
    (rng) => ({
        kind: 'forcedAction',
        action: pick(rng, ['halt', 'drop', 'prone', 'flee', 'attackRandom']),
    }),
    () => ({ kind: 'modifyStat', stat: 'armorClass', flat: 1 }),
    () => ({
        kind: 'modifyStat',
        stat: 'armorClass',
        flat: 1,
        duration: rounds,
    }),
    () => ({ kind: 'modifyStat', stat: 'maxHp', flat: 5 }),
    () => ({
        kind: 'dot',
        damagePerRound: 2,
        damageType: 'fire',
        duration: rounds,
    }),
    () => ({ kind: 'hot', healPerRound: 2, duration: rounds }),
    () => ({ kind: 'mark', markId: 'm', duration: rounds }),
    () => ({ kind: 'removeMark', markId: 'm' }),
    () => ({ kind: 'cleanse', includeConditions: true }),
    () => ({ kind: 'breakConcentration' }),
    () => ({ kind: 'push', distance: 5 }),
    () => ({ kind: 'changeMorale', delta: -1 }),
];

const withTarget = (rng: Rng, effect: object) => {
    const target = pick(rng, TARGETS);

    return target && rng() < 0.5 ? { ...effect, target } : effect;
};

const effectOf = (rng: Rng): object => {
    const plain = () => withTarget(rng, pick(rng, EFFECTS)(rng));

    if (rng() < 0.6) return plain();

    return withTarget(rng, {
        kind: 'check',
        dice: pick(rng, ['1d10', '1d20', '2d6+1']),
        atLeast: 1 + randInt(rng, 14),
        ...(rng() < 0.5 && { bonus: { formula: 'hero_level' } }),
        success: [plain()],
        ...(rng() < 0.5 && { failure: [plain()] }),
    });
};

/** What a DM could save: invalid draws are redrawn */
function mechanicOf(rng: Rng, id: string, rolls: 'player' | 'auto') {
    for (let attempt = 0; attempt < 200; attempt++) {
        const parsed = CustomMechanicSchema.safeParse({
            id,
            name: id,
            enabled: true,
            appliesTo: pick(rng, ['all', 'heroes', 'units']),
            ability: {
                id: `${id}-${'long'.repeat(20)}`,
                name: id,
                rolls,
                trigger: pick(rng, TRIGGERS),
                effects: Array.from({ length: 1 + randInt(rng, 2) }, () =>
                    effectOf(rng)
                ),
            },
        });

        if (parsed.success) return parsed.data;
    }

    throw new Error('the generator found no valid mechanic');
}

const SWORD: BattleAttack = {
    id: 'sw',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

function fighter(
    id: string,
    side: ParticipantSide,
    rules: Ruleset
): BattleParticipant {
    const who = side === ParticipantSide.ALLY ? 'heroes' : 'units';

    const p = makeParticipant({
        id,
        side,
        hp: 60,
        maxHp: 60,
        abilities: [
            ...mechanicAbilities(rules, who),
            ...scaleAbilities(rules, who),
        ],
    });

    const characteristics = {
        ...DEFAULT_CHARACTERISTICS,
        base: { ...DEFAULT_CHARACTERISTICS.base, ws: 50, s: 30, t: 30 },
    };

    return {
        ...withScales(p, {}, rules, who),
        basicInfo: { ...p.basicInfo, battleId: 'b1', controlledBy: 'dm' },
        abilities: {
            ...p.abilities,
            ...(rules.system.key === 'wfrp' &&
                wfrpAbilitiesOf(characteristics, {
                    ap: { head: 0, arm: 0, body: 0, leg: 0 },
                })),
        },
        battleData: { ...p.battleData, attacks: [SWORD] },
    };
}

const attack = createAttackMutation(
    { loadPool: async () => [], loadSpells: async () => [] } as never,
    { serverRolls: true }
);

function start(rules: Ruleset, rng: Rng): BattleMutationContext {
    const party = [
        fighter('h1', ParticipantSide.ALLY, rules),
        fighter('e1', ParticipantSide.ENEMY, rules),
        fighter('h2', ParticipantSide.ALLY, rules),
        fighter('e2', ParticipantSide.ENEMY, rules),
    ];

    const base = context({ participants: party, rng, isDM: true });

    const ctx = { ...base, meta: { ...base.meta, rules } };

    const run = { round: 1, rng, rules, map: null };

    const begun = runAbilities(
        runAbilities(party, { type: 'battleStart' }, run).participants,
        { type: 'roundStart' },
        run
    ).participants;

    return settle(
        { ...ctx, scene: { ...ctx.scene, status: 'prepared' as never } },
        {
            participants: fireFirstTurnMechanics(begun, run).participants,
            pending: [],
            events: [],
            scene: { status: 'active' },
        }
    );
}

/** What the pipeline does after a mutation */
function settle(
    ctx: BattleMutationContext,
    mutated: MutationResult
): BattleMutationContext {
    const out = settleCheckPause(ctx, mutated, ctx.rng ?? Math.random);

    return {
        ...ctx,
        participants: out.participants,
        pending: out.pending,
        scene: applyScenePatch(ctx.scene, out.scene ?? {}),
    };
}

/** A refusal of the rules is a normal answer of a battle, anything else is a failure */
async function attempt(
    ctx: BattleMutationContext,
    run: () => MutationResult | Promise<MutationResult>
): Promise<BattleMutationContext> {
    try {
        return settle(ctx, await run());
    } catch (error) {
        if (error instanceof BattleRuleError) return ctx;

        throw error;
    }
}

interface Tally {
    strikes: number;
    checks: number;
    extraTurns: Map<string, number>;
}

function countExtraTurn(
    before: BattleMutationContext,
    after: BattleMutationContext,
    tally: Tally
) {
    const taker = after.participants[after.scene.turnIndex];

    if (!taker?.battleData.extraTurnActive) return;

    const old = before.participants.find(
        (p) => p.basicInfo.id === taker.basicInfo.id
    );

    if (old?.battleData.extraTurnActive) return;

    const key = `${after.scene.round}:${taker.basicInfo.id}`;

    tally.extraTurns.set(key, (tally.extraTurns.get(key) ?? 0) + 1);
}

async function play(rules: Ruleset, seed: number): Promise<Tally> {
    const rng = mulberry32(seed);

    let ctx = start(rules, rng);

    const tally: Tally = { strikes: 0, checks: 0, extraTurns: new Map() };

    for (
        let step = 0;
        step < 200 &&
        ctx.scene.status === 'active' &&
        ctx.scene.round <= ROUNDS;
        step++
    ) {
        const before = ctx;

        const open = ctx.participants.flatMap((p) =>
            openChecksOf(p).map((c) => ({
                participantId: p.basicInfo.id,
                checkId: c.id,
                dice: 'auto' as const,
            }))
        );

        if (open.length > 0) {
            tally.checks += open.length;
            ctx = settle(
                ctx,
                await checkRollMutation(
                    ctx,
                    checkRollSchema.parse({ rolls: open }),
                    { loadPool: async () => ({ units: [], races: [] }) }
                )
            );
            countExtraTurn(before, ctx, tally);
            continue;
        }

        const actor = ctx.participants[ctx.scene.turnIndex];

        const foe = ctx.participants.find(
            (p) =>
                p.basicInfo.side !== actor.basicInfo.side &&
                p.combatStats.status === 'active'
        );

        if (foe && !actor.actionFlags.hasUsedAction) {
            const current = ctx;

            ctx = await attempt(current, async () => {
                const out = await attack(
                    current,
                    attackBodySchema.parse({
                        attackerId: actor.basicInfo.id,
                        targetId: foe.basicInfo.id,
                        attackId: 'sw',
                        d20Roll: 1 + randInt(rng, 20),
                        damageRolls: [1 + randInt(rng, 6)],
                    })
                );

                tally.strikes++;

                return out;
            });
        }

        if (
            ctx.scene.status === 'active' &&
            ctx.scene.turnIndex === before.scene.turnIndex &&
            ctx.scene.round === before.scene.round &&
            !ctx.participants.some((p) => openChecksOf(p).length > 0)
        ) {
            const current = ctx;

            ctx = await attempt(current, () => nextTurnMutation(current));
        }

        countExtraTurn(before, ctx, tally);
    }

    // the battle got somewhere: it ended or played all its rounds
    expect(
        ctx.scene.status !== 'active' || ctx.scene.round > ROUNDS,
        `stuck in round ${ctx.scene.round}`
    ).toBe(true);

    return tally;
}

function rulesFor(
    base: Ruleset,
    seed: number,
    rolls: 'player' | 'auto'
): Ruleset {
    const rng = mulberry32(seed * 7919);

    const list: CustomMechanic[] = Array.from(
        { length: randInt(rng, 5) },
        (_, i) => mechanicOf(rng, `m${i}`.padEnd(40, '-'), rolls)
    );

    return { ...base, customMechanics: { list } };
}

describe.each(Object.keys(SYSTEMS))('random mechanics on %s', (key) => {
    it.each(['player', 'auto'] as const)(
        '100 sets with %s rolls play five rounds',
        async (rolls) => {
            const failures: string[] = [];

            let strikes = 0;

            let checks = 0;

            for (let seed = 1; seed <= SEEDS; seed++) {
                const rules = rulesFor(SYSTEMS[key], seed, rolls);

                try {
                    const tally = await play(rules, seed);

                    strikes += tally.strikes;
                    checks += tally.checks;

                    for (const [turn, count] of tally.extraTurns)
                        if (count > 1)
                            failures.push(
                                `seed ${seed}: ${count} extra turns at ${turn}`
                            );
                } catch (error) {
                    failures.push(
                        `seed ${seed}: ${(error as Error).stack?.split('\n').slice(0, 6).join(' ')} ${JSON.stringify(rules.customMechanics.list.map((m) => m.ability))}`
                    );
                }
            }

            expect(failures.slice(0, 5), `${failures.length} failed`).toEqual(
                []
            );
            expect(strikes).toBeGreaterThan(SEEDS);
            expect(checks > 0).toBe(rolls === 'player');
        },
        60_000
    );
});

const SCALE_IDS = ['fatigue', 'mind', 'rot'];

const scaleEffectOf = (rng: Rng): object => {
    const scale = pick(rng, SCALE_IDS);

    return withTarget(
        rng,
        pick(rng, [
            {
                kind: 'changeScale',
                scale,
                op: pick(rng, ['add', 'subtract', 'set']),
                amount: pick(rng, [1, 3, '1d4']),
            },
            { kind: 'modifyStat', stat: 'scale', scale, flat: 2 },
            {
                kind: 'modifyStat',
                stat: 'scale',
                scale,
                flat: -1,
                duration: rounds,
            },
            { kind: 'flag', flag: 'scaleFloor', scale, value: 1 },
            { kind: 'flag', flag: 'scaleIgnore', scale },
            { kind: 'flag', flag: 'scaleChance', scale, percent: 25 },
            {
                kind: 'check',
                scale,
                dice: '1d10',
                bonus: {
                    formula: `scale_${scale} + floor(scale_${scale}_chance / 10)`,
                },
                atLeast: 1 + randInt(rng, 11),
                success: [{ kind: 'extraTurn' }],
                ...(rng() < 0.5 && {
                    failure: [
                        {
                            kind: 'forcedAction',
                            action: 'halt',
                            spendReaction: true,
                        },
                    ],
                }),
            },
        ])
    );
};

function scaleOf(rng: Rng, id: string): Scale {
    for (let attempt = 0; attempt < 200; attempt++) {
        const min = pick(rng, [-5, -3, 0]);

        const other = pick(
            rng,
            SCALE_IDS.filter((s) => s !== id)
        );

        const parsed = ScaleSchema.safeParse({
            id,
            name: id,
            enabled: rng() < 0.9,
            color: SCALE_COLORS[0],
            appliesTo: pick(rng, ['all', 'all', 'heroes', 'units']),
            min,
            max: pick(rng, [3, 10]),
            start: pick(rng, [min, 0, 2]),
            visibleTo: pick(rng, ['all', 'allies', 'dm']),
            keep: pick(rng, ['battle', 'always']),
            recovery: [],
            fear: rng() < 0.5,
            thresholds: Array.from({ length: randInt(rng, 3) }, (_, i) => ({
                id: `t${i}`,
                name: `t${i}`,
                when: pick(rng, ['atLeast', 'atMost']),
                value: pick(rng, [-1, 0, 2]),
                effects: [
                    pick(rng, [
                        { kind: 'modifyStat', stat: 'armorClass', flat: -1 },
                        { kind: 'modifyStat', stat: 'attackBonus', flat: -2 },
                        { kind: 'modifyStat', stat: 'speed', flat: -5 },
                        {
                            kind: 'modifyStat',
                            stat: 'scale',
                            scale: other,
                            flat: 1,
                        },
                        {
                            kind: 'flag',
                            flag: 'scaleChance',
                            scale: other,
                            percent: 10,
                        },
                    ]),
                ],
            })),
        });

        if (parsed.success) return parsed.data;
    }

    throw new Error('the generator found no valid scale');
}

/** Mechanics that change, read and check the scales they are generated with */
function scaleRulesFor(
    base: Ruleset,
    seed: number,
    rolls: 'player' | 'auto'
): Ruleset {
    const rng = mulberry32(seed * 104729);

    const list = SCALE_IDS.slice(0, 1 + randInt(rng, 3)).map((id) =>
        scaleOf(rng, id)
    );

    const mechanics: CustomMechanic[] = [];

    const count = 1 + randInt(rng, 4);

    for (
        let attempt = 0;
        attempt < 200 && mechanics.length < count;
        attempt++
    ) {
        const scale = pick(rng, SCALE_IDS);

        const id = `s${mechanics.length}`;

        const parsed = CustomMechanicSchema.safeParse({
            id,
            name: id,
            enabled: true,
            appliesTo: 'all',
            ability: {
                id,
                name: id,
                rolls,
                trigger: pick(rng, [
                    ...TRIGGERS.filter((t) => t.event !== 'moraleCheck'),
                    {
                        event: 'checkResolved',
                        scale,
                        result: 'any',
                        whose: pick(rng, ['self', 'ally']),
                    },
                ]),
                ...(rng() < 0.5 && {
                    condition: {
                        type: 'scaleAtLeast',
                        who: 'self',
                        scale,
                        value: pick(rng, [-1, 0, 1]),
                    },
                }),
                effects: Array.from({ length: 1 + randInt(rng, 2) }, () =>
                    scaleEffectOf(rng)
                ),
            },
        });

        if (parsed.success) mechanics.push(parsed.data);
    }

    return {
        ...base,
        scales: { list },
        customMechanics: { list: mechanics },
    };
}

describe.each(Object.keys(SYSTEMS))('random scales on %s', (key) => {
    it.each(['player', 'auto'] as const)(
        '100 sets with %s rolls play five rounds',
        async (rolls) => {
            const failures: string[] = [];

            let strikes = 0;

            for (let seed = 1; seed <= SEEDS; seed++) {
                const rules = scaleRulesFor(SYSTEMS[key], seed, rolls);

                try {
                    strikes += (await play(rules, seed)).strikes;
                } catch (error) {
                    failures.push(
                        `seed ${seed}: ${(error as Error).stack?.split('\n').slice(0, 6).join(' ')} ${JSON.stringify([rules.scales.list, rules.customMechanics.list.map((m) => m.ability)])}`
                    );
                }
            }

            expect(failures.slice(0, 5), `${failures.length} failed`).toEqual(
                []
            );
            expect(strikes).toBeGreaterThan(SEEDS);
        },
        60_000
    );
});

describe('checks and switched-off modules', () => {
    const only = (effects: object[]) =>
        CustomMechanicSchema.parse({
            id: 'm',
            name: 'm',
            enabled: true,
            appliesTo: 'all',
            ability: {
                id: 'm',
                name: 'm',
                trigger: { event: 'turnStart' },
                effects,
            },
        });

    const turnStart = (rules: Ruleset, rng: Rng) =>
        runAbilities(
            [fighter('h1', ParticipantSide.ALLY, rules)],
            { type: 'turnStart', actorId: 'h1' },
            { round: 1, rng, rules }
        );

    it('never rolls a check a person should roll', () => {
        const rules = {
            ...SYSTEMS.dnd5e,
            customMechanics: {
                list: [
                    only([
                        {
                            kind: 'check',
                            dice: '1d20',
                            atLeast: 10,
                            success: [{ kind: 'extraTurn' }],
                        },
                    ]),
                ],
            },
        };

        const run = turnStart(rules, () => {
            throw new Error('rolled');
        });

        expect(openChecksOf(run.participants[0])).toHaveLength(1);
    });

    it('does nothing with an effect of a module that is off', () => {
        const rules = {
            ...SYSTEMS.d20,
            customMechanics: {
                list: [
                    only([
                        {
                            kind: 'changeScale',
                            scale: 'courage',
                            op: 'add',
                            amount: -1,
                        },
                    ]),
                ],
            },
        };

        const before = fighter('h1', ParticipantSide.ALLY, rules);

        const run = turnStart(rules, () => 0.5);

        expect(run.participants[0].battleData.system).toEqual(
            before.battleData.system
        );
        expect(run.participants[0].battleData.scales).toEqual(
            before.battleData.scales
        );
        expect(run.participants[0].battleData.activeEffects).toEqual([]);
        expect(run.messages).toEqual([]);
    });
});
