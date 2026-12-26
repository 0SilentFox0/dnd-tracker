import { describe, expect, it } from 'vitest';

import spells from '@/data/templates/grim-d100/spells.json';
import {
    CombatStatus,
    ParticipantSide,
    ParticipantSourceType,
} from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { RulesetSchema } from '@/lib/utils/battle/kit';
import { castSpell } from '@/lib/utils/battle/spell';
import { dismissExpiredSummons } from '@/lib/utils/battle/summon/dismiss';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellDefinition } from '@/lib/utils/spells/model/schema';
import { wfrpResistTest } from '@/systems/wfrp/rules/percentile/resist-test';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { caster as wfrpCaster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { applyWfrpSlay } from '@/systems/wfrpmagic/rules/attribute/slay';
import type { BattleParticipant } from '@/types/battle';

const RULES = RulesetSchema.parse({ ...WFRP_RULES, edition: { preset: 'canon5e' } });

const map = { cols: 40, rows: 10, background: null, opacity: 0.3 };

const PASS = () => 0.0;

const FAIL = () => 0.99;

type Row = Record<string, unknown> & { slug: string; targeting: unknown };

const row = (slug: string) =>
    (spells as unknown as Row[]).find((s) => s.slug === slug) as Row;

const castable = (slug: string): CastableSpell => {
    const r = row(slug);

    return {
        id: slug,
        name: slug,
        level: 1,
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting: r.targeting,
            resolution: r.resolution ?? { kind: 'auto' },
            effects: r.spellEffects,
            raceModifiers: [],
            casting: r.casting,
        } as unknown as SpellDefinition,
    };
};

const foe = (id: string, hp: number, traits: string[] = []): BattleParticipant => {
    const p = makeParticipant({
        id,
        side: ParticipantSide.ENEMY,
        hp,
        maxHp: 30,
        abilities: traits.map((t) => trait([{ kind: 'wfrpCreature', trait: t }])),
    });

    return {
        ...p,
        basicInfo: { ...p.basicInfo, sourceType: ParticipantSourceType.UNIT },
        battleData: { ...p.battleData, position: { x: 1, y: 5 } },
    } as BattleParticipant;
};

const mage = (): BattleParticipant => {
    const m = wfrpCaster({ base: { int: 70, wp: 60 } });

    return { ...m, battleData: { ...m.battleData, position: { x: 0, y: 5 } } };
};

const cast = (slug: string, target: BattleParticipant, rng: () => number, optionIndex?: number, roll = 5) =>
    castSpell({
        rules: RULES,
        caster: mage(),
        spell: castable(slug),
        targetIds: [target.basicInfo.id],
        allParticipants: [mage(), target],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng,
        map,
        castTest: { roll },
        optionIndex,
    });

const get = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

describe('mercy-stroke', () => {
    it('kills a target at 0 Wounds', () => {
        const ps = cast('mercy-stroke', foe('t', 0), FAIL).allParticipantsUpdated;

        expect(get(ps, 't').combatStats.status).toBe(CombatStatus.DEAD);
    });

    it('leaves a target above 0 Wounds alone', () => {
        const ps = cast('mercy-stroke', foe('t', 5), FAIL).allParticipantsUpdated;

        expect(get(ps, 't').combatStats.status).not.toBe(CombatStatus.DEAD);
        expect(get(ps, 't').combatStats.currentHp).toBe(5);
    });
});

describe('mercy-stroke death path', () => {
    it('settles the kill through the status-change consequences and the slain summoner takes its summons along', () => {
        const summoner = foe('s', 0);

        const minion = {
            ...foe('m', 10),
            battleData: {
                ...foe('m', 10).battleData,
                summonLife: { casterId: 's' },
            },
        } as BattleParticipant;

        const slain = applyWfrpSlay(
            [summoner, minion],
            row('mercy-stroke').spellEffects as { kind: string }[],
            ['s'],
            RULES
        );

        expect(get(slain.participants, 's').combatStats.status).toBe(
            CombatStatus.DEAD
        );

        const after = dismissExpiredSummons(slain.participants, 1, RULES);

        expect(get(after.participants, 'm').combatStats.status).toBe(
            CombatStatus.DEAD
        );
    });
});

describe('unmake-minor-fiend', () => {
    const grants = (ps: BattleParticipant[]) =>
        get(ps, 'c').battleData.activeEffects.filter(
            (e) => !e.name.startsWith('wfrp:cond')
        ).length;

    it('a fiend that loses the opposed test is destroyed and the caster earns the chosen +10', () => {
        const before = grants([mage()]);

        const ps = cast('unmake-minor-fiend', foe('t', 20, ['daemonic']), FAIL, 2)
            .allParticipantsUpdated;

        expect(get(ps, 't').combatStats.status).toBe(CombatStatus.DEAD);
        expect(grants(ps)).toBeGreaterThan(before);
    });

    it('a fiend that wins the opposed test is untouched and nothing is granted', () => {
        const before = grants([mage()]);

        const ps = cast('unmake-minor-fiend', foe('t', 20, ['daemonic']), PASS, 2, 55)
            .allParticipantsUpdated;

        expect(get(ps, 't').combatStats.status).not.toBe(CombatStatus.DEAD);
        expect(grants(ps)).toBe(before);
    });

    it('is limited to Medium or smaller daemonic targets', () => {
        const t = row('unmake-minor-fiend').targeting as {
            filter: { tags: string[]; sizes: { max: string } };
        };

        expect(t.filter.tags).toEqual(['daemonic']);
        expect(t.filter.sizes.max).toBe('medium');
    });
});

describe('slip-grip', () => {
    const disarmed = (p: BattleParticipant) =>
        p.battleData.activeEffects.some((e) => e.effects.some((x) => x.type === 'disarmed'));

    it('a target that fails Dexterity is disarmed', () => {
        const ps = cast('slip-grip', foe('t', 20), FAIL).allParticipantsUpdated;

        expect(disarmed(get(ps, 't'))).toBe(true);
    });

    it('a target that passes keeps its weapon', () => {
        const ps = cast('slip-grip', foe('t', 20), PASS).allParticipantsUpdated;

        expect(disarmed(get(ps, 't'))).toBe(false);
    });

    it('each 2 SL of the cast costs the target 1 SL', () => {
        const slOf = (slPenaltyPer?: number, castSl = 4) => {
            const [line] = wfrpResistTest({
                target: foe('t', 20),
                caster: mage(),
                participants: [mage(), foe('t', 20)],
                test: 'dex',
                difficulty: 'challenging',
                slPenaltyPer,
                castSl,
                presetRoll: 20,
                rules: RULES,
                rng: () => 0.5,
            }).lines as unknown as { params: { sl: number } }[];

            return line.params.sl;
        };

        expect(slOf()).toBe(slOf(2) + 2);
        expect(slOf(2, 5)).toBe(slOf() - 2);
    });

});
