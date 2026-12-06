import { describe, expect, it } from 'vitest';

import spells from '@/data/templates/grim-d100/spells.json';
import { ParticipantSide, ParticipantSourceType } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { RulesetSchema } from '@/lib/utils/battle/kit';
import { dynamicTextRef } from '@/lib/utils/battle/kit';
import { castSpell } from '@/lib/utils/battle/spell';
import { fireTrigger } from '@/lib/utils/battle/spell/zone-fire';
import { zoneTurnStart } from '@/lib/utils/battle/spell/zone-triggers';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import type { SpellDefinition, ZoneTrigger } from '@/lib/utils/spells/model/schema';
import { applyWfrpConditionTo } from '@/systems/wfrp/rules/conditions/apply';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { wfrpNauseaTurnEnd } from '@/systems/wfrp/rules/conditions/nausea';
import { wfrpSpellRulesTurnStart } from '@/systems/wfrp/rules/conditions/spell-rules';
import { caster as wfrpCaster } from '@/systems/wfrp/rules/magic/__tests__/fixtures';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { wfrpState, withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';

const RULES = RulesetSchema.parse({ ...WFRP_RULES, edition: { preset: 'canon5e' } });

const map = { cols: 40, rows: 10, background: null, opacity: 0.3 };

const PASS = () => 0.0;

const FAIL = () => 0.99;

type Row = {
    slug: string;
    casting: unknown;
    targeting: { zone?: Record<string, ZoneTrigger> } & Record<string, unknown>;
    spellEffects: unknown[];
    dice: number;
};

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
            dice: r.dice,
            cost: 'action',
            targeting: r.targeting,
            resolution: { kind: 'auto' },
            effects: r.spellEffects,
            raceModifiers: [],
            casting: r.casting,
        } as unknown as SpellDefinition,
    };
};

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 5 } },
});

const unit = (
    id: string,
    side: ParticipantSide,
    x: number,
    over: { traits?: string[]; race?: string; hp?: number } = {}
): BattleParticipant => {
    const p = makeParticipant({
        id,
        side,
        hp: over.hp ?? 10,
        maxHp: 30,
        abilities: (over.traits ?? []).map((t) =>
            trait([{ kind: 'wfrpCreature', trait: t }])
        ),
    });

    return at(
        {
            ...p,
            basicInfo: { ...p.basicInfo, sourceType: ParticipantSourceType.UNIT },
            abilities: { ...p.abilities, race: over.race },
        } as BattleParticipant,
        x
    );
};

const mage = () => wfrpCaster({ base: { int: 70 } });

const casted = (slug: string, others: BattleParticipant[]) =>
    castSpell({
        rules: RULES,
        caster: at(mage(), 0),
        spell: castable(slug),
        targetIds: ['c'],
        allParticipants: [at(mage(), 0), ...others],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0.4,
        map,
        castTest: { roll: 5 },
    });

const startTurn = (
    ps: BattleParticipant[],
    id: string,
    rng: () => number
): BattleParticipant[] =>
    zoneTurnStart(map, ps, id, { round: 2, rng, rules: RULES }).participants;

const get = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

describe('soil-vigour: anchored heal aura', () => {
    const ally = (id: string, x: number, traits?: string[]) =>
        unit(id, ParticipantSide.ALLY, x, { traits });

    it('heals an ally in the radius by WPB and skips undead and the far', () => {
        const r = casted('soil-vigour', [
            ally('near', 2),
            ally('dead', 2, ['undead']),
            ally('far', 20),
        ]);

        const ps = r.allParticipantsUpdated;

        expect(get(startTurn(ps, 'near', FAIL), 'near').combatStats.currentHp).toBe(14);
        expect(get(startTurn(ps, 'dead', FAIL), 'dead').combatStats.currentHp).toBe(10);
        expect(get(startTurn(ps, 'far', FAIL), 'far').combatStats.currentHp).toBe(10);
    });
});

describe('scale-mirage: engaged aura', () => {
    const foe = (x: number) => unit('foe', ParticipantSide.ENEMY, x);

    it('an engaged enemy that fails Endurance is blinded', () => {
        const ps = casted('scale-mirage', [foe(1)]).allParticipantsUpdated;

        expect(conditionLevel(get(startTurn(ps, 'foe', FAIL), 'foe'), 'blinded')).toBe(1);
    });

    it('a passed test or a distant enemy is untouched', () => {
        const near = casted('scale-mirage', [foe(1)]).allParticipantsUpdated;

        expect(conditionLevel(get(startTurn(near, 'foe', PASS), 'foe'), 'blinded')).toBe(0);

        const far = casted('scale-mirage', [foe(6)]).allParticipantsUpdated;

        expect(conditionLevel(get(startTurn(far, 'foe', FAIL), 'foe'), 'blinded')).toBe(0);
    });
});

