// 200 battles of `heroes-homm` heroes and creatures, five rounds each, with the module and with the scale
import { afterAll, describe, expect, it, vi } from 'vitest';

import {
    ALLOWED,
    type Battle,
    type Diff,
    packFile,
    parity,
    type Scenario,
    SWORD,
    unexpected,
    writeReport,
} from './harness';
import { recording } from './recording';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolveAbilities } from '@/lib/utils/abilities/build/resolve';
import {
    artifactAbilities,
    raceAbilities,
    skillAbilities,
} from '@/lib/utils/abilities/read';
import { testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import { createBattleParticipantFromUnit } from '@/lib/utils/battle/participant';
import type { UnitFromPrisma } from '@/lib/utils/battle/types/participant';
import { fromJson } from '@/lib/utils/common/records/json';
import { mulberry32, pick, randInt, type Rng } from '@/lib/utils/common/rng';
import type { ResolvedAbility } from '@/types/abilities';
import type { BattleParticipant } from '@/types/battle';

vi.mock('@/lib/utils/rules/scales/ready/switch', () => ({ TAKEN_OVER: [] }));

const SEEDS = 200;

const ROUNDS = 5;

// p5 falls to a burning cell at its turn start and an artifact raises it at once: turn mechanics do not run any more
const RAISED_AT_TURN_START = 152;

interface Row {
    slug: string;
    name: string;
    abilities?: unknown[];
}

type UnitRow = Row & { raceId?: string; morale?: number };

const UNITS = packFile<UnitRow[]>('units');

const RACES = packFile<Row[]>('races');

const SKILLS = packFile<Row[]>('skills');

const ARTIFACTS = packFile<Row[]>('artifacts');

const MORALE_RE = /[Mm]orale/;

const MORALE_SKILLS = SKILLS.filter((s) =>
    MORALE_RE.test(JSON.stringify(s.abilities))
);

const MORALE_UNITS = UNITS.filter((u) =>
    MORALE_RE.test(JSON.stringify(u.abilities))
);

const MORALE_ARTIFACTS = ARTIFACTS.filter((a) =>
    MORALE_RE.test(JSON.stringify(a.abilities))
);

// both halves of the pack's content, so that the rare morale blocks show up often
const draw = <T>(rng: Rng, every: T[], morale: T[]): T =>
    pick(rng, rng() < 0.5 ? morale : every);

const raceRow = (race: Row) => ({
    id: race.name,
    name: race.name,
    abilities: race.abilities,
});

const RACES_BY_ID = Object.fromEntries(
    RACES.flatMap((r) => [
        [r.name, raceRow(r)],
        [r.slug, raceRow(r)],
    ])
) as never;

function unitRow(unit: UnitRow, morale: number): UnitFromPrisma {
    return fromJson<UnitFromPrisma>({
        knownSpells: [],
        immunities: [],
        saveProficiencies: [],
        statblock: {},
        spellcasting: {},
        avatar: null,
        levelScaling: null,
        cr: null,
        xp: null,
        sourceId: null,
        sourceHash: null,
        createdAt: new Date(0),
        ...unit,
        id: unit.slug,
        campaignId: 'c1',
        characteristics: { ext: { morale: { value: morale } } },
    });
}

async function creature(
    b: Battle,
    rng: Rng,
    id: string,
    side: ParticipantSide
): Promise<BattleParticipant> {
    const unit = draw(rng, UNITS, MORALE_UNITS);

    const built = await createBattleParticipantFromUnit(
        unitRow(unit, randInt(rng, 7) - 3),
        'b1',
        side,
        1,
        RACES_BY_ID,
        b.rules
    );

    // the built id carries the clock
    return { ...built, basicInfo: { ...built.basicInfo, id } };
}

function heroAbilities(rng: Rng): ResolvedAbility[] {
    const skills = new Set(
        Array.from({ length: 4 }, () => draw(rng, SKILLS, MORALE_SKILLS))
    );

    const artifact = draw(rng, ARTIFACTS, MORALE_ARTIFACTS);

    const race = pick(rng, RACES);

    return [
        ...[...skills].flatMap((s) =>
            resolveAbilities(
                { type: 'skill', id: s.slug, name: s.name },
                skillAbilities({ id: s.slug, abilities: s.abilities })
            )
        ),
        ...resolveAbilities(
            { type: 'artifact', id: artifact.slug, name: artifact.name },
            artifactAbilities({
                id: artifact.slug,
                abilities: artifact.abilities,
            })
        ),
        ...resolveAbilities(
            { type: 'race', id: race.slug, name: race.name },
            raceAbilities({ id: race.slug, abilities: race.abilities })
        ),
    ];
}

function hero(
    b: Battle,
    rng: Rng,
    id: string,
    side: ParticipantSide
): BattleParticipant {
    return b.hero({
        id,
        side,
        hp: 60,
        morale: randInt(rng, 7) - 3,
        initiative: 10 + randInt(rng, 7),
        abilities: heroAbilities(rng),
    });
}

/** Both sides of one seed make the same choices: the stream is built anew for each */
const skirmish =
    (seed: number): Scenario =>
    async (b) => {
        const rng = mulberry32(seed * 7919);

        const size = 2 + randInt(rng, 2);

        const onMap = seed % 2 === 1;

        const field: BattleParticipant[] = [];

        for (let i = 0; i < size * 2; i++) {
            const side =
                i < size ? ParticipantSide.ALLY : ParticipantSide.ENEMY;

            const id = `p${i}`;

            const p =
                rng() < 0.4
                    ? hero(b, rng, id, side)
                    : await creature(b, rng, id, side);

            field.push(
                onMap
                    ? {
                          ...p,
                          battleData: {
                              ...p.battleData,
                              position: {
                                  x: i < size ? 2 : 3,
                                  y: i % size,
                              },
                          },
                      }
                    : p
            );
        }

        await b.start(field, onMap ? testMap(6) : null);

        for (let step = 0; step < 100; step++) {
            const actor = await b.turn();

            if (!actor || b.ctx.scene.round > ROUNDS) return;

            const { round } = b.ctx.scene;

            await act(b, rng, actor);
            await b.end(actor, round);
        }
    };

async function act(b: Battle, rng: Rng, actor: BattleParticipant) {
    const id = actor.basicInfo.id;

    const living = b.ctx.participants.filter(
        (p) => p.combatStats.status === 'active'
    );

    const foes = living.filter(
        (p) => p.basicInfo.side !== actor.basicInfo.side
    );

    if (!foes.length) return;

    for (const slot of ['bonusAction', 'action'] as const) {
        const usable = actor.battleData.resolvedAbilities.filter(
            (a) => a.trigger.event === slot
        );

        if (!usable.length || rng() >= 0.4) continue;

        const target = pick(rng, rng() < 0.6 ? foes : living);

        await b.use(slot, id, pick(rng, usable).key, [target.basicInfo.id]);
    }

    if (!b.active) return;

    const attacks = b.find(id).battleData.attacks;

    await b.strike(
        id,
        pick(rng, foes).basicInfo.id,
        attacks.length ? pick(rng, attacks) : SWORD,
        1 + randInt(rng, 20),
        (sides) => 1 + randInt(rng, sides)
    );
}

describe('heroes-homm battles with the module and with the scale', () => {
    const all: Diff[] = [];

    const record = recording('random.recorded');

    afterAll(() => {
        record.write();
        writeReport(all);
    });

    it(`${SEEDS} battles of ${ROUNDS} rounds are the same`, async () => {
        let rolls = 0;

        let skips = 0;

        let extras = 0;

        for (let seed = 1; seed <= SEEDS; seed++) {
            const out = await parity(record, seed, skirmish(seed));

            all.push(...out.diffs);

            for (const e of out.module.events) {
                if (e.type !== 'roll') continue;

                rolls++;

                if (e.outcome === 'skip') skips++;

                if (e.outcome === 'extra') extras++;
            }
        }

        const allowed = all.filter((d) => d.cause === ALLOWED).length;

        const known = all.filter((d) => d.seed === RAISED_AT_TURN_START);

        const others = unexpected(all).filter((d) => !known.includes(d));

        expect(known[0]).toMatchObject({ participant: 'p5', module: 'roll' });

        expect(
            others.slice(0, 10),
            `${others.length} differences, ${allowed} allowed`
        ).toEqual([]);
        // the battles did reach all three kinds of a check
        expect(rolls).toBeGreaterThan(SEEDS);
        expect(skips).toBeGreaterThan(0);
        expect(extras).toBeGreaterThan(0);
    }, 600_000);
});
