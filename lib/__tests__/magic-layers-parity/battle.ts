// One battle of casters through the production mutations, everything random drawn from the seed
import { vi } from 'vitest';

import { canon, hash } from './canon';
import type { BattleRecord } from './record';
import {
    buildCreature,
    buildHero,
    type HeroSheet,
    heroSheet,
    type Pack,
    pick,
    spellsOf,
    storeSpells,
} from './world';

import { BattleStatus, ParticipantSide } from '@/lib/constants/battle';
import {
    attackBodySchema,
    castSpellInputSchema,
    type CounterWindowBody,
} from '@/lib/schemas/battle/battles';
import { context } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { createAttackMutation } from '@/lib/server/battles/mutations/attack/attack-mutation';
import { completeMutation } from '@/lib/server/battles/mutations/complete/complete-mutation';
import { createCounterWindowMutation } from '@/lib/server/battles/mutations/counter-window/counter-window-mutation';
import { nextTurnMutation } from '@/lib/server/battles/mutations/next-turn/next-turn-mutation';
import { createSpellMutation } from '@/lib/server/battles/mutations/spell/spell-mutation';
import { createStartMutation } from '@/lib/server/battles/mutations/start/start-mutation';
import { applyBakedAuras } from '@/lib/utils/abilities/build/bake';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { counterPendingOf } from '@/lib/utils/battle/counter/pending';
import { modeEnter } from '@/lib/utils/battle/modes/server';
import type {
    BattleMutationContext,
    MutationResult,
} from '@/lib/utils/battle/pipeline/run-battle-mutation';
import { settleCheckPause } from '@/lib/utils/battle/pipeline/run-battle-mutation/check-pause';
import { settlePhase } from '@/lib/utils/battle/pipeline/run-battle-mutation/settle';
import { reactionPendingOf } from '@/lib/utils/battle/reaction/pending';
import { applyScenePatch } from '@/lib/utils/battle/scene-state';
import {
    calculateInitiative,
    sortByInitiative,
} from '@/lib/utils/battle/turn/initiative/initiative';
import { runJoinTriggers } from '@/lib/utils/battle/turn/round/join-triggers';
import { fireFirstTurnMechanics } from '@/lib/utils/battle/turn/start/first-turn';
import {
    applyCharacterResources,
    battleResultOutcome,
    storedCharacterState,
} from '@/lib/utils/characters/resources/battle';
import { applyRest } from '@/lib/utils/characters/resources/rest';
import { readResources } from '@/lib/utils/characters/resources/schema';
import { buildCharacterSheet } from '@/lib/utils/characters/sheet';
import { mulberry32, type Rng } from '@/lib/utils/common/rng';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type { BattleParticipant } from '@/types/battle';

const TURNS = 14;

const CLOCK = 1_700_000_000_000;

export interface Step {
    label: string;
    draws: number;
    before: BattleParticipant[];
    after: BattleParticipant[];
    /** The request of a cast that went through */
    cast?: { casterId: string; spellId: string; slotKey?: string };
    error?: string;
    events: unknown[];
}

export interface Setup {
    seed: number;
    rules: Ruleset;
    pack: Pack;
    /** Called after every step; the checks of the random rules live here */
    onStep?(step: Step, ctx: BattleMutationContext): void | Promise<void>;
    /** Rules changed between building the heroes and the start (a change past the lock) */
    heroes?(sheets: HeroSheet[]): void;
    creatures?: [string, ParticipantSide][];
    /** What `buildStartOrder` of the new tree does besides the shared steps */
    prepare?(p: BattleParticipant): BattleParticipant;
}

/** Ids and clocks made from the battle's own counters, `Math.random` from its counted rng */
function stubEntropy(rng: Rng) {
    let ids = 0;

    const bytes = mulberry32(1);

    vi.useFakeTimers({ toFake: ['Date'], now: CLOCK });

    const spies = [
        vi.spyOn(Math, 'random').mockImplementation(rng),
                vi
            .spyOn(crypto, 'randomUUID')
            .mockImplementation(
                () =>
                    `00000000-0000-4000-8000-${String(ids++).padStart(12, '0')}` as const
            ),
        vi.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
            const out = array as unknown as Uint32Array;

            for (let i = 0; i < out.length; i++)
                out[i] = Math.floor(bytes() * 2 ** 32);

            return array;
        }),
    ];

    return () => {
        spies.forEach((spy) => spy.mockRestore());
        vi.useRealTimers();
    };
}