describe('briar-thicket: entry test and hold strength', () => {
    const trigger = (row('briar-thicket').targeting.zone as Record<string, ZoneTrigger>).onEnter;

    const src = {
        casterId: 'c',
        spellId: 'briar',
        spellName: 'Briar',
        side: 'enemies' as const,
        hitKey: 'z',
    };

    const fire = (rng: () => number) =>
        fireTrigger(
            [at(mage(), 0), unit('foe', ParticipantSide.ENEMY, 1)],
            src,
            trigger,
            'onEnter',
            'foe',
            { round: 1, rng, rules: RULES }
        ).participants.find((p) => p.basicInfo.id === 'foe') as BattleParticipant;

    it('a failed Athletics test bleeds and entangles with the caster WP', () => {
        const foe = fire(FAIL);

        expect(conditionLevel(foe, 'bleeding')).toBe(1);
        expect(conditionLevel(foe, 'entangled')).toBe(1);
        expect(wfrpState(foe).entangledStrength).toBe(40);
    });

    it('a passed test does nothing', () => {
        const foe = fire(PASS);

        expect(conditionLevel(foe, 'bleeding')).toBe(0);
        expect(conditionLevel(foe, 'entangled')).toBe(0);
    });
});

describe('plague-mist and nausea', () => {
    const foe = (over: { traits?: string[]; race?: string } = {}) =>
        unit('foe', ParticipantSide.ENEMY, 1, over);

    const nauseaOf = (f: BattleParticipant) =>
        conditionLevel(
            get(startTurn(casted('plague-mist', [f]).allParticipantsUpdated, 'foe', FAIL), 'foe'),
            'nausea'
        );

    it('a failed Hard Endurance test gives nausea', () => {
        expect(nauseaOf(foe())).toBe(1);
    });

    it('Nurgle followers and the undead are immune', () => {
        expect(nauseaOf(foe({ race: 'Nurgle' }))).toBe(0);
        expect(nauseaOf(foe({ traits: ['undead'] }))).toBe(0);
    });

    const nauseous = (state: Parameters<typeof withWfrpState>[1]) =>
        withWfrpState(
            applyWfrpConditionTo(unit('n', ParticipantSide.ENEMY, 1), {
                key: 'nausea',
                round: 1,
                sourceName: dynamicTextRef('x'),
            }).participant,
            state
        );

    const endTurn = (p: BattleParticipant, rng: () => number) =>
        get(
            wfrpNauseaTurnEnd({ participants: [p], id: 'n', round: 2, rng, rules: RULES })
                .participants,
            'n'
        );

    it('an attack then a failed test adds a Stunned', () => {
        expect(conditionLevel(endTurn(nauseous({ lastHand: 'main' }), FAIL), 'stunned')).toBe(1);
        expect(conditionLevel(endTurn(nauseous({ moveMode: 'run' }), FAIL), 'stunned')).toBe(1);
    });

    it('a passed test, or a quiet turn, adds nothing', () => {
        expect(conditionLevel(endTurn(nauseous({ lastHand: 'main' }), PASS), 'stunned')).toBe(0);
        expect(conditionLevel(endTurn(nauseous({}), FAIL), 'stunned')).toBe(0);
    });
});

describe('honeyed-surrender: spellbound carrier', () => {
    it('a failed round test skips the turn and spellbound costs nothing', () => {
        const foe = unit('foe', ParticipantSide.ENEMY, 1);

        const r = castSpell({
            rules: RULES,
            caster: at(mage(), 0),
            spell: castable('honeyed-surrender'),
            targetIds: ['foe'],
            allParticipants: [at(mage(), 0), foe],
            currentRound: 1,
            battleId: 'b',
            diceRolls: [],
            rng: () => 0.4,
            map,
            castTest: { roll: 5 },
        });

        const held = get(r.allParticipantsUpdated, 'foe');

        expect(conditionLevel(held, 'spellbound')).toBe(1);
        expect(conditionLevel(held, 'stunned')).toBe(0);

        const out = wfrpSpellRulesTurnStart({
            participants: r.allParticipantsUpdated,
            id: 'foe',
            round: 2,
            rng: FAIL,
            rules: RULES,
        });

        expect(out.skipTurn).toBe(true);
    });
});
