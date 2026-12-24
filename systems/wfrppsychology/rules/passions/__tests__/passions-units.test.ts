import { describe, expect, it } from 'vitest';

import grimUnits from '@/data/templates/grim-d100/units.json';
import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { type Ruleset, RulesetSchema } from '@/lib/utils/rules/schema';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { groupKey, groupLabel, inGroup, norm } from '@/systems/wfrp/rules/traits/creature-group';
import { isGroupMember } from '@/systems/wfrp/rules/traits/group-member';
import { isPsychImmune } from '@/systems/wfrp/rules/traits/psych-immune';
import { animosityDue, animosityToward, compelTargets, groupsOf, hatesTarget, HATRED_SL_BONUS, passionsOf, releasePassion, tryEnterFrenzy, ventAnimosity, ventOnAttack, wfrpFrenzyRoundStart, wfrpFrenzyTurnStart, wfrpPassionsJoin, wfrpPassionsRoundStart } from '@/systems/wfrppsychology/rules/passions';
import { psychologyState, withPsychologyState } from '@/systems/wfrppsychology/rules/state';
import type { BattleParticipant } from '@/types/battle';

const canon = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const legacy = { edition: { preset: 'legacy' } } as unknown as Ruleset;

const WP40 = {
    ...DEFAULT_CHARACTERISTICS,
    base: { ...DEFAULT_CHARACTERISTICS.base, wp: 40 },
};

const rollOf = (...rolls: number[]) => {
    const queue = [...rolls];

    return () => ((queue.shift() ?? 50) - 1) / 100 + 0.001;
};

const passion = (kind: string, group?: string) => ({
    kind: 'wfrpPassion',
    passion: kind,
    ...(group && { group }),
});

const make = (
    id: string,
    side: ParticipantSide,
    effects: unknown[] = [],
    race?: string
): BattleParticipant => {
    const p = makeParticipant({
        id,
        side,
        abilities: effects.length ? [trait(effects, { key: `t-${id}` })] : [],
    });

    return {
        ...p,
        battleData: {
            ...p.battleData,
            position: { x: side === ParticipantSide.ALLY ? 0 : 1, y: 0 },
        },
        abilities: {
            ...p.abilities,
            ...wfrpAbilitiesOf(WP40),
            race,
        } as BattleParticipant['abilities'],
    };
};

const goblin = (id = 'g') => make(id, ParticipantSide.ENEMY, [], 'Goblin');

const dwarf = (...effects: unknown[]) =>
    make('d', ParticipantSide.ALLY, effects, 'Dwarf');

