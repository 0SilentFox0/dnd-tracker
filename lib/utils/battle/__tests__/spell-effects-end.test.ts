import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeAll, describe, expect, it } from 'vitest';

import '@/lib/test/install-systems';
import {
    BattleStatus,
    CombatStatus,
    ParticipantSide,
} from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
    seq,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { collectModifiers } from '@/lib/utils/abilities/engine/core/collect-modifiers';
import { runAbilities } from '@/lib/utils/abilities/engine/core/run/run-abilities';
import { applyRawDamage } from '@/lib/utils/abilities/engine/effects/hp';
import {
    helpEffect,
    upsertLabeled,
} from '@/lib/utils/battle/actions/effects';
import { movementBudget } from '@/lib/utils/battle/grid/movement/movement-budget';
import { castSpell } from '@/lib/utils/battle/spell';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import { toCastableSpell } from '@/lib/utils/battle/spell/to-castable';
import { zoneTurnEnd } from '@/lib/utils/battle/spell/zones/schedule';
import { advanceTurn } from '@/lib/utils/battle/turn/advance-turn';
import { parseRules } from '@/lib/utils/rules/schema';
import { dropConcentration } from '@/systems/d20/rules/concentration/sustain';
import type { BattleParticipant } from '@/types/battle';

const read = (f: string) =>
    JSON.parse(
        readFileSync(
            join(process.cwd(), `data/templates/srd-5.2/${f}.json`),
            'utf8'
        )
    );

const spells: { slug: string }[] = read('spells');

let rules: ReturnType<typeof parseRules>;

beforeAll(() => {
    rules = parseRules({ ...read('rules'), system: { key: 'dnd5e' } });
});

const get = (slug: string) => {
    const row = spells.find(
        (s) => s.slug === `srd-2024_${slug}`
    ) as unknown as Parameters<typeof toCastableSpell>[0];

    return toCastableSpell({ ...row, id: `srd-2024_${slug}` });
};

const slots = () =>
    Object.fromEntries(
        [1, 2, 3, 4, 5].map((i) => [i, { max: 9, current: 9 }])
    );

function mk(id: string, side: ParticipantSide = ParticipantSide.ALLY): BattleParticipant {
    const p = makeParticipant({ id, side, hp: 100, maxHp: 100, level: 5 });

    return { ...p, spellcasting: { ...p.spellcasting, spellSlots: slots() } };
}

const enemy = (id: string) => mk(id, ParticipantSide.ENEMY);

function table(...ps: BattleParticipant[]) {
    let list = ps;

    let scene = {
        id: 'b',
        campaignId: 'x',
        status: BattleStatus.ACTIVE as string,
        round: 1,
        turnIndex: 0,
        version: 1,
        pendingChoice: null,
        sceneState: undefined,
    };

    const of = (id: string) => list.find((p) => p.basicInfo.id === id)!;

    return {
        of,
        all: () => list,
        set: (p: BattleParticipant[]) => (list = p),
        cast(
            slug: string,
            targets: string[],
            save = 1,
            casterId = 'c',
            attackRoll = 18,
            dice = 8
        ) {
            const spell = get(slug);

            list = list.map((p) =>
                p.basicInfo.id === casterId
                    ? {
                          ...p,
                          actionFlags: {
                              ...p.actionFlags,
                              hasUsedAction: false,
                              hasUsedBonusAction: false,
                          },
                      }
                    : p
            );

            const result = castSpell({
                rules,
                caster: of(casterId),
                spell,
                targetIds: targets,
                allParticipants: list,
                currentRound: scene.round,
                battleId: 'b',
                // a projectile spell splits its dice between the shots only when they divide
                diceRolls: Array<number>(dice).fill(3),
                dice: { count: 3, sides: 8 },
                attackRolls: [{ participantId: targets[0], roll: attackRoll }],
                saveRolls: targets.map((participantId) => ({
                    participantId,
                    roll: save,
                })),
                grant: { spellId: spell.id, dc: 15, via: 'slotOrGrant' },
                rng: seq(0.5),
            } as unknown as Parameters<typeof castSpell>[0]);

            list = result.allParticipantsUpdated;

            return result;
        },
        next(rng: () => number = seq(0.05), map: unknown = null) {
            const out = advanceTurn({
                participants: list,
                pending: [],
                scene: scene as unknown as Parameters<
                    typeof advanceTurn
                >[0]['scene'],
                rules,
                rng,
                map: map as null,
            });

            list = out.participants;
            scene = { ...scene, ...(out.scene as object) };

            return out;
        },
        turn: () => list[scene.turnIndex].basicInfo.id,
    };
}

const kinds = (p: BattleParticipant) =>
    p.battleData.activeEffects.flatMap((e) => e.effects.map((m) => m.type));

