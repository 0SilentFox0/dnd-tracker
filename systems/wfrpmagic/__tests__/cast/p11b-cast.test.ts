import { describe, expect, it } from 'vitest';

import grimSpells from '@/data/templates/grim-d100/spells.json';
import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { dynamicTextRef } from '@/lib/utils/battle/kit';
import { RulesetSchema } from '@/lib/utils/battle/kit';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import { WFRP_ERRORS } from '@/systems/wfrp/constants/errors';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { participantStats } from '@/systems/wfrp/rules/combat/participant';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { wfrpTestBonus } from '@/systems/wfrp/rules/percentile/test-bonus';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { caster as wfrpCaster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { magicState } from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

const RULES = RulesetSchema.parse({ ...WFRP_RULES, edition: { preset: 'canon5e' } });

const map = { cols: 40, rows: 10, background: null, opacity: 0.3 };

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 5 } },
});

const spellOf = (
    effects: unknown[],
    over: Record<string, unknown> = {},
    magic: Record<string, unknown> = { cn: 0, kind: 'miracle', overcast: null }
): CastableSpell => ({
    id: 'sp',
    name: 'Test Rite',
    level: 1,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'action',
        targeting: { kind: 'ally' },
        resolution: { kind: 'auto' },
        effects,
        raceModifiers: [],
        casting: { magic },
        ...over,
    } as unknown as SpellDefinition,
});

const cast = (
    spell: CastableSpell,
    me: BattleParticipant,
    others: BattleParticipant[],
    extra: { optionIndex?: number; roll?: number; targetIds?: string[] } = {}
) =>
    castSpell({
        rules: RULES,
        caster: me,
        spell,
        targetIds: extra.targetIds ?? others.map((o) => o.basicInfo.id),
        allParticipants: [me, ...others],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0.4,
        map,
        castTest: { roll: extra.roll ?? 5 },
        optionIndex: extra.optionIndex,
    });

const find = (r: ReturnType<typeof cast>, id: string) =>
    r.allParticipantsUpdated.find((p) => p.basicInfo.id === id) as BattleParticipant;

const hurtCharacter = (): BattleParticipant => {
    const p = makeParticipant({ id: 'a', side: ParticipantSide.ALLY, hp: 5, maxHp: 30 });

    return at(
        { ...p, basicInfo: { ...p.basicInfo, sourceType: ParticipantSourceType.CHARACTER } },
        3
    );
};

const withCondition = (p: BattleParticipant, key: 'bleeding' | 'fatigued') =>
    applyWfrpConditionTo(p, {
        key,
        levels: 1,
        round: 1,
        sourceName: dynamicTextRef('x'),
    }).participant;

const GENTLE = [
    {
        kind: 'chooseOne',
        options: [
            { kind: 'heal', amount: { spellRoll: 100 } },
            { kind: 'wfrpAilment', ailment: 'disease', op: 'cure' },
        ],
    },
];

describe('gentle-hands style chooseOne (heal or cure)', () => {
    const run = (optionIndex: number) =>
        cast(
            spellOf(GENTLE, { damageBonus: 0 }, { cn: 0, kind: 'miracle', overcast: null, scale: 'fel' }),
            at(wfrpCaster(), 0),
            [hurtCharacter()],
            { optionIndex }
        );

    it('option 0 heals and queues no cure', () => {
        const r = run(0);

        const a = find(r, 'a');


        expect(a.combatStats.currentHp).toBeGreaterThan(5);
        expect(wfrpState(a).pending?.ailments).toBeUndefined();
    });

    it('option 1 queues the cure and leaves HP alone', () => {
        const a = find(run(1), 'a');

        expect(a.combatStats.currentHp).toBe(5);
        expect(wfrpState(a).pending?.ailments).toEqual([{ kind: 'disease', op: 'cure' }]);
    });
});

describe('cradle-relief style clean bonus', () => {
    const effect = [
        {
            kind: 'wfrpCleanse',
            conditions: 'any',
            levels: 1,
            affects: 'targets',
            ifClean: { testMod: { test: '*', sl: 1 }, rounds: 1 },
        },
    ];

    const bonusOf = (ps: BattleParticipant[], id: string) =>
        wfrpTestBonus(ps, id, { skill: 'cool', characteristic: 'wp' }).sl;

    it('a target left with no condition gains the timer', () => {
        const r = cast(spellOf(effect), at(wfrpCaster(), 0), [withCondition(hurtCharacter(), 'bleeding')]);

        const a = find(r, 'a');

        expect(conditionLevel(a, 'bleeding')).toBe(0);
        expect(bonusOf(r.allParticipantsUpdated, 'a')).toBe(1);
    });

    it('a target left with a condition gains nothing', () => {
        const two = withCondition(withCondition(hurtCharacter(), 'bleeding'), 'fatigued');

        const r = cast(spellOf(effect), at(wfrpCaster(), 0), [two]);

        const a = find(r, 'a');

        expect(
            ['bleeding', 'fatigued'].filter((k) => conditionLevel(a, k as 'bleeding') > 0)
        ).toHaveLength(1);
        expect(bonusOf(r.allParticipantsUpdated, 'a')).toBe(0);
    });
});