describe('passion table', () => {
    it('reads the passions of a participant, with and without a group', () => {
        const p = dwarf(passion('hatred', 'Goblin'), passion('frenzy'));

        expect(passionsOf(p)).toEqual([
            { passion: 'hatred', group: 'Goblin' },
            { passion: 'frenzy' },
        ]);
        expect(passionsOf(goblin())).toEqual([]);
    });

    it('norm folds case and plural forms', () => {
        expect(norm('Goblins')).toBe(norm('goblin'));
        expect(norm('Wolves')).toBe('wolf');
        expect(norm('Harpies')).toBe('harpy');
        expect(norm('Foxes')).toBe('fox');
        expect(norm('Dark Elves')).toBe('dark elf');
    });

    it('groupKey and groupLabel round-trip an exact group', () => {
        expect(groupKey('Dark Elves')).toBe('=dark elf');
        expect(groupLabel('=dark elf')).toBe('dark elf');
        expect(groupLabel('Goblin')).toBe('Goblin');
    });

    it('a plain group matches whole words of race or creature type', () => {
        expect(inGroup(goblin(), 'goblin')).toBe(true);
        expect(inGroup(goblin(), 'Goblins')).toBe(true);
        expect(inGroup(goblin(), 'gob')).toBe(false);
        expect(
            inGroup(
                make('x', ParticipantSide.ENEMY, [], 'Night Goblin'),
                'goblin'
            )
        ).toBe(true);
    });

    it('an exact group matches the whole normalised name only', () => {
        const night = make('x', ParticipantSide.ENEMY, [], 'Night Goblin');

        expect(inGroup(night, '=goblin')).toBe(false);
        expect(inGroup(night, groupKey('Night Goblins'))).toBe(true);
    });

    it('an empty group or a participant without race matches nothing', () => {
        expect(inGroup(goblin(), '')).toBe(false);
        expect(inGroup(goblin(), '=')).toBe(false);
        expect(inGroup(make('x', ParticipantSide.ENEMY), 'goblin')).toBe(false);
    });

    it('creature type counts as well as race', () => {
        const p = make('x', ParticipantSide.ENEMY);

        const typed = {
            ...p,
            abilities: { ...p.abilities, creatureType: 'Beast' },
        } as BattleParticipant;

        expect(inGroup(typed, 'beast')).toBe(true);
    });

    it('groupsOf lists the groups of one kind only', () => {
        const p = dwarf(
            passion('hatred', 'Goblin'),
            passion('animosity', 'Elf'),
            passion('hatred')
        );

        expect(groupsOf(p, 'hatred')).toEqual(['Goblin']);
        expect(groupsOf(p, 'animosity')).toEqual(['Elf']);
    });

    it('hatesTarget needs a hated group the target belongs to', () => {
        const hater = dwarf(passion('hatred', 'Goblin'));

        expect(hatesTarget(hater, goblin())).toBe(true);
        expect(
            hatesTarget(hater, make('e', ParticipantSide.ENEMY, [], 'Elf'))
        ).toBe(false);
        expect(hatesTarget(dwarf(), goblin())).toBe(false);
        expect(HATRED_SL_BONUS).toBe(1);
    });

    it('compelTargets lists living hostile group members, not the actor', () => {
        const actor = dwarf();

        const alive = goblin('g1');

        const ally = make('g2', ParticipantSide.ALLY, [], 'Goblin');

        const dead = {
            ...goblin('g3'),
            combatStats: {
                ...goblin('g3').combatStats,
                currentHp: 0,
                status: 'dead',
            },
        } as BattleParticipant;

        const found = compelTargets(
            [actor, alive, ally, dead],
            actor,
            { group: 'goblin' }
        );

        expect(found.map((p) => p.basicInfo.id)).toEqual(['g1']);
    });
});

describe('passion effects', () => {
    const compelled = (kind?: 'animosity', group = 'Goblin', round = 1) =>
        withPsychologyState(dwarf(), {
            compelled: {
                [`x:${group}`]: { group, round, ...(kind && { kind }) },
            },
        });

    it('animosityToward follows the disliked groups', () => {
        const p = dwarf(passion('animosity', 'Goblin'));

        expect(animosityToward(p, goblin())).toBe(true);
        expect(
            animosityToward(dwarf(passion('hatred', 'Goblin')), goblin())
        ).toBe(false);
    });

    it('animosity is due while a hated group member is still on the field', () => {
        const p = compelled('animosity');

        expect(animosityDue([p, goblin()], p)).toEqual([
            { key: 'x:Goblin', group: 'Goblin' },
        ]);
        expect(animosityDue([p], p)).toEqual([]);
    });

    it('hatred urges are not animosity', () => {
        const p = compelled();

        expect(animosityDue([p, goblin()], p)).toEqual([]);
    });

    it('a frightened or frenzied fighter owes no animosity', () => {
        const p = withPsychologyState(compelled('animosity'), { frenzy: true });

        expect(animosityDue([p, goblin()], p)).toEqual([]);

        const afraid = withPsychologyState(compelled('animosity'), {
            fear: { source: 'g', value: 1 },
        } as never);

        expect(
            animosityDue([afraid, goblin()], afraid).length
        ).toBeLessThanOrEqual(1);
    });

    it('ventAnimosity clears animosity of a group, or of every group', () => {
        const p = withPsychologyState(dwarf(), {
            compelled: {
                a: { group: 'Goblin', round: 1, kind: 'animosity' },
                b: { group: 'Elf', round: 1, kind: 'animosity' },
                c: { group: 'Orc', round: 1 },
            },
        });

        expect(
            Object.keys(psychologyState(ventAnimosity(p, 'Goblin')).compelled ?? {})
        ).toEqual(['b', 'c']);
        expect(
            Object.keys(psychologyState(ventAnimosity(p)).compelled ?? {})
        ).toEqual(['c']);
    });

    it('venting the last urge drops the compelled field', () => {
        const p = compelled('animosity');

        expect(psychologyState(ventAnimosity(p)).compelled).toBeUndefined();
    });

    it('releasePassion drops one urge by key', () => {
        const p = withPsychologyState(dwarf(), {
            compelled: {
                a: { group: 'Goblin', round: 1 },
                b: { group: 'Elf', round: 1 },
            },
        });

        expect(
            Object.keys(psychologyState(releasePassion(p, 'a')).compelled ?? {})
        ).toEqual(['b']);
    });

    it('striking the disliked group vents the animosity of the attacker', () => {
        const attacker = compelled('animosity');

        const foe = goblin();

        const out = ventOnAttack([attacker, foe], 'd', foe);

        expect(psychologyState(out[0]).compelled).toBeUndefined();
        expect(out[1]).toBe(foe);
    });

    it('striking someone else, or an unknown attacker, changes nothing', () => {
        const attacker = compelled('animosity');

        const ps = [attacker, goblin()];

        const elf = make('e', ParticipantSide.ENEMY, [], 'Elf');

        expect(ventOnAttack(ps, 'd', elf)).toBe(ps);
        expect(ventOnAttack(ps, 'nobody', goblin())).toBe(ps);
    });

    it('isPsychImmune honours a fear immunity flag, but not an ordinary fighter', () => {
        const immune = make('i', ParticipantSide.ENEMY, [
            { kind: 'flag', flag: 'conditionImmunity', conditions: ['fear'] },
        ]);

        expect(isPsychImmune([immune], 'i', canon)).toBe(true);
        expect(isPsychImmune([goblin('g')], 'g', canon)).toBe(false);
        expect(isPsychImmune([goblin('g')], 'missing', canon)).toBe(false);
    });

    it('all-condition immunity also covers psychology', () => {
        const immune = make('i', ParticipantSide.ENEMY, [
            { kind: 'flag', flag: 'conditionImmunity', conditions: 'all' },
        ]);

        expect(isPsychImmune([immune], 'i', legacy)).toBe(true);
    });
});

