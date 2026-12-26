import { describe, expect, it } from 'vitest';

import {
    CombatStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import type { Effect } from '@/lib/utils/abilities/schema';
import { grantPassive } from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { findEffectMarker } from '@/lib/utils/battle/participant/state';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import { beginConcentration } from '@/systems/d20/rules/concentration/sustain';
import { deathSavesOf } from '@/systems/deathsaves/rules/state';
import type { BattleParticipant } from '@/types/battle';

const rules = parseRules(initialRules({ key: 'dnd5e' }));

const FAIL = 2;

const SAVE = 19;

type Definition = CastableSpell['definition'];

const part = (
    damageType: string,
    amount: Extract<Effect, { kind: 'dealDamage' }>['amount'] = {
        spellRoll: 100,
    }
): Effect => ({ kind: 'dealDamage', amount, damageType });

const fire = part('fire');

const radiant = part('radiant');

const poison: Effect = {
    kind: 'applyCondition',
    condition: 'poisoned',
    duration: { rounds: 3 },
};

const spellOf = (
    effects: Definition['effects'],
    over: Partial<Definition> = {}
): CastableSpell => ({
    id: 'sp',
    name: 'Flame Strike',
    level: 0,
    groupId: 'evocation',
    definition: {
        dice: 2,
        cost: 'action',
        targeting: {
            kind: 'template',
            shape: 'circle',
            size: 10,
            side: 'all',
            maxTargets: 20,
            range: 60,
        },
        resolution: { kind: 'save', ability: 'dexterity', onSuccess: 'half' },
        effects,
        raceModifiers: [],
        ...over,
    },
});

const strike = spellOf([fire, radiant]);

const foe = (
    stats: Partial<BattleParticipant['combatStats']> = {}
): BattleParticipant => {
    const p = makeParticipant({ id: 'e', side: ParticipantSide.ENEMY });

    return { ...p, combatStats: { ...p.combatStats, ...stats } };
};

const caster = (): BattleParticipant => {
    const p = makeParticipant({ id: 'c' });

    return { ...p, spellcasting: { ...p.spellcasting, spellAttackBonus: 5 } };
};

const critOf = (type: 'max_damage' | 'additional_damage') =>
    ({
        id: 2,
        type: 'success',
        flavorCount: 3,
        effect: type === 'max_damage' ? { type } : { type, value: '1d6' },
    }) as const;

function cast(
    spell: CastableSpell,
    target: BattleParticipant,
    over: {
        d20?: number;
        diceRolls?: number[];
        targetIds?: string[];
        crit?: 'max_damage' | 'additional_damage';
    } = {}
) {
    const c = caster();

    const { d20 = FAIL, diceRolls = [3, 4], targetIds = ['e'] } = over;

    const rolls = [{ participantId: 'e', roll: d20 }];

    const r = castSpell({
        caster: c,
        spell,
        targetIds,
        allParticipants: [c, target],
        currentRound: 1,
        battleId: 'b',
        diceRolls,
        dice: { count: diceRolls.length, sides: 20 },
        ...(spell.definition.resolution.kind === 'attack'
            ? { attackRolls: rolls }
            : { saveRolls: rolls }),
        grant: { spellId: 'sp', dc: 15, via: 'slotOrGrant' },
        rng: () => 0.5,
        rules,
        ...(over.crit && {
            rules: {
                ...rules,
                criticals: { ...rules.criticals, effects: true },
            },
            crit: () => critOf(over.crit!),
        }),
    });

    const after = r.allParticipantsUpdated.find(
        (p) => p.basicInfo.id === 'e'
    ) as BattleParticipant;

    const lines = (r.battleAction.log ?? []).filter(
        (l) => typeof l !== 'string'
    );

    return {
        after,
        stats: after.combatStats,
        failures: deathSavesOf(after)?.failures,
        change: r.battleAction.hpChanges[0]?.change,
        steps: r.battleAction.actionDetails.damageSteps?.e,
        linesOf: (key: string) => lines.filter((l) => l.message.includes(key)),
    };
}

// max HP out of reach of massive damage
const downed = () =>
    cast(spellOf([fire]), foe({ currentHp: 1, maxHp: 90 })).after;

describe('the damage parts of one hit are one blow', () => {
    it('drops a hero without a failed death save', () => {
        const r = cast(strike, foe({ currentHp: 3 }));

        expect(r.stats).toMatchObject({
            currentHp: 0,
            status: CombatStatus.UNCONSCIOUS,
        });
        expect(r.failures).toBe(0);
    });

    it('costs a dying hero one failed death save, two on a crit', () => {
        const attack = spellOf([fire, radiant], {
            resolution: { kind: 'attack' },
        });

        expect(cast(strike, downed()).failures).toBe(1);
        expect(cast(attack, downed(), { d20: 19 }).failures).toBe(1);
        expect(cast(attack, downed(), { d20: 20 }).failures).toBe(2);
    });

    // 20 max HP, 5 left: 24 in all leaves 19 over, 26 leaves 21
    it.each([
        ['under max HP', 12, CombatStatus.UNCONSCIOUS],
        ['max HP or more', 13, CombatStatus.DEAD],
    ])('massive damage counts the total: %s', (_name, half, status) => {
        const r = cast(strike, foe({ currentHp: 5 }), { diceRolls: [half] });

        expect(r.stats.status).toBe(status);
    });

    it('one concentration check, against the total', () => {
        const holder = beginConcentration(
            [foe({ currentHp: 90, maxHp: 90 })],
            'e',
            'e:bless@1#0',
            'Bless',
            10
        ).participants[0];

        const checks = cast(strike, holder, { diceRolls: [15] }).linesOf(
            'concentration'
        );

        expect(checks).toHaveLength(1);
        expect(checks[0].params?.head).toMatchObject({ params: { dc: 15 } });
    });

    it('temporary HP absorbs the total', () => {
        const r = cast(strike, foe({ tempHp: 10 }));

        expect(r.stats).toMatchObject({ tempHp: 0, currentHp: 16 });
    });

    it('an effect between the parts does not split the hit', () => {
        const r = cast(spellOf([fire, poison, radiant]), foe({ currentHp: 3 }));

        expect(r.failures).toBe(0);
        expect(findEffectMarker(r.after, 'poisoned')).toBeDefined();
    });

    it('a conditional part joins the hit and sees the HP the first one left', () => {
        const finisher: Effect = {
            kind: 'when',
            if: { type: 'hpBelow', who: 'eventTarget', percent: 50 },
            then: [radiant],
        } as Effect;

        const spell = spellOf([fire, finisher]);

        expect(cast(spell, foe({ currentHp: 12 })).stats.currentHp).toBe(0);
        expect(cast(spell, foe({ currentHp: 20 })).stats.currentHp).toBe(13);
        expect(cast(spell, foe({ currentHp: 3 })).failures).toBe(0);
    });
});

describe('each part keeps its own type', () => {
    const resisting = (percent: number) =>
        grantPassive(foe(), [
            { kind: 'flag', flag: 'resistance', damageType: 'fire', percent },
        ]);

    it('resistance and immunity to one part leave the other alone', () => {
        expect(cast(strike, foe()).change).toBe(14);
        expect(cast(strike, resisting(50)).change).toBe(3 + 7);

        const immune = cast(strike, resisting(100));

        expect(immune.change).toBe(7);
        expect(immune.steps).toHaveLength(1);
    });

    it('any part can switch off regeneration', () => {
        const troll = (suppressedBy: string): BattleParticipant => {
            const p = makeParticipant({
                id: 'e',
                side: ParticipantSide.ENEMY,
                hp: 3,
                abilities: [
                    resolved({
                        trigger: { event: 'turnStart' },
                        effects: [
                            {
                                kind: 'heal',
                                target: 'self',
                                amount: 10,
                                unlessDamagedBy: [suppressedBy],
                            },
                        ],
                    }),
                ],
            });

            return {
                ...p,
                basicInfo: {
                    ...p.basicInfo,
                    sourceType: ParticipantSourceType.UNIT,
                },
            };
        };

        const statusOf = (type: string) =>
            cast(strike, troll(type)).stats.status;

        expect(statusOf('fire')).toBe(CombatStatus.DEAD);
        expect(statusOf('radiant')).toBe(CombatStatus.DEAD);
        expect(statusOf('acid')).toBe(CombatStatus.UNCONSCIOUS);
    });
});

describe('abilities that answer to damage', () => {
    const guarded = (trigger: { damageKinds?: string[]; minAmount?: number }) =>
        makeParticipant({
            id: 'e',
            side: ParticipantSide.ENEMY,
            hp: 60,
            maxHp: 60,
            abilities: [
                resolved({
                    trigger: {
                        event: 'damageTaken',
                        role: 'target',
                        ...trigger,
                    },
                    effects: [
                        {
                            kind: 'tempHp',
                            target: 'self',
                            amount: { percentOf: 'eventDamage', value: 100 },
                        },
                    ],
                }),
            ],
        });

    it.each([
        ['once, for the total', {}, 14],
        ['the threshold is checked against the total', { minAmount: 14 }, 14],
        ['above the total', { minAmount: 15 }, 0],
        ['the first type', { damageKinds: ['fire'] }, 14],
        ['the second type', { damageKinds: ['radiant'] }, 14],
        ['another type', { damageKinds: ['cold'] }, 0],
    ])('%s', (_name, trigger, tempHp) => {
        const r = cast(strike, guarded(trigger));

        expect(r.stats).toMatchObject({ currentHp: 60 - 14, tempHp });
    });
});

describe('a part with its own dice', () => {
    const cold = part('cold', '2d6');

    // rng 0.5 rolls 4 on each d6
    const COLD = 8;

    const storm = (over: Partial<Definition> = {}) =>
        spellOf([fire, cold], over);

    const resolution = (onSuccess: 'half' | 'none') => ({
        resolution: {
            kind: 'save' as const,
            ability: 'dexterity' as const,
            onSuccess,
        },
    });

    it.each([
        ['failed save: full', FAIL, resolution('half'), 7 + COLD],
        [
            'made save: half of each part',
            SAVE,
            resolution('half'),
            3 + COLD / 2,
        ],
        ['made save for nothing', SAVE, resolution('none'), undefined],
    ])('%s', (_name, d20, over, change) => {
        expect(cast(storm(over), foe(), { d20 }).change).toBe(change);
    });

    it.each([
        ['a flat number', 5, 2],
        ['a formula', { formula: '3 + 4' }, 3],
    ])('made save halves %s', (_name, amount, half) => {
        const r = cast(spellOf([part('cold', amount)]), foe(), { d20: SAVE });

        expect(r.change).toBe(half);
    });

    it('evasion: half on a failed save, nothing on a made one', () => {
        const rogue = grantPassive(foe(), [{ kind: 'flag', flag: 'evasion' }]);

        expect(cast(storm(), rogue).change).toBe(3 + COLD / 2);
        expect(cast(storm(), rogue, { d20: SAVE }).change).toBeUndefined();
    });

    it('evasion on a failed save halves only the damage: conditions still land', () => {
        const rogue = grantPassive(foe(), [{ kind: 'flag', flag: 'evasion' }]);

        const leap = spellOf([fire, poison]);

        const poisoned = (d20: number) =>
            !!findEffectMarker(cast(leap, rogue, { d20 }).after, 'poisoned');

        expect(cast(leap, rogue).change).toBe(3);
        expect(poisoned(FAIL)).toBe(true);
        expect(poisoned(SAVE)).toBe(false);
    });

    it('half on a miss halves it too', () => {
        const orb = storm({
            resolution: { kind: 'attack', halfOnMiss: true },
        });

        expect(cast(orb, foe(), { d20: 3 }).change).toBe(3 + COLD / 2);
    });

    it('a made save still avoids conditions and damage over time', () => {
        const burn: Effect = {
            kind: 'dot',
            damagePerRound: '5d4',
            damageType: 'acid',
            duration: { rounds: 1 },
        };

        const spell = spellOf([fire, cold, poison, burn]);

        const effectsAfter = (d20: number) =>
            cast(spell, foe(), { d20 }).after.battleData.activeEffects;

        expect(effectsAfter(FAIL)).toHaveLength(2);
        expect(effectsAfter(SAVE)).toEqual([]);
    });

    it('a made save spares the target from a kill threshold', () => {
        const word = spellOf([
            { ...part('radiant', 0), killIfHpAtMost: 20 } as Effect,
        ]);

        expect(cast(word, foe()).stats.currentHp).toBe(0);
        expect(cast(word, foe(), { d20: SAVE }).stats.currentHp).toBe(20);
    });
});

describe('separate hits stay separate', () => {
    const missiles = (effects: Definition['effects']) =>
        spellOf(effects, {
            targeting: {
                kind: 'template',
                shape: 'circle',
                size: 10,
                side: 'all',
                maxTargets: 20,
                range: 60,
                projectiles: true,
            } as unknown as Definition['targeting'],
            resolution: { kind: 'auto' },
        });

    it.each([
        ['one part each', missiles([fire])],
        ['two parts each', missiles([fire, radiant])],
    ])('two missiles, %s: two failed death saves', (_name, spell) => {
        const r = cast(spell, downed(), { targetIds: ['e', 'e'] });

        expect(r.failures).toBe(2);
    });
});

describe('a part with its own dice on a critical attack', () => {
    const attack = spellOf([fire, part('radiant', '2d6')], {
        resolution: { kind: 'attack' },
    });

    const hpLost = (d20: number) =>
        100 -
        cast(attack, foe({ currentHp: 100, maxHp: 100 }), { d20 }).stats
            .currentHp;

    // spell roll 7 doubled to 7 + 2d20, own 2d6 at rng 0.5 is 8 and 4d6 is 16
    it('doubles them like the spell roll', () => {
        expect(hpLost(20) - hpLost(19)).toBe(22 + 8);
    });
});

describe('a part with its own dice and the race modifier of the spell', () => {
    const vulnerable = spellOf([part('radiant', '2d6')], {
        resolution: { kind: 'attack' },
        raceModifiers: [{ raceId: 'orc', percent: 100 }],
    });

    const hpLost = (raceId?: string) => {
        const p = foe({ currentHp: 100, maxHp: 100 });

        return (
            100 -
            cast(
                vulnerable,
                { ...p, abilities: { ...p.abilities, raceId } },
                {
                    d20: 19,
                }
            ).stats.currentHp
        );
    };

    it('scales them like the spell roll', () => {
        expect(hpLost('orc')).toBe(2 * hpLost());
    });

    const plain = spellOf([part('radiant', '2d6')], {
        resolution: { kind: 'attack' },
    });

    const tough = () => foe({ currentHp: 100, maxHp: 100 });

    // rng 0.5 rolls 4 on each d6
    it.each([
        ['max_damage maximizes them without doubling', 'max_damage', 12],
        ['additional_damage adds its die once', 'additional_damage', 20],
    ] as const)('%s', (_name, crit, lost) => {
        expect(cast(plain, tough(), { d20: 20, crit }).change).toBe(lost);
    });

    it('the extra die of a crit is not repeated for every part', () => {
        const two = spellOf([part('radiant', '2d6'), part('cold', '2d6')], {
            resolution: { kind: 'attack' },
        });

        const r = cast(two, tough(), { d20: 20, crit: 'additional_damage' });

        expect(r.change).toBe(36);
    });
});