const keys = (p: BattleParticipant) =>
    p.battleData.activeEffects.map((e) => e.abilityKey);

const flags = (p: BattleParticipant) =>
    p.battleData.activeEffects.flatMap(
        (e) => e.abilityEffects?.map((x) => ('flag' in x ? x.flag : '')) ?? []
    );

const markDice = (ps: BattleParticipant[], targetId: string) =>
    collectModifiers(ps, 'c', {
        damage: {
            targetId,
            attackType: 'ranged',
            damageType: 'piercing',
            physical: true,
        },
    } as unknown as Parameters<typeof collectModifiers>[2]);

describe('what a concentration spell put goes with it', () => {
    it('one mark per caster and spell, none after concentration ends', () => {
        const t = table(mk('c'), enemy('e1'), enemy('e2'));

        t.cast('hunters-mark', ['e1']);
        t.cast('hunters-mark', ['e2']);

        expect(keys(t.of('e1'))).not.toContain('mark:hunters-mark');

        t.cast('hunters-mark', ['e1']);

        expect(
            keys(t.of('e1')).filter((k) => k === 'mark:hunters-mark')
        ).toHaveLength(1);
        expect(JSON.stringify(markDice(t.all(), 'e1'))).toContain('1d6');

        const dropped = dropConcentration(t.all(), 'c', 'x').participants;

        expect(dropped.flatMap(keys).filter(Boolean)).toEqual([]);
    });

    it('the immunity of Calm Emotions ends with the spell', () => {
        const t = table(mk('c'), mk('a'));

        t.cast('calm-emotions', ['a']);

        const dropped = dropConcentration(t.all(), 'c', 'x').participants;

        expect(dropped.flatMap(keys)).toEqual([]);
    });
});

describe('effects of one cast end together', () => {
    it('Hypnotic Pattern: damage wakes, movement included', () => {
        const t = table(mk('c'), enemy('e'));

        const full = movementBudget(t.of('e'), rules);

        t.cast('hypnotic-pattern', ['e']);
        expect(movementBudget(t.of('e'), rules)).toBe(0);

        const woken = applyRawDamage(t.of('e'), 5);

        expect(movementBudget(woken, rules)).toBe(full);
        expect(kinds(woken)).toEqual([]);
    });

    it.each([
        ['hideous-laughter', ['incapacitated', 'prone']],
        ['chuul_paralyzing-tentacles', ['paralyzed', 'poisoned']],
    ])('%s is saved against once', (slug, both) => {
        for (const rolls of [
            [0.05, 0.99],
            [0.99, 0.05],
        ]) {
            const t = table(mk('c'), enemy('e'));

            t.cast(slug, ['e']);

            const rng = seq(...rolls);

            t.next(rng);
            t.next(rng);

            const left = kinds(t.of('e'))
                .filter((k) => both.includes(k))
                .sort();

            expect(left).toEqual(left.length ? both : []);
        }
    });

    it.each(['behir', 'couatl', 'marilith', 'salamander'])(
        '%s: restrained as long as grappled',
        (beast) => {
            const t = table(mk('c'), enemy('e'));

            t.cast(`${beast}_constrict`, ['e']);
            for (let i = 0; i < 6; i++) t.next();

            expect(kinds(t.of('e'))).toEqual(
                expect.arrayContaining(['grappled', 'restrained'])
            );
        }
    );

    it('Sequester: damage ends all of it', () => {
        const t = table(mk('c'), mk('a'));

        t.cast('sequester', ['a']);

        expect(kinds(applyRawDamage(t.of('a'), 5))).toEqual([]);
        expect(flags(applyRawDamage(t.of('a'), 5))).toEqual([]);
    });
});

