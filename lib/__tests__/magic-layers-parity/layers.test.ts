// The new rules: random sections never break a battle, switching payments loses no slot, creatures ignore mana
import { describe, expect, it, vi } from 'vitest';

import { playBattle, recordOf, type Step } from './battle';
import { randomLayers, SCALE, SCALE_ID } from './layers';
import {
    buildHero,
    type HeroSheet,
    type Pack,
    packRules,
    spellsOf,
} from './world';

import '@/lib/test/install-systems';
import '@/lib/server/systems/registry';
import { ParticipantSide } from '@/lib/constants/battle';
import { drainedAtStart } from '@/lib/utils/battle/spell/pay/build';
import { isMagicPool } from '@/lib/utils/battle/spell/pay/keys';
import { spendShare } from '@/lib/utils/battle/spell/pay/share';
import { diffParticipants } from '@/lib/utils/battle/store/diff-participants';
import { restoreParticipantsAt } from '@/lib/utils/battle/store/history';
import { buildSnapshotState } from '@/lib/utils/battle/store/snapshot-state';
import { splitParticipant } from '@/lib/utils/battle/store/split-participant';
import { mulberry32 } from '@/lib/utils/common/rng';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import type { BattleParticipant } from '@/types/battle';

vi.mock('@/lib/db', async () => ({ prisma: (await import('./db')).prisma }));

const SEEDS = Array.from({ length: 100 }, (_, i) => i + 1);

const BASES: Record<string, { pack: Pack; rules(patch: object): Ruleset }> = {
    d20: {
        pack: 'srd-5.2',
        rules: (patch) =>
            parseRules({
                system: { key: 'd20' },
                outOfCombat: { persistResources: true },
                ...patch,
            }),
    },
    dnd5e: {
        pack: 'srd-5.2',
        rules: (patch) => packRules('srd-5.2', patch as never),
    },
    homm: {
        pack: 'heroes-homm',
        rules: (patch) => packRules('heroes-homm', patch as never),
    },
};

const withCopies = (sheets: HeroSheet[], pack: Pack) => {
    const levels = new Map(spellsOf(pack).map((s) => [s.id, s.level]));

    for (const sheet of sheets)
        sheet.row.resources = {
            copies: Object.fromEntries(
                (sheet.row.knownSpells as string[])
                    .filter((id) => (levels.get(id) ?? 0) > 0)
                    .map((id) => [`${levels.get(id)}:${id}`, 2])
            ),
        };
};

const magicState = (p: BattleParticipant) => ({
    hp: p.combatStats.currentHp,
    slots: p.spellcasting.spellSlots,
    used: p.battleData.abilityUsage,
    scales: p.battleData.scales,
});

/** What the DM's undo of this step gives back */
function undone(step: Step, scene: never): BattleParticipant[] {
    const rows = (list: BattleParticipant[]) =>
        list.map((p, orderIndex) =>
            splitParticipant(p, { orderIndex, isPending: false })
        );

    const before = rows(step.before);

    const snapshot = buildSnapshotState(
        scene,
        before,
        diffParticipants(before, rows(step.after))
    );

    return restoreParticipantsAt([{ seq: 1, state: snapshot }], {
        scene,
        participants: step.after,
        pending: [],
    } as never).participants;
}

function problemsOf(step: Step, rules: Ruleset, scene: never): string[] {
    const found: string[] = [];

    for (const p of step.after) {
        const id = p.basicInfo.id;

        for (const [key, pool] of Object.entries(p.battleData.pools ?? {})) {
            const used = p.battleData.abilityUsage?.[key]?.battle ?? 0;

            if (isMagicPool(key) && (used < 0 || used > pool.max))
                found.push(`${id} ${key} used ${used} of ${pool.max}`);
        }

        const scale = p.battleData.scales?.[SCALE_ID];

        if (scale && (scale.value < 0 || scale.value > 40))
            found.push(`${id} scale ${scale.value}`);

        const layer = p.spellcasting.layer;

        if (!layer || p.combatStats.currentHp <= 0) continue;

        for (let level = 1; level <= 9; level++) {
            const paid = spendShare(rules, p, { id: 'any', level }, {
                level,
                slotKey: `hp:${level}`,
            });

            if (paid.combatStats.currentHp < 1)
                found.push(`${id} hp:${level} leaves 0`);
        }
    }

    if (step.cast) {
        const back = new Map(
            undone(step, scene).map((p) => [p.basicInfo.id, p])
        );

        for (const p of step.before) {
            const got = back.get(p.basicInfo.id);

            expect(got && magicState(got), `undo of ${step.label}`).toEqual(
                magicState(p)
            );
        }
    }

    return found;
}

