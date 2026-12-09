import { describe, expect, it } from 'vitest';

import { CANON } from './book-example';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import type { Ability } from '@/lib/utils/abilities/schema/ability';
import { applyDamageConsequences } from '@/lib/utils/battle/damage/consequences';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { SpellPowerSource } from '@/lib/utils/rules/systems/types';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import {
    type Characteristics,
    DEFAULT_CHARACTERISTICS,
} from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { attemptWfrpConditionEnd } from '@/systems/wfrp/rules/conditions/end-test';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { corruptionThreshold } from '@/systems/wfrp/rules/corruption/threshold';
import { tickAilments } from '@/systems/wfrp/rules/downtime/ailments';
import { resolveEndeavour } from '@/systems/wfrp/rules/downtime/endeavours';
import { endeavourMods } from '@/systems/wfrp/rules/downtime/endeavours';
import { downtimeModsOf } from '@/systems/wfrp/rules/downtime/mods';
import type { Endeavour } from '@/systems/wfrp/rules/downtime/types';
import { caster } from '@/systems/wfrp/rules/magic/__tests__/fixtures';
import { WFRP_MAGIC } from '@/systems/wfrp/rules/magic/index';
import { wfrpMiscast } from '@/systems/wfrp/rules/magic/miscast';
import { WFRP_TEST_GROUPS } from '@/systems/wfrp/rules/percentile/test-groups';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const canonRules = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const talent = (kind: string, ranks = 1) =>
    Array.from({ length: ranks }, (_, i) =>
        trait([{ kind: 'wfrpTalent', talent: kind }], { key: `t${i}` })
    );

const withTalents = (p: BattleParticipant, ...abilities: unknown[]) => ({
    ...p,
    battleData: { ...p.battleData, resolvedAbilities: abilities.flat() },
}) as BattleParticipant;

const miscast = (
    p: BattleParticipant,
    kind: 'minor' | 'major',
    presetRoll: number,
    rng: () => number = () => 0.5
) =>
    wfrpMiscast([p], 'c', kind, {
        round: 1,
        rng,
        rules: WFRP_RULES,
        applyDamage: applyDamageConsequences,
        presetRoll,
    });

describe('Clean Incantation (CAST-1)', () => {
    const diction = () => withTalents(caster(), talent('instinctiveDiction'));

    it('a minor roll of 15 drops to -5: no miscast', () => {
        const r = miscast(diction(), 'minor', 15);

        expect(r.messages[0]).toMatchObject({
            message: 'wfrpMagic.log.miscastAvoided',
        });
        expect(conditionLevel(r.participants[0], 'fatigued')).toBe(0);
    });

    it('a roll of 45 reads row 25 (deafened) instead of 45 (stunned)', () => {
        const r = miscast(diction(), 'minor', 45);

        expect(conditionLevel(r.participants[0], 'deafened')).toBe(1);
        expect(conditionLevel(r.participants[0], 'stunned')).toBe(0);
    });

    it('a major miscast is unchanged', () => {
        const plain = miscast(caster(), 'major', 15);

        const talented = miscast(diction(), 'major', 15);

        expect(talented.messages).toEqual(plain.messages);
    });
});

describe('Steadied Weave (CAST-1)', () => {
    const low = () => 0;

    it('rank 1 rolls the minor table twice and keeps the better', () => {
        const p = withTalents(caster(), talent('aethyricAttunement', 1));

        const r = miscast(p, 'minor', 90, low);

        expect(conditionLevel(r.participants[0], 'fatigued')).toBe(1);
    });

    it('rank 1 leaves the major table at one roll, rank 2 rolls it twice', () => {
        const one = miscast(
            withTalents(caster(), talent('aethyricAttunement', 1)),
            'major',
            90,
            low
        );

        const two = miscast(
            withTalents(caster(), talent('aethyricAttunement', 2)),
            'major',
            90,
            low
        );

        const plainBest = miscast(caster(), 'major', 1);

        const plainWorst = miscast(caster(), 'major', 90);

        expect(one.messages).toEqual(plainWorst.messages);
        expect(two.messages).toEqual(plainBest.messages);
    });
});

describe('Wrathful Prayer (CAST-1)', () => {
    const spellOf = (kind: SpellMagic['kind']): SpellPowerSource => ({
        name: 'Smite',
        definition: {
            damageBonus: 4,
            casting: { magic: { cn: 4, kind, overcast: 'dice' } },
            effects: [{ kind: 'dealDamage', damageType: 'magic' }],
        },
    });

    const power = (kind: SpellMagic['kind'], who: BattleParticipant) =>
        WFRP_MAGIC.spellPower?.({
            caster: who,
            spell: spellOf(kind),
            overcastDamage: 0,
            rules: canonRules,
        });

    it('a miracle deals +2 Wounds, an arcane spell does not', () => {
        const who = withTalents(caster(), talent('holyHatred'));

        expect(power('miracle', who)?.damage).toBe(
            (power('miracle', caster())?.damage ?? 0) + 2
        );
        expect(power('arcane', who)?.damage).toBe(
            power('arcane', caster())?.damage
        );
    });
});