describe('loaded-fate style Fortune gate', () => {
    const loaded = () =>
        spellOf([{ kind: 'wfrpFortune', pool: 'fortune', gain: 1, perSl: 2, onlyAtZero: true }], {
            targeting: { kind: 'self' },
        });

    const me = (fortune: number) => withWfrpState(at(wfrpCaster(), 0), { fortune });

    it('refuses while Fortune is above 0', () => {
        expect(() => cast(loaded(), me(1), [], { targetIds: ['c'] })).toThrow(
            WFRP_ERRORS.FORTUNE_NOT_ZERO
        );
    });

    it('casts at 0 and grants Fortune', () => {
        const r = cast(loaded(), me(0), [], { targetIds: ['c'] });

        expect(r.success).toBe(true);
        expect(wfrpState(find(r, 'c')).fortune).toBe(2);
    });
});

describe('quick-mould style armour wear', () => {
    const wear = [{ kind: 'wfrpArmourWear', amount: 1, material: 'soft', location: 'random' }];

    const armoured = (metal: boolean): BattleParticipant => {
        const p = hurtCharacter();

        const ap = { head: 0, arm: 0, body: 2, leg: 0 };

        return {
            ...p,
            abilities: {
                ...p.abilities,
                ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS, {
                    ap,
                    ...(metal && { metalAp: ap }),
                }),
            },
        };
    };

    const run = (target: BattleParticipant) =>
        cast(
            spellOf(wear, { targeting: { kind: 'enemy' } }, { cn: 0, kind: 'petty', overcast: null }),
            at(wfrpCaster(), 0),
            [target]
        );

    it('wears 1 AP on the one soft-armoured location', () => {
        const a = find(run(armoured(false)), 'a');

        expect(participantStats(a)?.armourDamage).toEqual({ body: 1 });
    });

    it('does nothing to metal armour or no armour', () => {
        expect(participantStats(find(run(armoured(true)), 'a'))?.armourDamage).toBeUndefined();
        expect(participantStats(find(run(hurtCharacter()), 'a'))?.armourDamage).toBeUndefined();
    });
});

describe('Grim row data through the cast', () => {
    const rowOf = (slug: string) => {
        const row = (grimSpells as Record<string, unknown>[]).find((r) => r.slug === slug)!;

        const { casting, targeting, dice, damageBonus, spellEffects } = row as Record<string, unknown>;

        return spellOf(
            spellEffects as unknown[],
            { targeting, dice, damageBonus },
            (casting as { magic: Record<string, unknown> }).magic
        );
    };

    it('soul-draw banks 1 SL of channelling per 2 Wounds dealt', () => {
        const enemy: BattleParticipant = {
            ...at(makeParticipant({ id: 'e', side: ParticipantSide.ENEMY, hp: 40, maxHp: 40 }), 1),
            abilities: { ...wfrpCaster().abilities },
        };

        const r = cast(rowOf('soul-draw'), at(wfrpCaster({ base: { int: 90, wp: 90 } }), 0), [enemy], { roll: 5 });

        const dealt = 40 - find(r, 'e').combatStats.currentHp;

        expect(dealt).toBeGreaterThan(1);
        expect(magicState(find(r, 'c')).channelledSl).toBe(Math.min(10, Math.floor(dealt / 2)));
    });

    it('spellward-shout freezes the aura range (FB x 3 ft) on the caster', () => {
        const r = cast(rowOf('spellward-shout'), at(wfrpCaster(), 0), [], { targetIds: ['c'] });

        const shouter = find(r, 'c');

        const effects =
            shouter.battleData.activeEffects?.flatMap((e) => e.granted?.abilities ?? []).flatMap((a) => a.effects) ?? [];

        const mod = effects.find((e) => (e as { kind: string }).kind === 'wfrpCastMod') as
            | { rangeFt?: unknown; target?: unknown }
            | undefined;

        expect(mod?.rangeFt).toBe(9);
        expect(mod?.target).toBeUndefined();
    });
});