describe.each(Object.keys(BASES))('random magic layers on %s', (name) => {
    const { pack, rules: rulesWith } = BASES[name];

    it('plays, rests and undoes within the reserves', async () => {
        const failures: string[] = [];

        const paid = new Map<string, number>();

        for (const seed of SEEDS) {
            const magicLayers = randomLayers(mulberry32(seed * 7919));

            const rules = rulesWith({
                magicLayers,
                scales: { list: [SCALE] },
            });

            const at = `seed ${seed} ${JSON.stringify(magicLayers)}`;

            try {
                const played = await playBattle({
                    seed,
                    rules,
                    pack,
                    prepare: drainedAtStart,
                    heroes: (sheets) => withCopies(sheets, pack),
                    onStep: (step, ctx) => {
                        const found = problemsOf(
                            step,
                            rules,
                            ctx.scene as never
                        );

                        if (found.length)
                            failures.push(`${at} ${step.label}: ${found[0]}`);
                    },
                });

                paid.set(
                    rules.magicLayers.payment,
                    (paid.get(rules.magicLayers.payment) ?? 0) +
                        played.tally.casts
                );

                for (const { states, sheetsRead } of played.after) {
                    for (const state of states)
                        for (const c of Object.values(state.charges ?? {}))
                            expect(c.used, at).toBeGreaterThanOrEqual(0);

                    for (const { rebuilt } of sheetsRead)
                        for (const [key, pool] of Object.entries(
                            rebuilt.battleData.pools ?? {}
                        )) {
                            const used =
                                rebuilt.battleData.abilityUsage?.[key]
                                    ?.battle ?? 0;

                            if (used < 0 || used > pool.max)
                                failures.push(`${at} rested ${key} ${used}`);
                        }
                }
            } catch (error) {
                failures.push(`${at}: ${(error as Error).stack?.slice(0, 600)}`);
            }
        }

        console.info(name, Object.fromEntries(paid));
        expect(failures.slice(0, 8)).toEqual([]);
        expect(paid.size).toBe(7);
    }, 60_000);
});

describe('slots, then mana, then slots on the same heroes', () => {
    it('keeps the spent slots of the sheet', async () => {
        const slotted = packRules('srd-5.2');

        const mana = packRules('srd-5.2', {
            magicLayers: { payment: 'mana' },
        });

        let spentSomething = 0;

        let paidMana = 0;

        for (const seed of SEEDS.slice(0, 40)) {
            const first = await playBattle({
                seed,
                rules: slotted,
                pack: 'srd-5.2',
            });

            const stored = new Map(
                first.sheets.map((s, i) => [
                    s.id,
                    first.after[i].outcome.resources,
                ])
            );

            const second = await playBattle({
                seed,
                rules: mana,
                pack: 'srd-5.2',
                heroes: (sheets) => {
                    // healed between the battles, a dead hero casts nothing
                    for (const s of sheets)
                        s.row.resources = {
                            ...stored.get(s.id),
                            hp: undefined,
                            tempHp: undefined,
                            dead: undefined,
                        };
                },
            });

            for (const [i, sheet] of second.sheets.entries()) {
                const before = stored.get(sheet.id)?.slotsSpent;

                const after = second.after[i];

                expect(
                    after.outcome.resources.slotsSpent,
                    `seed ${seed} ${sheet.id}`
                ).toEqual(before);

                if (before) spentSomething++;

                if (after.outcome.resources.charges?.['pool:magic:mana'])
                    paidMana++;

                const back = await buildHero(
                    sheet,
                    slotted,
                    after.outcome.resources
                );

                for (const [key, slot] of Object.entries(
                    back.spellcasting.spellSlots
                ))
                    expect(slot.max - slot.current, `seed ${seed} ${key}`).toBe(
                        Math.min(slot.max, before?.[key as '1'] ?? 0)
                    );
            }
        }

        expect(spentSomething).toBeGreaterThan(10);
        expect(paidMana).toBeGreaterThan(10);
    }, 60_000);
});

describe('creatures on mana and on slots', () => {
    const creatures: [string, ParticipantSide][] = [
        ['imp', ParticipantSide.ALLY],
        ['ogre', ParticipantSide.ENEMY],
        ['rat', ParticipantSide.ALLY],
        ['hag', ParticipantSide.ENEMY],
    ];

    it.each(['srd-5.2', 'heroes-homm'] as const)(
        'act the same on %s',
        async (pack) => {
            const mana = packRules(pack, {
                magicLayers: {
                    payment: 'mana',
                    shortfall: 'health',
                    roll: {
                        bonus: 0,
                        atLeast: 18,
                        perLevel: 1,
                        fromLevel: 1,
                        rolls: 'auto',
                    },
                },
            });

            let casts = 0;

            for (const seed of SEEDS) {
                const play = async (rules: Ruleset) =>
                    recordOf(
                        await playBattle({
                            seed,
                            rules,
                            pack,
                            creatures,
                            heroes: (sheets) => sheets.splice(0),
                        }),
                        true
                    );

                const onSlots = await play(packRules(pack));

                expect(await play(mana), `seed ${seed}`).toEqual(onSlots);

                casts += onSlots.casts;
            }

            expect(casts).toBeGreaterThan(200);
        },
        60_000
    );
});