describe('Untainted Soul (CORR-1)', () => {
    const c: Characteristics = DEFAULT_CHARACTERISTICS;

    const soul: Ability = {
        id: 'a1',
        name: 'Untainted Soul',
        trigger: { event: 'passive' },
        effects: [{ kind: 'wfrpTalent', talent: 'pureSoul' }],
    } as never;

    it('doubles the threshold given the hero abilities', () => {
        expect(corruptionThreshold(c)).toBe(6);
        expect(corruptionThreshold(c, [soul])).toBe(12);
    });
});

describe('Lawless Earner (DT-1)', () => {
    const lawless: Ability = {
        id: 'a1',
        name: 'Lawless Earner',
        trigger: { event: 'passive' },
        effects: [{ kind: 'wfrpDowntimeMod', endeavour: 'earn', coinsMult: 2 }],
    } as never;

    const chars: Characteristics = {
        ...DEFAULT_CHARACTERISTICS,
        skillAdvances: { charm: 10 },
    };

    const earn = (criminal: boolean) => {
        const e: Endeavour = {
            kind: 'earn',
            params: { skill: 'charm', ...(criminal && { criminal: true }) },
        };

        return resolveEndeavour(e, {
            characteristics: chars,
            rng: () => 0.5,
            presetRoll: 10,
            status: 'Silver 2',
            mods: endeavourMods([lawless], e, chars),
        });
    };

    it('a passed criminal earn doubles the coins, an ordinary one does not', () => {
        const plain = earn(false).coins?.amount ?? 0;

        expect(plain).toBeGreaterThan(0);
        expect(earn(true).coins?.amount).toBe(plain * 2);
    });

    it('is not a source without the criminal flag', () => {
        const e: Endeavour = { kind: 'earn', params: { skill: 'charm' } };

        expect(
            downtimeModsOf([lawless], e, {
                skill: 'charm',
                characteristic: 'fel',
            }).sources
        ).toEqual([]);
    });
});

describe('Hardened Against (TG-1)', () => {
    const hardened = (group: string): Ability =>
        ({
            id: 'a1',
            name: 'Hardened',
            trigger: { event: 'passive' },
            effects: [
                {
                    kind: 'wfrpTestMod',
                    test: 'endurance',
                    advantage: 'advantage',
                    when: group,
                },
            ],
        }) as never;

    const queue = (...rolls: number[]) => {
        const q = [...rolls];

        return () => ((q.shift() ?? 50) - 1) / 100 + 0.001;
    };

    const poisoned = (abilities: unknown[]) => {
        const base = makeParticipant({ id: 'a' });

        const p = withTalents(
            {
                ...base,
                abilities: {
                    ...base.abilities,
                    ...wfrpAbilitiesOf({
                        ...DEFAULT_CHARACTERISTICS,
                        skillAdvances: { endurance: 10 },
                    }),
                },
            },
            ...abilities
        );

        return applyWfrpConditionTo(p, {
            key: 'poisoned',
            levels: 1,
            round: 1,
            sourceName: 'x',
        }).participant;
    };

    const end = (p: BattleParticipant, rng: () => number) =>
        attemptWfrpConditionEnd([p], 'a', 'poisoned', {
            round: 2,
            rng,
            rules: WFRP_RULES,
        });

    it('resistPoison gives Advantage on the Poisoned end test', () => {
        const talented = poisoned([
            trait(
                [
                    {
                        kind: 'wfrpTestMod',
                        test: 'endurance',
                        advantage: 'advantage',
                        when: WFRP_TEST_GROUPS.resistPoison,
                    },
                ],
                { key: 'h' }
            ),
        ]);

        expect(end(talented, queue(90, 10)).success).toBe(true);
        expect(end(poisoned([]), queue(90, 10)).success).toBe(false);
    });

    it('resistPoison does not help against other states', () => {
        const other = poisoned([
            trait(
                [
                    {
                        kind: 'wfrpTestMod',
                        test: 'endurance',
                        advantage: 'advantage',
                        when: WFRP_TEST_GROUPS.resistDisease,
                    },
                ],
                { key: 'h' }
            ),
        ]);

        expect(end(other, queue(90, 10)).success).toBe(false);
    });

    it('resistDisease gives Advantage on the festering test', () => {
        const ailment = [
            { id: 'f', kind: 'festering' as const, daysLeft: 1, label: 'f' },
        ];

        const ref = {
            skill: 'endurance',
            characteristic: 't' as const,
            groups: [WFRP_TEST_GROUPS.resistDisease],
        };

        const rest: Endeavour = { kind: 'rest', params: {} };

        const mods = downtimeModsOf(
            [hardened(WFRP_TEST_GROUPS.resistDisease)],
            rest,
            ref
        );

        const run = (m?: typeof mods) =>
            tickAilments(ailment, 1, {
                endurance: 30,
                rng: queue(90, 10),
                slModel: CANON.slModel,
                mods: m,
            }).wounds;

        expect(run()).toBeGreaterThan(0);
        expect(run(mods)).toBe(0);
    });
});