const messageOf = (error: unknown): string => {
    if (!(error instanceof Error)) throw error;

    // a crash of the code is a finding, a refusal is a part of the battle
    if (error instanceof TypeError || error instanceof ReferenceError)
        throw error;

    const { params } = error as { params?: unknown };

    return `${error.name}: ${error.message} ${params ? canon(params) : ''}`;
};

export async function playBattle(setup: Setup) {
    const { seed, rules, pack } = setup;

    const base = mulberry32(seed);

    let draws = 0;

    const rng: Rng = () => {
        draws++;

        return base();
    };

    const decide = mulberry32(seed ^ 0x5f5f5f);

    const restore = stubEntropy(rng);

    try {
        return await play(setup, {
            rng,
            decide,
            drawn: () => draws,
            rules,
            pack,
        });
    } finally {
        restore();
    }
}

interface Dice {
    rng: Rng;
    decide: Rng;
    drawn(): number;
    rules: Ruleset;
    pack: Pack;
}

async function play(setup: Setup, dice: Dice) {
    const { rng, decide, rules, pack } = dice;

    storeSpells(pack);

    const spells = new Map(spellsOf(pack).map((s) => [s.id, s]));

    const sheets = [
        heroSheet('ada', ParticipantSide.ALLY, pack, decide),
        heroSheet('bo', ParticipantSide.ALLY, pack, decide),
        heroSheet('cy', ParticipantSide.ENEMY, pack, decide),
    ];

    setup.heroes?.(sheets);

    const field = await Promise.all(sheets.map((x) => buildHero(x, rules)));

    for (const [id, side] of setup.creatures ?? [
        ['imp', ParticipantSide.ENEMY],
        ['ogre', ParticipantSide.ENEMY],
    ]) {
        const built = await buildCreature(id, pack, rules, decide);

        field.push({ ...built, basicInfo: { ...built.basicInfo, side } });
    }

    const steps: Step[] = [];

    const tally = { casts: 0, refused: 0, windows: 0 };

    let ctx: BattleMutationContext;

    const run = { round: 1, rng, rules, map: null };

    const apply = async (
        label: string,
        mutate: (
            c: BattleMutationContext
        ) => MutationResult | Promise<MutationResult>,
        cast?: Step['cast']
    ): Promise<boolean> => {
        const loaded = ctx;

        let error: string | undefined;

        let events: unknown[] = [];

        try {
            const settled = settleCheckPause(loaded, await mutate(loaded), rng);

            const out = settlePhase({
                loaded,
                withPlan: settled,
                isDryRun: false,
                rng,
                skipGrantExpiry: !!settled.history,
            });

            events = out.events ?? [];

            ctx = {
                ...loaded,
                participants: out.participants,
                pending: out.pending,
                scene: applyScenePatch(loaded.scene, out.scene ?? {}),
            };
        } catch (caught) {
            error = messageOf(caught);
        }

        const step: Step = {
            label,
            draws: dice.drawn(),
            before: loaded.participants,
            after: ctx.participants,
            ...(cast && !error && { cast }),
            ...(error && { error }),
            events,
        };

        steps.push(step);

        await setup.onStep?.(step, ctx);

        return !error;
    };

    const fresh = context({ participants: field, rng, isDM: true });

    ctx = {
        ...fresh,
        userId: 'dm',
        scene: { ...fresh.scene, status: BattleStatus.PREPARED },
        meta: {
            ...fresh.meta,
            rules,
            createdAt: new Date(CLOCK),
            setup: [{ id: 'x', type: 'unit', side: 'ally' }] as never,
        },
    };

    // what `buildStartOrder` does after it has read the rows
    await apply(
        'start',
        createStartMutation(async () => {
            const aured = applyBakedAuras(
                field,
                new Set(field.map((p) => p.basicInfo.id))
            );

            const joined = runJoinTriggers(
                aured.map((p) => modeEnter(null, p)),
                run
            ).participants;

            const begun = runAbilities(
                joined,
                { type: 'roundStart' },
                run
            ).participants;

            const rolled = begun.map((p) => ({
                ...p,
                abilities: {
                    ...p.abilities,
                    initiative: calculateInitiative(p, begun, { rules }),
                },
            }));

            const order = fireFirstTurnMechanics(
                sortByInitiative(rolled, rules),
                run
            ).participants;

            return {
                order: setup.prepare ? order.map(setup.prepare) : order,
                reserve: [],
                triggerLogEntries: [],
                heroesRead: [],
            };
        })
    );

    const spellMutation = createSpellMutation(undefined, { serverRolls: true });

    const attackMutation = createAttackMutation(undefined, {
        serverRolls: true,
    });

    const windowMutation = createCounterWindowMutation({ now: () => CLOCK });

    const others = (of: BattleParticipant, sameSide: boolean) =>
        ctx.participants.filter(
            (p) =>
                p !== of && (p.basicInfo.side === of.basicInfo.side) === sameSide
        );

    async function answerWindows(): Promise<void> {
        for (let i = 0; i < 8; i++) {
            const choice = ctx.scene.pendingChoice;

            if (!choice) return;

            const pending =
                counterPendingOf(choice) ?? reactionPendingOf(choice);

            if (!pending) break;

            tally.windows++;

            const offers: readonly {
                reactorId: string;
                slotLevels?: number[];
                system?: unknown;
            }[] = pending.shown.offers;

            const offer = pick(offers, decide);

            const roll = decide();

            const body = {
                windowId: pending.shown.windowId,
                reactorId: offer.reactorId,
                ...(roll < 0.55
                    ? {
                          action: offer.system ? 'react' : 'counter',
                          ...(offer.slotLevels?.length && {
                              slotLevel: pick(offer.slotLevels, decide),
                          }),
                      }
                    : { action: roll < 0.9 ? 'pass' : 'closeAll' }),
            } as CounterWindowBody;

            const ok = await apply(`window ${body.action}`, (c) =>
                windowMutation(c, body)
            );

            if (!ok)
                await apply('window closeAll', (c) =>
                    windowMutation(c, {
                        action: 'closeAll',
                        windowId: pending.shown.windowId,
                    })
                );
        }

        if (ctx.scene.pendingChoice) {
            steps.push({
                label: `choice dropped ${Object.keys(ctx.scene.pendingChoice)}`,
                draws: dice.drawn(),
                before: ctx.participants,
                after: ctx.participants,
                events: [],
            });
            ctx = { ...ctx, scene: { ...ctx.scene, pendingChoice: null } };
        }
    }

    function targetsOf(caster: BattleParticipant, kind: string | undefined) {
        const enemies = others(caster, false).map((p) => p.basicInfo.id);

        const allies = others(caster, true).map((p) => p.basicInfo.id);

        if (kind === 'self') return [caster.basicInfo.id];

        if (kind === 'ally')
            return [pick([caster.basicInfo.id, ...allies], decide)];

        const count = 1 + Math.floor(decide() * 2);

        return [
            ...new Set(
                Array.from({ length: count }, () => pick(enemies, decide))
            ),
        ];
    }

    async function cast(caster: BattleParticipant): Promise<void> {
        const known = caster.spellcasting.knownSpells;

        const spell = spells.get(pick(known, decide));

        if (!spell) return;

        // read from the hero, not from the resource: the old tree offers no options
        const keys = Object.entries(caster.spellcasting.spellSlots)
            .filter(([, slot]) => slot.current > 0)
            .map(([key]) => key)
            .filter((key) => /^([1-9]|pact)$/.test(key));

        // only a marked hero has these, the old tree never draws for them
        const paid =
            caster.spellcasting.layer && spell.level > 0 && decide() < 0.5
                ? `${decide() < 0.6 ? 'pay' : 'hp'}:${Math.min(9, spell.level + Math.floor(decide() * 2))}`
                : undefined;

        const slotKey =
            paid ??
            (keys.length && spell.level > 0 && decide() < 0.4
                ? pick(keys, decide)
                : undefined);

        const request = castSpellInputSchema.parse({
            casterId: caster.basicInfo.id,
            spellId: spell.id,
            targetIds: targetsOf(caster, spell.targeting?.kind),
            optionIndex: 0,
            ...(slotKey && { slotKey }),
        });

        const ok = await apply(
            `cast ${caster.basicInfo.id} ${spell.id} ${slotKey ?? ''}`,
            (c) => spellMutation(c, request),
            { casterId: request.casterId, spellId: spell.id, slotKey }
        );

        if (ok) tally.casts++;
        else tally.refused++;

        await answerWindows();
    }

    for (let turn = 0; turn < TURNS; turn++) {
        if (ctx.scene.status !== BattleStatus.ACTIVE) break;

        const actor = ctx.participants[ctx.scene.turnIndex];

        // several tries: a refused cast leaves the action free
        for (let attempt = 0; attempt < 3; attempt++) {
            const now = ctx.participants.find(
                (p) => p.basicInfo.id === actor.basicInfo.id
            ) as BattleParticipant;

            if (now.combatStats.currentHp <= 0 || ctx.scene.pendingChoice)
                break;

            if (now.spellcasting.knownSpells.length && decide() < 0.85)
                await cast(now);
        }

        const attacker = ctx.participants.find(
            (p) => p.basicInfo.id === actor.basicInfo.id
        ) as BattleParticipant;

        const foes = others(attacker, false);

        if (decide() < 0.35 && attacker.battleData.attacks.length && foes.length)
            await apply(`attack ${attacker.basicInfo.id}`, (c) =>
                attackMutation(
                    c,
                    attackBodySchema.parse({
                        attackerId: attacker.basicInfo.id,
                        targetId: pick(foes, decide).basicInfo.id,
                        attackId: attacker.battleData.attacks[0].id,
                        d20Roll: 1 + Math.floor(decide() * 20),
                    })
                )
            );

        await answerWindows();

        if (!(await apply('next', (c) => nextTurnMutation(c)))) break;

        await answerWindows();
    }

    if (ctx.scene.status === BattleStatus.ACTIVE)
        await apply('complete', (c) => completeMutation(c, {}));

    const after = await Promise.all(
        sheets.map((sheet) => afterBattle(sheet, ctx.participants, rules))
    );

    return { steps, tally, after, ctx: ctx, draws: dice.drawn(), sheets };
}