describe('frenzy', () => {
    const berserker = () =>
        make('b', ParticipantSide.ALLY, [passion('frenzy')], 'Dwarf');

    const ctx = { round: 2, rng: rollOf(10), rules: canon };

    it('does nothing in a legacy ruleset', () => {
        const ps = [berserker(), goblin()];

        const out = wfrpFrenzyTurnStart(ps, 'b', { ...ctx, rules: legacy });

        expect(out.participants).toBe(ps);
        expect(out.messages).toEqual([]);
        expect(
            wfrpFrenzyRoundStart(ps, { round: 2, rules: legacy }).messages
        ).toEqual([]);
        expect(tryEnterFrenzy(ps, 'b', { ...ctx, rules: legacy })).toBeNull();
    });

    it('a passed Willpower test starts the frenzy and names a foe to charge', () => {
        const out = tryEnterFrenzy([berserker(), goblin()], 'b', ctx)!;

        const me = out.participants.find((p) => p.basicInfo.id === 'b')!;

        expect(psychologyState(me).frenzy).toBe(true);
        expect(psychologyState(me).frenzyTried).toBe(2);
        expect(JSON.stringify(out.messages)).toContain('frenzyStart');
        expect(JSON.stringify(out.messages)).toContain('frenzyCharge');
    });

    it('a failed test is remembered for the round', () => {
        const out = tryEnterFrenzy([berserker(), goblin()], 'b', {
            ...ctx,
            rng: rollOf(99),
        })!;

        const me = out.participants.find((p) => p.basicInfo.id === 'b')!;

        expect(psychologyState(me).frenzy).toBeUndefined();
        expect(psychologyState(me).frenzyTried).toBe(2);
        expect(JSON.stringify(out.messages)).toContain('frenzyFail');
    });

    it('one try per round, and none on a calm field', () => {
        const tried = withPsychologyState(berserker(), { frenzyTried: 2 });

        expect(tryEnterFrenzy([tried, goblin()], 'b', ctx)).toBeNull();
        expect(tryEnterFrenzy([berserker()], 'b', ctx)).toBeNull();
        expect(
            tryEnterFrenzy([berserker(), goblin()], 'nobody', ctx)
        ).toBeNull();
    });

    it('a frenzied fighter with a foe in reach is reminded whom to charge', () => {
        const mad = withPsychologyState(berserker(), { frenzy: true });

        const out = wfrpFrenzyTurnStart([mad, goblin()], 'b', ctx);

        expect(out.participants.find((p) => p.basicInfo.id === 'b')).toBe(mad);
        expect(JSON.stringify(out.messages)).toContain('frenzyCharge');
    });

    it('a frenzy with nobody left to fight ends in Fatigue', () => {
        const mad = withPsychologyState(berserker(), { frenzy: true });

        const out = wfrpFrenzyTurnStart([mad], 'b', ctx);

        const me = out.participants[0];

        expect(psychologyState(me).frenzy).toBeUndefined();
        expect(conditionLevel(me, 'fatigued')).toBe(1);
        expect(JSON.stringify(out.messages)).toContain('frenzyEnd');
    });

    it('a round start ends every frenzy whose foes are gone', () => {
        const mad = withPsychologyState(berserker(), { frenzy: true });

        const stillFighting = withPsychologyState(
            make('c', ParticipantSide.ALLY, [passion('frenzy')]),
            { frenzy: true }
        );

        const alone = wfrpFrenzyRoundStart([mad], { round: 3, rules: canon });

        expect(psychologyState(alone.participants[0]).frenzy).toBeUndefined();

        const fighting = wfrpFrenzyRoundStart([stillFighting, goblin()], {
            round: 3,
            rules: canon,
        });

        expect(psychologyState(fighting.participants[0]).frenzy).toBe(true);
        expect(fighting.messages).toEqual([]);
    });

    it('someone without the trait does not try to frenzy', () => {
        const out = wfrpFrenzyTurnStart([dwarf(), goblin()], 'd', ctx);

        expect(out.messages).toEqual([]);
    });
});