describe('durations that name the caster turn', () => {
    it('Guiding Bolt: the next attack only, up to the end of the caster next turn', () => {
        const t = table(mk('c'), mk('a1'), enemy('e'), mk('a2'));

        const lit = () => flags(t.of('e')).includes('advantageForAttackers');

        t.cast('guiding-bolt', ['e']);

        // a1, e, a2, then the caster again
        for (let i = 0; i < 4; i++) {
            t.next();
            expect([t.turn(), lit()]).toEqual([t.turn(), true]);
        }

        t.next();
        expect(lit()).toBe(false);
    });

    it.each([
        ['chill-touch', 'end'],
        ['color-spray', 'end'],
        ['ray-of-frost', 'start'],
    ])('%s lasts to the %s of the caster next turn', (slug, at) => {
        const t = table(mk('c'), enemy('e'), mk('a'));

        const on = () => t.of('e').battleData.activeEffects.length > 0;

        t.cast(slug, ['e']);
        t.next();
        t.next();
        expect([t.turn(), on()]).toEqual(['a', true]);
        t.next();
        expect([t.turn(), on()]).toEqual(['c', at === 'end']);
        t.next();
        expect(on()).toBe(false);
    });

    const withStatus = (
        t: ReturnType<typeof table>,
        status: (typeof CombatStatus)[keyof typeof CombatStatus],
        id = 'c'
    ) =>
        t.set(
            t.all().map((p) =>
                p.basicInfo.id === id
                    ? {
                          ...p,
                          combatStats: {
                              ...p.combatStats,
                              status,
                              currentHp: 0,
                          },
                      }
                    : p
            )
        );

    it.each(['guiding-bolt', 'ray-of-frost'])(
        '%s of a caster at 0 hit points lasts until their turn is passed',
        (slug) => {
            const t = table(mk('c'), mk('a1'), enemy('e'), mk('a2'));

            const on = () => t.of('e').battleData.activeEffects.length > 0;

            t.cast(slug, ['e']);
            withStatus(t, CombatStatus.UNCONSCIOUS);

            for (let i = 0; i < 3; i++) {
                t.next();
                expect([t.turn(), on()]).toEqual([t.turn(), true]);
            }

            t.next();
            expect([t.turn(), on()]).toEqual(['a1', false]);
        }
    );

    it('a caster downed during their next turn holds the light to its end only', () => {
        const t = table(mk('c'), mk('a1'), enemy('e'), mk('a2'));

        t.cast('guiding-bolt', ['e']);
        for (let i = 0; i < 4; i++) t.next();
        withStatus(t, CombatStatus.UNCONSCIOUS);
        t.next();

        expect(flags(t.of('e'))).not.toContain('advantageForAttackers');
    });

    it.each(['dead', 'removed'])(
        'a %s caster holds nothing past the next turn end',
        (how) => {
            const t = table(mk('a'), enemy('e'), mk('c'));

            t.cast('guiding-bolt', ['e']);

            if (how === 'dead') withStatus(t, CombatStatus.DEAD);
            else t.set(t.all().filter((p) => p.basicInfo.id !== 'c'));

            t.next();

            expect(flags(t.of('e'))).not.toContain('advantageForAttackers');
        }
    );
});

describe('auras that catch who ends a turn inside', () => {
    const place = (p: BattleParticipant, x: number) => ({
        ...p,
        battleData: { ...p.battleData, position: { x, y: 0 } },
    });

    it.each(['spirit-guardians', 'conjure-woodland-beings'])(
        '%s: who starts inside and leaves takes nothing, who ends inside rolls once',
        (slug) => {
            const t = table(place(mk('c'), 0), place(enemy('e'), 1));

            const map = {
                gridType: 'square',
                cols: 40,
                rows: 40,
                blocked: [],
                terrain: {},
            } as unknown as Parameters<typeof zoneTurnEnd>[0]['map'];

            const hp = () => t.of('e').combatStats.currentHp;

            const end = () =>
                t.set(
                    zoneTurnEnd({
                        map,
                        participants: t.all(),
                        actorId: 'e',
                        round: 2,
                        rng: seq(0.05),
                        rules,
                    }).participants
                );

            t.cast(slug, ['c']);
            t.next(seq(0.05), map);
            expect([t.turn(), hp()]).toEqual(['e', 100]);

            if (slug === 'spirit-guardians')
                expect(movementBudget(t.of('e'), rules)).toBe(3);

            const inside = t.all();

            t.set(inside.map((p) => (p.basicInfo.id === 'e' ? place(p, 30) : p)));
            end();
            expect(hp()).toBe(100);

            t.set(inside);
            end();

            const hurt = hp();

            expect(hurt).toBeLessThan(100);
            end();
            expect(hp()).toBe(hurt);
        }
    );

    it('Flaming Sphere burns at the end of a turn, not at its start', () => {
        const row = spells.find(
            (s) => s.slug === 'srd-2024_flaming-sphere'
        ) as unknown as {
            spellEffects: { aura?: Record<string, unknown> }[];
        };

        expect(Object.keys(row.spellEffects[0].aura!)).toEqual(
            expect.arrayContaining(['onEnter', 'onTurnEnd'])
        );
        expect(row.spellEffects[0].aura).not.toHaveProperty('onTurnStart');
    });
});

describe('Mage Armor', () => {
    it('is refused on who wears armour', () => {
        const target = mk('a');

        const armoured = {
            ...target,
            battleData: {
                ...target.battleData,
                equippedArtifacts: [
                    {
                        artifactId: 'x',
                        name: 'Plate',
                        slot: 'armor',
                        bonuses: {},
                        modifiers: [
                            { type: 'armorCategory', value: 'heavy' },
                            { type: 'armorBase', value: '18' },
                        ],
                    },
                ],
            },
        } as unknown as BattleParticipant;

        const filter = (get('mage-armor').definition.targeting as {
            filter?: Parameters<typeof matchesTargetFilter>[1];
        }).filter;

        expect(matchesTargetFilter(armoured, filter, { spellLevel: 1 }, rules))
            .toBe(false);
        expect(matchesTargetFilter(target, filter, { spellLevel: 1 }, rules))
            .toBe(true);
    });
});

