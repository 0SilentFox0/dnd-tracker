import { describe, expect, it } from 'vitest';

import {
    CombatStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import {
    makeEffect,
    makeParticipant,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { Effect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import {
    beginConcentration,
    concentrationOn,
} from '@/systems/d20/rules/concentration/sustain';
import { deathSavesOf } from '@/systems/deathsaves/rules/state';
import type { BattleParticipant } from '@/types/battle';

const rules = parseRules(initialRules({ key: 'dnd5e' }));

const DC = 15;

// the two spell dice below: 3 + 4
const ROLLED = 7;

const FAIL = 2;

const SAVE = 19;

const fire: Effect = {
    kind: 'dealDamage',
    amount: { spellRoll: 100 },
    damageType: 'fire',
};

const poison: Effect = {
    kind: 'applyCondition',
    condition: 'poisoned',
    duration: { rounds: 3 },
};

type Definition = CastableSpell['definition'];

const spellOf = (
    resolution: Definition['resolution'],
    over: Partial<Definition> = {}
): CastableSpell => ({
    id: 'sp',
    name: 'Blast',
    level: 0,
    groupId: 'evocation',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: { kind: 'area', side: 'enemy', maxTargets: 3 },
        resolution,
        effects: [fire],
        raceModifiers: [],
        ...over,
    },
});

const saveSpell = (over: Partial<Definition> = {}) =>
    spellOf({ kind: 'save', ability: 'dexterity', onSuccess: 'half' }, over);

const attackSpell = (
    over: Partial<Definition> = {},
    halfOnMiss = false
): CastableSpell =>
    spellOf({ kind: 'attack', ...(halfOnMiss && { halfOnMiss }) }, over);

const caster = (): BattleParticipant => {
    const p = makeParticipant({ id: 'c' });

    return { ...p, spellcasting: { ...p.spellcasting, spellAttackBonus: 5 } };
};

const foe = (
    id = 'e',
    stats: Partial<BattleParticipant['combatStats']> = {}
): BattleParticipant => {
    const p = makeParticipant({ id, side: ParticipantSide.ENEMY });

    return { ...p, combatStats: { ...p.combatStats, ...stats } };
};

const monster = (p: BattleParticipant): BattleParticipant => ({
    ...p,
    basicInfo: { ...p.basicInfo, sourceType: ParticipantSourceType.UNIT },
});

const resisting = (percent: number, p = foe()) =>
    grantPassive(p, [
        { kind: 'flag', flag: 'resistance', damageType: 'fire', percent },
    ]);

function cast(
    spell: CastableSpell,
    targets: BattleParticipant[],
    d20: number | number[],
    over: { diceRolls?: number[]; others?: BattleParticipant[]; rng?: number } = {}
) {
    const c = caster();

    const diceRolls = over.diceRolls ?? [3, 4];

    const rolls = targets.map((t, i) => ({
        participantId: t.basicInfo.id,
        roll: Array.isArray(d20) ? d20[i] : d20,
    }));

    const isAttack = spell.definition.resolution.kind === 'attack';

    const r = castSpell({
        caster: c,
        spell,
        targetIds: targets.map((t) => t.basicInfo.id),
        allParticipants: [c, ...targets, ...(over.others ?? [])],
        currentRound: 1,
        battleId: 'b',
        diceRolls,
        dice: { count: diceRolls.length, sides: 6 },
        ...(isAttack ? { attackRolls: rolls } : { saveRolls: rolls }),
        grant: { spellId: 'sp', dc: DC, via: 'slotOrGrant' },
        rng: () => over.rng ?? 0.5,
        rules,
    });

    const find = (id: string) =>
        r.allParticipantsUpdated.find(
            (p) => p.basicInfo.id === id
        ) as BattleParticipant;

    return {
        find,
        stats: (id = 'e') => find(id).combatStats,
        changes: r.battleAction.hpChanges.map(({ participantId, change }) => [
            participantId,
            change,
        ]),
        attacks: r.battleAction.actionDetails.spellAttacks,
    };
}

describe('spell damage: save for half, resistance, immunity', () => {
    it.each([
        ['failed save: full', foe(), FAIL, 7],
        ['made save: half, rounded down', foe(), SAVE, 3],
        ['resistance halves the full damage', resisting(50), FAIL, 3],
        ['made save and resistance: halved twice', resisting(50), SAVE, 1],
        ['vulnerability doubles the full damage', resisting(-100), FAIL, 14],
        ['made save, then vulnerability', resisting(-100), SAVE, 6],
        ['immunity', resisting(100), FAIL, 0],
    ])('%s', (_name, target, roll, damage) => {
        const r = cast(saveSpell(), [target], roll);

        expect(r.stats().currentHp).toBe(20 - damage);
        expect(r.changes).toEqual(damage ? [['e', damage]] : []);
    });

    it('one roll of dice, but every target is judged by its own save', () => {
        const r = cast(
            saveSpell(),
            [foe('e1'), foe('e2'), resisting(100, foe('e3'))],
            [FAIL, SAVE, FAIL]
        );

        expect(r.changes).toEqual([
            ['e1', 7],
            ['e2', 3],
        ]);
        expect(r.stats('e3').currentHp).toBe(20);
    });
});

describe('spell damage and temporary HP', () => {
    it.each([
        ['absorbed in full', 20, 10, 20, 3],
        ['the rest goes to HP', 20, 5, 18, 0],
        ['temporary HP keeps the target up', 5, 3, 1, 0],
    ])('%s', (_name, currentHp, tempHp, hpLeft, tempLeft) => {
        const r = cast(saveSpell(), [foe('e', { currentHp, tempHp })], FAIL);

        expect(r.stats()).toMatchObject({
            currentHp: hpLeft,
            tempHp: tempLeft,
            status: CombatStatus.ACTIVE,
        });
    });

    it('resistance is applied before temporary HP is spent', () => {
        const r = cast(
            saveSpell(),
            [resisting(50, foe('e', { tempHp: 5 }))],
            FAIL
        );

        expect(r.stats()).toMatchObject({ currentHp: 20, tempHp: 2 });
    });
});

describe('spell damage at 0 HP', () => {
    it('damage equal to the HP left puts a hero into fresh death saves', () => {
        const r = cast(saveSpell(), [foe('e', { currentHp: ROLLED })], FAIL);

        expect(r.stats()).toMatchObject({
            currentHp: 0,
            status: CombatStatus.UNCONSCIOUS,
        });
        expect(deathSavesOf(r.find('e'))).toEqual({
            successes: 0,
            failures: 0,
            stable: false,
        });
    });

    it('one HP more and the hero stays up', () => {
        const r = cast(
            saveSpell(),
            [foe('e', { currentHp: ROLLED + 1 })],
            FAIL
        );

        expect(r.stats()).toMatchObject({
            currentHp: 1,
            status: CombatStatus.ACTIVE,
        });
        expect(deathSavesOf(r.find('e'))).toBeUndefined();
    });

    it('a monster dies at once, without death saves', () => {
        const r = cast(
            saveSpell(),
            [monster(foe('e', { currentHp: ROLLED }))],
            FAIL
        );

        expect(r.stats().status).toBe(CombatStatus.DEAD);
        expect(deathSavesOf(r.find('e'))).toBeUndefined();
    });

    // 20 max HP: instant death needs 20 damage left over after HP and temporary HP
    it.each([
        ['one short of max HP left over: dying', 24, 0, CombatStatus.UNCONSCIOUS],
        ['max HP left over: dead', 25, 0, CombatStatus.DEAD],
        ['temporary HP counts against it', 25, 3, CombatStatus.UNCONSCIOUS],
        ['and is overcome too', 28, 3, CombatStatus.DEAD],
    ])('massive damage, %s', (_name, damage, tempHp, status) => {
        const r = cast(
            saveSpell(),
            [foe('e', { currentHp: 5, tempHp })],
            FAIL,
            { diceRolls: [damage] }
        );

        expect(r.stats()).toMatchObject({ currentHp: 0, status });
    });

    describe('a hero who is already dying', () => {
        const area = saveSpell({
            targeting: {
                kind: 'template',
                shape: 'circle',
                size: 10,
                side: 'all',
                maxTargets: 20,
            },
        });

        const downed = (hits: number) => {
            let p = cast(saveSpell(), [foe('e', { currentHp: 1 })], FAIL).find(
                'e'
            );

            for (let i = 0; i < hits; i += 1)
                p = cast(area, [p], FAIL).find('e');

            return p;
        };

        it('fails one death save per damaging hit and dies on the third', () => {
            expect(deathSavesOf(downed(1))?.failures).toBe(1);
            expect(deathSavesOf(downed(2))?.failures).toBe(2);
            expect(downed(3).combatStats.status).toBe(CombatStatus.DEAD);
        });

        it.each([
            ['a natural 20 from afar fails two death saves', 60, 20, true],
            ['an ordinary hit from afar fails one', 60, 19, false],
            ['a touch spell crits a hero who is down', 5, 19, true],
        ])('%s', (_name, range, roll, crit) => {
            const r = cast(
                attackSpell({
                    targeting: { ...area.definition.targeting, range },
                }),
                [downed(0)],
                roll
            );

            expect(r.attacks?.[0].crit).toBe(crit);
            expect(deathSavesOf(r.find('e'))?.failures).toBe(crit ? 2 : 1);
        });

        it('damage reduced to nothing costs no death save', () => {
            const r = cast(area, [resisting(100, downed(1))], FAIL);

            expect(deathSavesOf(r.find('e'))?.failures).toBe(1);
        });
    });
});

describe('spell damage and the concentration of its target', () => {
    // the enemy holds a buff on its ally
    const holder = (stats: Partial<BattleParticipant['combatStats']> = {}) =>
        beginConcentration([foe('e', stats)], 'e', 'e:bless@1#0', 'Bless', 10)
            .participants[0];

    const blessed = (): BattleParticipant => {
        const p = foe('ally');

        return {
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: [
                    makeEffect('bless', {
                        concentrationOf: {
                            casterId: 'e',
                            castId: 'e:bless@1#0',
                        },
                    }),
                ],
            },
        };
    };

    // rng 0 / 0.99: the lowest / highest d20 on the concentration save
    it.each([
        ['a failed check ends it', holder(), FAIL, 0, false],
        ['a made check keeps it', holder(), FAIL, 0.99, true],
        ['half damage still forces the check', holder(), SAVE, 0, false],
        ['temporary HP does not spare the check', holder({ tempHp: 50 }), FAIL, 0, false],
        ['no damage, no check', resisting(100, holder()), FAIL, 0, true],
        ['dropping to 0 HP ends it without a check', holder({ currentHp: 5 }), FAIL, 0.99, false],
    ])('%s', (_name, target, roll, rng, kept) => {
        const r = cast(saveSpell(), [target], roll, {
            others: [blessed()],
            rng,
        });

        expect(!!concentrationOn(r.find('e'))).toBe(kept);
        expect(r.find('ally').battleData.activeEffects).toHaveLength(
            kept ? 1 : 0
        );
    });
});

describe('spell attack outcome', () => {
    const withPoison = { effects: [fire, poison] };

    const poisoned = (p: BattleParticipant) =>
        findEffectMarker(p, 'poisoned') !== undefined;

    // +5 to hit
    it.each([
        ['total equal to AC hits', 9, 14, 13, true],
        ['one below AC misses', 8, 14, 20, false],
        ['natural 20 hits any AC', 20, 40, 5, true],
        ['natural 1 misses any AC', 1, 2, 20, false],
    ])('%s', (_name, roll, armorClass, hpLeft, hit) => {
        const r = cast(
            attackSpell(withPoison),
            [foe('e', { armorClass })],
            roll
        );

        expect(r.stats().currentHp).toBe(hpLeft);
        expect(poisoned(r.find('e'))).toBe(hit);
        expect(r.attacks?.[0].hit).toBe(hit);
    });

    // rng 0.5 rolls 4 on each extra d6
    it('a crit doubles the dice of that target only', () => {
        const r = cast(
            attackSpell(),
            [foe('e1'), foe('e2'), foe('e3')],
            [20, 12, 3]
        );

        expect(r.changes).toEqual([
            ['e1', ROLLED + 8],
            ['e2', ROLLED],
        ]);
        expect(r.attacks?.map((a) => a.crit)).toEqual([true, false, false]);
    });

    it('a crit does not double the flat bonus', () => {
        const r = cast(attackSpell({ damageBonus: 3 }), [foe()], 20);

        expect(r.changes).toEqual([['e', ROLLED + 8 + 3]]);
    });

    it('resistance halves the crit total; immunity cancels it', () => {
        expect(cast(attackSpell(), [resisting(50)], 20).changes).toEqual([
            ['e', 7],
        ]);
        expect(cast(attackSpell(), [resisting(100)], 20).changes).toEqual([]);
    });

    it.each([
        ['a miss', 3],
        ['a natural 1', 1],
    ])('half on miss, %s: half damage and no rider', (_name, roll) => {
        const r = cast(attackSpell(withPoison, true), [foe()], roll);

        expect(r.changes).toEqual([['e', 3]]);
        expect(poisoned(r.find('e'))).toBe(false);
        expect(r.attacks?.[0]).toMatchObject({ hit: false, crit: false });
    });

    it('half on miss is halved again by resistance', () => {
        const r = cast(attackSpell({}, true), [resisting(50)], 3);

        expect(r.changes).toEqual([['e', 1]]);
    });

    it('half on miss can still down the target', () => {
        const r = cast(
            attackSpell({}, true),
            [monster(foe('e', { currentHp: 3 }))],
            3
        );

        expect(r.stats().status).toBe(CombatStatus.DEAD);
    });
});