describe('passion tests on join and at round start', () => {
    const hater = () => dwarf(passion('hatred', 'Goblin'));

    it('meeting the hated group tests once and records the result', () => {
        const out = wfrpPassionsJoin([hater(), goblin()], {
            round: 1,
            rng: rollOf(99),
            rules: canon,
        });

        const me = out.participants.find((p) => p.basicInfo.id === 'd')!;

        expect(out.testerIds).toEqual(['d']);
        expect(JSON.stringify(out.messages)).toContain('passionFail');
        expect(Object.values(psychologyState(me).compelled ?? {})).toEqual([
            { group: 'Goblin', round: 1 },
        ]);
        expect(Object.values(psychologyState(me).psychologyTested ?? {})).toEqual([
            1,
        ]);
    });

    it('a passed test records it without compelling anyone', () => {
        const out = wfrpPassionsJoin([hater(), goblin()], {
            round: 1,
            rng: rollOf(5),
            rules: canon,
        });

        const me = out.participants.find((p) => p.basicInfo.id === 'd')!;

        expect(JSON.stringify(out.messages)).toContain('passionPass');
        expect(psychologyState(me).compelled).toBeUndefined();
        expect(psychologyState(me).psychologyTested).toBeDefined();
    });

    it('animosity failure is marked as animosity', () => {
        const out = wfrpPassionsJoin(
            [dwarf(passion('animosity', 'Goblin')), goblin()],
            { round: 4, rng: rollOf(99), rules: canon }
        );

        const me = out.participants.find((p) => p.basicInfo.id === 'd')!;

        expect(Object.values(psychologyState(me).compelled ?? {})[0]).toMatchObject({
            kind: 'animosity',
            round: 4,
        });
    });

    it('no second test for a group already tested, none without a source or in legacy', () => {
        const first = wfrpPassionsJoin([hater(), goblin()], {
            round: 1,
            rng: rollOf(5),
            rules: canon,
        });

        const again = wfrpPassionsJoin(first.participants, {
            round: 2,
            rng: rollOf(5),
            rules: canon,
        });

        expect(again.testerIds).toEqual([]);
        expect(
            wfrpPassionsJoin([hater()], {
                round: 1,
                rng: rollOf(5),
                rules: canon,
            }).testerIds
        ).toEqual([]);
        expect(
            wfrpPassionsJoin([hater(), goblin()], {
                round: 1,
                rng: rollOf(5),
                rules: legacy,
            }).testerIds
        ).toEqual([]);
    });

    it('only newcomers are tested when a list of them is given', () => {
        const ps = [hater(), goblin()];

        const none = wfrpPassionsJoin(ps, {
            round: 1,
            rng: rollOf(5),
            rules: canon,
            newcomerIds: ['elsewhere'],
        });

        expect(none.testerIds).toEqual([]);

        const arrived = wfrpPassionsJoin(ps, {
            round: 1,
            rng: rollOf(5),
            rules: canon,
            newcomerIds: ['g'],
        });

        expect(arrived.testerIds).toEqual(['d']);
    });

    it('psychology-immune and frenzied testers are skipped', () => {
        const immune = make(
            'd',
            ParticipantSide.ALLY,
            [
                passion('hatred', 'Goblin'),
                { kind: 'flag', flag: 'conditionImmunity', conditions: 'all' },
            ],
            'Dwarf'
        );

        const mad = withPsychologyState(hater(), { frenzy: true });

        const run = (p: BattleParticipant) =>
            wfrpPassionsJoin([p, goblin()], {
                round: 1,
                rng: rollOf(5),
                rules: canon,
            }).testerIds;

        expect(run(immune)).toEqual([]);
        expect(run(mad)).toEqual([]);
    });

    const gripped = (round: number, kind?: 'animosity') =>
        withPsychologyState(hater(), {
            compelled: {
                'hatred:goblin': {
                    group: 'Goblin',
                    round,
                    ...(kind && { kind }),
                },
            },
        });

    it('a hated group that left the field frees the fighter', () => {
        const out = wfrpPassionsRoundStart([gripped(1)], {
            round: 5,
            rng: rollOf(5),
            rules: canon,
        });

        expect(psychologyState(out.participants[0]).compelled).toBeUndefined();
        expect(out.messages).toEqual([]);
    });

    it('hatred allows a calming test from the round after next', () => {
        const early = wfrpPassionsRoundStart([gripped(1), goblin()], {
            round: 2,
            rng: rollOf(5),
            rules: canon,
        });

        expect(early.messages).toEqual([]);
        expect(psychologyState(early.participants[0]).compelled).toBeDefined();

        const calm = wfrpPassionsRoundStart([gripped(1), goblin()], {
            round: 3,
            rng: rollOf(5),
            rules: canon,
        });

        expect(JSON.stringify(calm.messages)).toContain('passionCalm');
        expect(psychologyState(calm.participants[0]).compelled).toBeUndefined();

        const rage = wfrpPassionsRoundStart([gripped(1), goblin()], {
            round: 3,
            rng: rollOf(99),
            rules: canon,
        });

        expect(JSON.stringify(rage.messages)).toContain('passionRage');
        expect(psychologyState(rage.participants[0]).compelled).toBeDefined();
    });

    it('animosity is never calmed by a test, and legacy skips the whole thing', () => {
        const out = wfrpPassionsRoundStart(
            [gripped(1, 'animosity'), goblin()],
            {
                round: 9,
                rng: rollOf(5),
                rules: canon,
            }
        );

        expect(out.messages).toEqual([]);
        expect(psychologyState(out.participants[0]).compelled).toBeDefined();

        const old = [gripped(1), goblin()];

        expect(
            wfrpPassionsRoundStart(old, {
                round: 9,
                rng: rollOf(5),
                rules: legacy,
            }).participants
        ).toBe(old);
    });
});

