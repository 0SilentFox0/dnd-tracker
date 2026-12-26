/** 200 seeded fights of five rounds per base, the module against the ready mechanic */
import { beforeAll, describe, expect, it, vi } from 'vitest';

import {
    type Base,
    Fight,
    type Mode,
    MODES,
    mulberry32,
    passiveFlag,
    rally,
    rulesFor,
    unit,
    type UnitSpec,
    withWolf,
    WOLF_ID,
} from './parity/kit';

import '@/lib/server/systems/registry';
import '@/lib/test/install-systems';
import { AttackType } from '@/lib/constants/battle';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { CRITICAL_FAIL_EFFECTS } from '@/systems/d20/rules/crit/attack-table';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

beforeAll(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
});

const FIGHTS = 200;

const ROUNDS = 5;

const FLAGS = {
    extra1: passiveFlag('extraRetaliations', { count: 1 }),
    extra2: passiveFlag('extraRetaliations', { count: 2 }),
    unlimited: passiveFlag('unlimitedRetaliation'),
    noRetaliation: passiveFlag('noRetaliation'),
    counterShot: passiveFlag('counterAttack', {
        attackKinds: [AttackType.RANGED],
        bonusPercent: 50,
    }),
    thorns: passiveFlag('thorns', {
        damage: 3,
        damageType: 'piercing',
        attackKinds: [AttackType.MELEE],
    }),
    rally,
} satisfies Record<string, ResolvedAbility>;

type Flag = keyof typeof FLAGS;

const FLAG_NAMES = Object.keys(FLAGS) as Flag[];

interface Seat {
    spec: UnitSpec;
    flags: Flag[];
}

function seats(random: () => number): Seat[] {
    return ['a', 'b', 'd', 'e'].map((id, i) => {
        const flags = FLAG_NAMES.filter(() => random() < 0.18);

        return {
            flags,
            spec: {
                id,
                hero: i < 2,
                enemy: i >= 2,
                hp: 120 + Math.floor(random() * 160),
                reactionSpent: random() < 0.1,
                abilities: flags.map((f) => FLAGS[f]),
            },
        };
    });
}

const pick = <T>(random: () => number, list: readonly T[]): T =>
    list[Math.floor(random() * list.length)];

const standing = (p: BattleParticipant) => p.combatStats.status === 'active';

async function strike(f: Fight, actor: BattleParticipant, random: () => number) {
    const foes = f.ctx.participants.filter(
        (p) => p.basicInfo.side !== actor.basicInfo.side && standing(p)
    );

    if (!foes.length) return null;

    const attack = pick(random, actor.battleData.attacks);

    const count = (attack.maxTargets ?? 1) > 1 ? pick(random, [1, 2, 3]) : 1;

    // a volley strikes each target once, so the targets differ
    const targetIds = [...foes]
        .sort(() => random() - 0.5)
        .slice(0, count)
        .map((p) => p.basicInfo.id);

    await f.serverAttack({
        attackerId: actor.basicInfo.id,
        targetIds,
        attackId: attack.id,
    });

    return { attackerId: actor.basicInfo.id, targetIds, type: attack.type };
}

type Strike = NonNullable<Awaited<ReturnType<typeof strike>>>;

async function play(mode: Mode, rules: Ruleset, seed: number) {
    const random = mulberry32(seed * 7919);

    const table = seats(random);

    const summoned = seed % 4 === 0;

    const order = table.map((s) => unit(rules, s.spec));

    const f = new Fight(
        mode,
        rules,
        summoned ? [...order, await withWolf(rules, order, 'd')] : order,
        seed,
        seed % 10 === 0
    );

    const strikes: (Strike & { from: number; to: number })[] = [];

    const attack = async (actor: BattleParticipant) => {
        const from = f.steps.length;

        const made = await strike(f, actor, random);

        if (made) strikes.push({ ...made, from, to: f.steps.length });
    };

    for (let turn = 0; turn < 40; turn++) {
        const { round, status } = f.ctx.scene;

        if (round > ROUNDS || status !== 'active') break;

        // one to four attacks of the current actor: more strikes on spent and fresh reactions
        for (let n = 1 + Math.floor(random() * 2); n > 0; n--) {
            const actor = f.current;

            if (!standing(actor) || f.ctx.scene.status !== 'active') break;

            f.refreshAction(actor.basicInfo.id);
            await attack(actor);
        }

        if (f.ctx.scene.status !== 'active') break;

        await f.endTurn();
    }

    return { f, table, strikes };
}