/** The write-back of a battle, both rests and the sheet the player then sees */
async function afterBattle(
    sheet: HeroSheet,
    participants: BattleParticipant[],
    rules: Ruleset
) {
    const p = participants.find((x) => x.basicInfo.id === sheet.id) as BattleParticipant;

    const outcome = battleResultOutcome(
        readResources(sheet.row.resources),
        p,
        rules
    );

    const rest = ruleSystemOf(rules).rest;

    const rested = (kind: 'short' | 'long') =>
        applyRest(kind, outcome.resources, {
            rest,
            rules,
            classes: [],
        });

    const states = [outcome.resources, rested('short'), rested('long')];

    const sheetsRead = [];

    for (const resources of states) {
        const rebuilt = await buildHero(sheet, rules, resources);

        sheetsRead.push({
            rebuilt,
            applied: applyCharacterResources(
                await buildHero(sheet, rules),
                storedCharacterState({ ...sheet.row, resources }, rules),
                rules
            ),
            view: buildCharacterSheet({
                participant: rebuilt,
                viewer: { isDM: true } as never,
                maxLevel: 20,
                rules,
                character: { ...sheet.row, resources } as never,
                raceIcon: null,
                raceColor: null,
                immunities: [],
                artifacts: [],
                spells: [],
                personalSkill: null,
            }),
        });
    }

    return { outcome, states, sheetsRead, participant: p };
}

export type Played = Awaited<ReturnType<typeof playBattle>>;

export function recordOf(played: Played, readable: boolean): BattleRecord {
    const { steps, tally, after, draws } = played;

    return {
        participants: hash(steps.map((s) => s.after)),
        journal: hash(steps.map((s) => [s.label, s.events, s.error])),
        rng: hash(steps.map((s) => s.draws)),
        sheets: hash(
            after.map(({ outcome, states, sheetsRead }) => ({
                outcome,
                states,
                sheetsRead,
            }))
        ),
        draws,
        ...tally,
        ...(readable && {
            steps: steps.map(
                (s) =>
                    `${s.label}${s.error ? ` ! ${s.error}` : ''} | ${s.draws} | ${hash(s.after)} | ${hash(s.events)}`
            ),
        }),
    };
}