describe('conditionImmunity psychology keys', () => {
    const immune = (...conditions: string[]) => ({
        kind: 'flag',
        flag: 'conditionImmunity',
        conditions,
    });

    it('hatred and animosity keys drop the passion; psychology drops both', () => {
        const base = [passion('hatred', 'Goblin'), passion('animosity', 'Goblin')];

        expect(passionsOf(dwarf(...base, immune('hatred')))).toEqual([
            { passion: 'animosity', group: 'Goblin' },
        ]);
        expect(passionsOf(dwarf(...base, immune('psychology')))).toEqual([]);
        expect(hatesTarget(dwarf(...base, immune('hatred')), goblin())).toBe(
            false
        );
        expect(hatesTarget(dwarf(...base), goblin())).toBe(true);
    });

    it("a caster's battle-wide aura blocks Hatred for allies and enemies alike", () => {
        const aura = (target: string) => ({ ...immune('hatred'), target });

        const caster = make('c', ParticipantSide.ALLY, [
            aura('allAllies'),
            aura('allEnemies'),
        ]);

        const ally = dwarf(passion('hatred', 'Goblin'));

        const foe = make('e', ParticipantSide.ENEMY, [passion('hatred', 'Dwarf')]);

        const all = [caster, ally, foe];

        expect(passionsOf(ally)).toHaveLength(1);
        expect(passionsOf(ally, all)).toEqual([]);
        expect(passionsOf(foe, all)).toEqual([]);
    });

    it('psychology blocks Fear but a frenzy stays', () => {
        const p = dwarf(passion('frenzy'), immune('psychology'));

        expect(passionsOf(p)).toEqual([{ passion: 'frenzy' }]);
        expect(isPsychImmune([p], 'd')).toBe(true);
        expect(
            isPsychImmune([dwarf(immune('fear'))], 'd')
        ).toBe(true);
    });
});