/** Counts of given answers wiped while it was somebody else's turn: the reaction came back */
function restoredOutOfTurn({ steps }: Fight): number {
    let restored = 0;

    for (let i = 1; i < steps.length; i++) {
        const { turnIndex } = steps[i].scene;

        restored += steps[i].participants.filter(
            (p, j) =>
                j !== turnIndex &&
                p.answers === 0 &&
                steps[i - 1].participants[j].answers > 0
        ).length;
    }

    return restored;
}

const PROVOKES = CRITICAL_FAIL_EFFECTS.filter(
    (e) => e.effect.type === 'provoke_opportunity_attack'
).map((e) => e.id);

/** Critical misses of this attack that provoked the free strike of the opportunity module */
const provokedIn = ({ steps }: Fight, { from, to }: { from: number; to: number }) =>
    steps
        .slice(from, to)
        .flatMap((step) => step.events)
        .filter((e) => {
            const crit = (
                e.details.actionDetails as {
                    criticalEffect?: { id: number; type: string };
                }
            ).criticalEffect;

            return (
                e.type === 'attack' &&
                crit?.type === 'fail' &&
                PROVOKES.includes(crit.id)
            );
        }).length;

describe.each(['homm', 'dnd5e'] as Base[])('random fights in %s', (base) => {
    it(`play ${FIGHTS} fights the same`, async () => {
        const [withModule, withMechanic] = MODES.map((mode) =>
            rulesFor(base, mode)
        );

        const seen = {
            strikes: 0,
            series: 0,
            answers: 0,
            steps: 0,
            rounds: 0,
            ranged: 0,
            rangedAnswered: 0,
            provoked: 0,
            restored: 0,
            summonAnswers: 0,
            noRetaliation: 0,
            ...(Object.fromEntries(FLAG_NAMES.map((f) => [f, 0])) as Record<
                Flag,
                number
            >),
        };

        for (let seed = 1; seed <= FIGHTS; seed++) {
            const a = await play('module', withModule, seed);

            const b = await play('mechanic', withMechanic, seed);

            // the deep matcher is slow on 400 fights: it runs only when the text differs
            if (JSON.stringify(b.f.steps) !== JSON.stringify(a.f.steps))
                expect(b.f.steps, `seed ${seed}`).toEqual(a.f.steps);

            seen.restored += restoredOutOfTurn(a.f);
            seen.steps += a.f.steps.length;
            seen.rounds += a.f.ctx.scene.round > ROUNDS ? 1 : 0;

            const flagsOf = (id: string) =>
                a.table.find((s) => s.spec.id === id)?.flags ?? [];

            for (const s of a.strikes) {
                const answers = a.f.steps
                    .slice(s.from, s.to)
                    .flatMap((step) => step.events)
                    .filter((e) => e.type === 'retaliation');

                seen.provoked += provokedIn(a.f, s);

                seen.strikes += s.targetIds.length;
                seen.series += s.targetIds.length > 1 ? 1 : 0;
                seen.answers += answers.length;
                seen.ranged += s.type === AttackType.RANGED ? 1 : 0;
                seen.noRetaliation += flagsOf(s.attackerId).includes(
                    'noRetaliation'
                )
                    ? 1
                    : 0;

                for (const e of answers) {
                    const owner = e.actorId ?? '';

                    if (owner === WOLF_ID) seen.summonAnswers++;

                    if (s.type === AttackType.RANGED) seen.rangedAnswered++;

                    for (const flag of flagsOf(owner)) seen[flag]++;
                }
            }
        }

        // the comparison must not pass for want of anything to compare
        const floor: typeof seen = {
            strikes: 3000,
            series: 500,
            answers: 700,
            steps: 5000,
            rounds: 100,
            ranged: 500,
            rangedAnswered: 40,
            provoked: 30,
            restored: 100,
            summonAnswers: 20,
            noRetaliation: 100,
            extra1: 80,
            extra2: 80,
            unlimited: 80,
            counterShot: 80,
            thorns: 80,
            rally: 80,
        };

        if (process.env.PARITY_STATS) console.info(base, seen);

        for (const key of Object.keys(floor) as (keyof typeof seen)[])
            expect(seen[key], key).toBeGreaterThanOrEqual(floor[key]);
    }, 30_000);
});