describe('a spell attack spends what lasts one attack', () => {
    const lit = (p: BattleParticipant) =>
        flags(p).includes('advantageForAttackers');

    it.each([
        ['hit', 18],
        ['miss', 1],
    ])('Fire Bolt spends the light of Guiding Bolt, %s', (_, roll) => {
        const t = table(mk('c'), mk('a'), enemy('e'));

        t.cast('guiding-bolt', ['e']);
        expect(lit(t.of('e'))).toBe(true);
        t.cast('fire-bolt', ['e'], 1, 'a', roll);

        expect(lit(t.of('e'))).toBe(false);
    });

    const modes = (r: { battleAction: unknown }) =>
        (
            r.battleAction as {
                actionDetails: { spellAttacks?: unknown[] };
            }
        ).actionDetails.spellAttacks?.length;

    const count = (r: { battleAction: unknown }, mode: string) =>
        JSON.stringify(r.battleAction).split(`"mode":"${mode}"`).length - 1;

    it.each([
        ['scorching-ray', ['e', 'e', 'e'], 6],
        ['eldritch-blast', ['e', 'e'], 2],
    ])(
        '%s has the advantage on its first ray only',
        (slug, targets, dice) => {
            const t = table(mk('c'), mk('a'), enemy('e'));

            const plain = t.cast(slug, targets, 1, 'a', 18, dice);

            t.cast('guiding-bolt', ['e']);

            const out = t.cast(slug, targets, 1, 'a', 18, dice);

            expect([modes(out), count(plain, 'advantage')]).toEqual([
                targets.length,
                0,
            ]);
            expect(count(out, 'advantage')).toBe(1);
            expect(lit(t.of('e'))).toBe(false);
        }
    );

    it.each([
        ['scorching-ray', 6, 3],
        ['eldritch-blast', 2, 2],
    ])(
        'what hinders or helps the attacker counts on the first ray of %s only',
        (slug, dice, shots) => {
            const targets = Array<string>(shots).fill('c');

            const hindered = table(mk('c'), enemy('e'));

            hindered.cast('vicious-mockery', ['e']);

            const mocked = hindered.cast(slug, targets, 1, 'e', 18, dice);

            const helped = table(mk('c'), enemy('e'));

            helped.set(
                helped
                    .all()
                    .map((p) =>
                        p.basicInfo.id === 'e'
                            ? upsertLabeled(p, helpEffect('x'), 1)
                            : p
                    )
            );

            const aided = helped.cast(slug, targets, 1, 'e', 18, dice);

            expect([modes(mocked), count(mocked, 'disadvantage')]).toEqual([
                shots,
                1,
            ]);
            expect([modes(aided), count(aided, 'advantage')]).toEqual([
                shots,
                1,
            ]);
        }
    );

    it('Vicious Mockery hinders one spell attack', () => {
        const t = table(mk('c'), enemy('e'));

        const mocked = () => t.of('e').battleData.activeEffects.length;

        t.cast('vicious-mockery', ['e']);
        expect(mocked()).toBe(1);
        t.cast('fire-bolt', ['c'], 1, 'e');

        expect(mocked()).toBe(0);
    });
});

describe('a grapple says how to escape it', () => {
    it.each([
        ['constrictor-snake_constrict', 12],
        ['giant-constrictor-snake_constrict', 14],
    ])('%s: DC %i on the condition', (slug, dc) => {
        const t = table(mk('c'), enemy('e'));

        t.cast(slug, ['e']);

        expect(
            t
                .of('e')
                .battleData.activeEffects.map((e) => e.escapeDc)
                .filter(Boolean)
        ).toEqual([dc]);
    });

    it('a number written on the row needs no save DC of the one who grapples', () => {
        const snake = mk('c', ParticipantSide.ENEMY);

        const ability = resolved({
            trigger: { event: 'action' },
            effects: [
                {
                    kind: 'applyCondition',
                    condition: 'grappled',
                    duration: { rounds: 99 },
                    escapeDc: 14,
                    target: 'eventTarget',
                },
            ],
        });

        const out = runAbilities(
            [
                {
                    ...snake,
                    battleData: {
                        ...snake.battleData,
                        resolvedAbilities: [ability],
                    },
                },
                mk('a'),
            ],
            {
                type: 'action',
                actorId: 'c',
                abilityKey: ability.key,
                targetIds: ['a'],
            },
            { round: 1, rng: seq(0.5), rules }
        );

        expect(
            out.participants[1].battleData.activeEffects.map((e) => e.escapeDc)
        ).toEqual([14]);
    });
});