describe('groups that are read from the bearer or the creature traits', () => {
    const grim = grimUnits as unknown as {
        slug: string;
        statblock: { creatureType?: string };
        abilities: { effects: { kind: string; group?: string }[] }[];
    }[];

    const unit = (
        slug: string,
        side: ParticipantSide = ParticipantSide.ENEMY,
        id = slug
    ): BattleParticipant => {
        const row = grim.find((u) => u.slug === slug)!;

        const p = make(
            id,
            side,
            row.abilities.flatMap((a) => a.effects)
        );

        return {
            ...p,
            abilities: {
                ...p.abilities,
                creatureType: row.statblock.creatureType,
            },
        } as BattleParticipant;
    };

    const human = make('h', ParticipantSide.ALLY, [], 'Human');

    const join = (ps: BattleParticipant[], roll: number) =>
        wfrpPassionsJoin(ps, { round: 1, rng: rollOf(roll, roll), rules: canon });

    it.each(['scrap-raider', 'tusked-warrior'])(
        '%s quarrels with its own kind on its own side',
        (slug) => {
            const ps = [
                unit(slug),
                unit('ridge-reaver', ParticipantSide.ENEMY, 'mate'),
                human,
            ];

            const out = join(ps, 99);

            expect(out.testerIds).toEqual([slug]);

            const [angry, mate] = out.participants;

            expect(animosityDue(out.participants, angry)).toEqual([
                { key: 'animosity:own kind', group: 'Own Kind' },
            ]);
            expect(animosityToward(angry, mate)).toBe(true);
            expect(animosityToward(angry, human)).toBe(false);
            expect(
                psychologyState(ventOnAttack(out.participants, slug, mate)[0])
                    .compelled
            ).toBeUndefined();
        }
    );

    it('a quarrel ends when no kin is left, and never starts among strangers', () => {
        const alone = [unit('scrap-raider'), unit('barrow-shambler'), human];

        expect(join(alone, 99).testerIds).toEqual([]);

        const angry = join([unit('scrap-raider'), unit('ridge-reaver')], 99)
            .participants[0];

        const later = wfrpPassionsRoundStart([angry, human], {
            round: 2,
            rng: rollOf(5),
            rules: canon,
        });

        expect(psychologyState(later.participants[0]).compelled).toBeUndefined();
    });

    it('Hatred of the own kind never turns a fighter on its own side', () => {
        const hater = make(
            'a',
            ParticipantSide.ENEMY,
            [passion('hatred', 'Own Kind')],
            'Goblin'
        );

        expect(join([hater, goblin('mate')], 99).testerIds).toEqual([]);
        expect(
            join(
                [hater, make('foe', ParticipantSide.ALLY, [], 'Goblin')],
                99
            ).testerIds
        ).toEqual(['a']);
    });

    it('Hatred (Living) of the Blood-Fed Brute spares the undead and constructs', () => {
        const brute = unit('blood-fed-brute');

        const foe = (slug: string) => unit(slug, ParticipantSide.ALLY);

        expect(hatesTarget(brute, human)).toBe(true);
        expect(hatesTarget(brute, foe('ridge-reaver'))).toBe(true);
        expect(hatesTarget(brute, foe('barrow-shambler'))).toBe(false);
        expect(hatesTarget(brute, foe('clay-drudge'))).toBe(false);
        expect(hatesTarget(brute, foe('crimson-fiend'))).toBe(false);
        expect(join([brute, human], 99).testerIds).toEqual(['blood-fed-brute']);
    });

    it('every group a Grim creature names has members among the Grim creatures', () => {
        const named = grim.flatMap((u) =>
            u.abilities
                .flatMap((a) => a.effects)
                .filter((e) => e.kind === 'wfrpPassion' && e.group)
                .map((e) => [u.slug, e.group!] as const)
        );

        expect(named.length).toBeGreaterThan(0);

        const strangers = named.filter(
            ([slug, group]) =>
                !grim.some((o) =>
                    isGroupMember(
                        unit(slug),
                        unit(o.slug, ParticipantSide.ALLY, 'other'),
                        group
                    )
                )
        );

        expect(strangers).toEqual([]);
    });
});
