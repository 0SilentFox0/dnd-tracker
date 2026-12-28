import { describe, expect, it } from 'vitest';

import { API_ERRORS } from '@/lib/constants/api-errors';
import { ParticipantSide } from '@/lib/constants/battle';
import { routeNamespaces } from '@/lib/i18n/scopes/route-scopes';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import { withMagicLayer } from '@/lib/utils/battle/spell/pay/build';
import { castChoice, priceOf } from '@/lib/utils/battle/spell/pay/choice';
import { canAfford, payOptions } from '@/lib/utils/battle/spell/pay/reader';
import { manaLeft } from '@/lib/utils/battle/spell/pay/resource';
import type {
    CastableSpell,
    CastSpellParams,
} from '@/lib/utils/battle/types/spell-process';
import { magicLayerConflicts } from '@/lib/utils/rules/magic-layers/conflicts';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import { layersInForce } from '@/lib/utils/rules/magic-layers/payment';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import { restKindsOf } from '@/lib/utils/rules/rest-kinds';
import { type Ruleset, RulesetSchema } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import type {
    SpellDefinition,
    SpellMagic,
} from '@/lib/utils/spells/model/schema';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { caster as wfrpCaster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import { magicState } from '@/systems/wfrpmagic/rules/state';
import type { BattleParticipant } from '@/types/battle';

const mana = (
    patch: Partial<MagicLayersRules> = {},
    weight: Partial<MagicLayersRules['weight']> = {}
): Ruleset => ({
    ...WFRP_RULES,
    magicLayers: {
        ...MAGIC_LAYERS_DEFAULTS,
        payment: 'mana',
        ...patch,
        weight: { ...MAGIC_LAYERS_DEFAULTS.weight, ...weight },
    },
    outOfCombat: { ...WFRP_RULES.outOfCombat, persistResources: true },
});

const magicOf = (
    cn: number,
    kind: SpellMagic['kind'] = 'arcane'
): SpellMagic => ({ cn, kind, overcast: null });

const spellOf = (cn: number, over: Partial<SpellMagic> = {}): CastableSpell => ({
    id: 'sp',
    name: 'Bolt',
    level: 1,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'action',
        targeting: { kind: 'enemy' },
        resolution: { kind: 'auto' },
        effects: [],
        raceModifiers: [],
        casting: { magic: { ...magicOf(cn), ...over } },
    } as SpellDefinition,
});

const at = (p: BattleParticipant, x: number): BattleParticipant => ({
    ...p,
    battleData: { ...p.battleData, position: { x, y: 5 } },
});

function hero(
    rules: Ruleset,
    { cn = 6, int = 40, wp = 40, channelledSl = 3, hp = 20 } = {}
): BattleParticipant {
    const base = wfrpCaster({ base: { int, wp }, channelledSl });

    return withMagicLayer(
        at(
            {
                ...base,
                combatStats: { ...base.combatStats, currentHp: hp },
                spellcasting: {
                    ...base.spellcasting,
                    knownSpells: ['sp'],
                    slotSpells: ['sp'],
                },
            },
            0
        ),
        { rules, stored: {}, levels: { sp: 1 }, weights: { sp: cn } }
    );
}

const foe = () =>
    at(
        makeParticipant({ id: 'f', side: ParticipantSide.ENEMY, hp: 200 }),
        3
    );

const run = (
    rules: Ruleset,
    caster: BattleParticipant,
    cn: number,
    extra: Partial<CastSpellParams> = {}
) =>
    castSpell({
        rules,
        caster,
        spell: spellOf(cn),
        targetIds: ['f'],
        allParticipants: [caster, foe()],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0.4,
        map: { cols: 40, rows: 10, background: null, opacity: 0.3 },
        ...extra,
    });

const manaOf = (r: ReturnType<typeof castSpell>) =>
    manaLeft(r.casterUpdated)?.current;

const passed = { castTest: { roll: 12 } };

const failed = { castTest: { roll: 90 } };

describe('price by spell weight', () => {
    it.each([0, 1, 4, 6, 12, 18])('casting number %i', (cn) => {
        for (const perUnit of [0.5, 1, 1.5]) {
            const rules = mana({}, { perUnit });

            const layer = hero(rules, { cn: 4 }).spellcasting.layer!;

            const choice = castChoice(rules, spellOf(cn));

            expect(priceOf(layer, choice, 1).pay).toBe(Math.ceil(cn * perUnit));
        }
    });

    it('prayers and petty spells of the canon are free', () => {
        const weigh = ruleSystemOf(WFRP_RULES).magic.spellWeight!;

        const canon = RulesetSchema.parse({
            ...WFRP_RULES,
            edition: { preset: 'canon5e' },
        });

        for (const kind of ['petty', 'blessing', 'miracle'] as const)
            expect(
                weigh.of(
                    { level: 1, casting: { magic: magicOf(5, kind) } },
                    canon
                )
            ).toBe(0);
    });

    it.each([
        [40, 40, 24],
        [65, 78, 39],
    ])('Int %i and WP %i hold %i mana', (int, wp, max) => {
        expect(manaLeft(hero(mana(), { int, wp }))?.max).toBe(max);
    });

    it('a formula of the DM wins', () => {
        const rules = mana({
            mana: { ...MAGIC_LAYERS_DEFAULTS.mana, max: { formula: '10' } },
        });

        expect(manaLeft(hero(rules))?.max).toBe(10);
    });

    it('a hero who knows only free spells is not marked', () => {
        const p = hero(mana(), { cn: 0 });

        expect(p.spellcasting.layer).toBeUndefined();
        expect(manaLeft(p)).toBeNull();
    });

    it('the default section marks nobody', () => {
        expect(hero(mana({ payment: 'system' })).spellcasting.layer).toBe(
            undefined
        );
    });

    it('a spell without its casting is never free', () => {
        const rules = mana();

        const p = hero(rules);

        expect(payOptions(rules, p, { id: 'sp', level: 1 })).toEqual([]);
        expect(canAfford(rules, p, { id: 'sp', level: 1 })).toBe(false);
    });

    it('a weightless spell is free at any level and a level 0 one is paid', () => {
        const rules = mana();

        const p = hero(rules);

        expect(canAfford(rules, p, spellOf(0))).toBe(true);
        expect(
            payOptions(rules, p, { ...spellOf(6), level: 0 })[0]
        ).toMatchObject({ key: 'pay:0', cost: 6 });
    });
});

describe('casting with mana by weight', () => {
    it('a passed cast pays the casting number', () => {
        const rules = mana();

        expect(manaOf(run(rules, hero(rules), 6, passed))).toBe(18);
    });

    it('two casts in a row pay twice', () => {
        const rules = mana();

        const first = run(rules, hero(rules), 6, passed);

        const fresh = hero(rules);

        const again = {
            ...fresh,
            battleData: {
                ...fresh.battleData,
                abilityUsage: first.casterUpdated.battleData.abilityUsage,
            },
        };

        expect(manaOf(run(rules, again, 6, passed))).toBe(12);
    });

    it.each([
        ['half', 21],
        ['full', 18],
        ['none', 24],
    ] as const)('a failed test with %s leaves %i', (testFail, left) => {
        const rules = mana({}, { testFail });

        const r = run(rules, hero(rules), 6, failed);

        expect(r.fizzled).toBe(true);
        expect(manaOf(r)).toBe(left);
    });

    it('a critical roll short of the casting number is a failure', () => {
        const rules = mana();

        const r = run(rules, hero(rules), 9, { castTest: { roll: 44 } });

        expect(r.fizzled).toBe(true);
        expect(manaOf(r)).toBe(19);
    });

    it('a fumble pays the share of a failure', () => {
        const rules = mana();

        expect(
            manaOf(run(rules, hero(rules), 6, { castTest: { roll: 99 } }))
        ).toBe(21);
    });

    it('a countered cast pays in full, once, after a probe with the same dice', () => {
        const rules = mana();

        const p = hero(rules);

        run(rules, p, 6, passed);

        expect(
            manaOf(run(rules, p, 6, { ...passed, cancelledBy: 'x' }))
        ).toBe(18);
    });

    it('refuses before the test: no dice thrown, channelled SL kept', () => {
        const rules = mana({
            mana: { ...MAGIC_LAYERS_DEFAULTS.mana, max: { formula: '5' } },
        });

        let thrown = 0;

        const r = run(rules, hero(rules, { channelledSl: 3 }), 6, {
            rng: () => {
                thrown += 1;

                return 0.4;
            },
        });

        expect(r.success).toBe(false);
        expect(r.refusal).toMatchObject({
            error: API_ERRORS.CAST_NOT_ENOUGH,
        });
        expect(thrown).toBe(0);
        expect(magicState(r.casterUpdated).channelledSl).toBe(3);
        expect(manaOf(r)).toBe(5);
    });

    it('health pays at its own rate and halves on a failure', () => {
        const rules = mana({
            shortfall: 'health',
            mana: { ...MAGIC_LAYERS_DEFAULTS.mana, max: { formula: '1' } },
        });

        const p = hero(rules);

        const paid = (extra: Partial<CastSpellParams>) =>
            20 -
            run(rules, p, 6, { slotKey: 'hp:1', ...extra }).casterUpdated
                .combatStats.currentHp;

        expect(run(rules, p, 6, passed).success).toBe(false);
        expect(paid(passed)).toBe(3);
        expect(paid(failed)).toBe(2);
    });

    it('health that would not leave 1 HP refuses', () => {
        const rules = mana({
            shortfall: 'health',
            mana: { ...MAGIC_LAYERS_DEFAULTS.mana, max: { formula: '1' } },
        });

        const p = hero(rules, { hp: 3 });

        expect(run(rules, p, 6, { slotKey: 'hp:1' }).success).toBe(false);
    });

    it('channelling neither gives nor takes mana', () => {
        const rules = mana();

        const p = hero(rules);

        const channel = ruleSystemOf(rules).magic.tested!.channel(p, {
            rules,
            rng: () => 0.1,
        });

        expect(manaLeft(channel.participant)).toEqual(manaLeft(p));
    });
});

describe('restKindsOf', () => {
    it('gives a base without rests one long rest once mana is in play', () => {
        expect(restKindsOf(mana())).toEqual({ kinds: ['long'], shared: true });
    });

    it('gives nothing without mana, persistence or a full start', () => {
        const none = { kinds: [], shared: false };

        const empty = {
            ...MAGIC_LAYERS_DEFAULTS.recovery,
            start: 'empty' as const,
        };

        expect(restKindsOf(WFRP_RULES)).toEqual(none);
        expect(
            restKindsOf({ ...mana(), outOfCombat: WFRP_RULES.outOfCombat })
        ).toEqual({
            ...(WFRP_RULES.outOfCombat.persistResources
                ? { kinds: ['long'], shared: true }
                : none),
        });
        expect(restKindsOf(mana({ recovery: empty }))).toEqual(none);
    });

    it('keeps the rests of a base that has them', () => {
        expect(
            restKindsOf(RulesetSchema.parse({ system: { key: 'dnd5e' } }))
        ).toEqual({ kinds: ['short', 'long'], shared: false });
    });
});

describe('a payment stored from another base', () => {
    it.each(['copies', 'charges', 'health', 'none', 'scale'] as const)(
        '%s counts as the system one',
        (payment) => {
            const rules = mana({ payment });

            const p = hero(rules);

            expect(p.spellcasting.layer).toBeUndefined();
            expect(layersInForce(rules).payment).toBe('system');
            expect(rules.magicLayers.payment).toBe(payment);
            expect(run(rules, p, 6, passed).success).toBe(true);
            expect(
                magicLayerConflicts(rules, {
                    abilities: [{ name: 'A', uses: ['slots', 'bonus'] }],
                    hasTable: false,
                })
            ).toEqual([]);
        }
    );

    it('stays in force where the base can take it', () => {
        const rules = RulesetSchema.parse({ system: { key: 'dnd5e' } });

        const copies = {
            ...rules,
            magicLayers: { ...rules.magicLayers, payment: 'copies' as const },
        };

        expect(layersInForce(copies)).toBe(copies.magicLayers);
    });
});

describe('the label of the weight', () => {
    it.each([
        '[id]/battles',
        '[id]/character',
        '[id]/dm/characters',
        '[id]/dm/rules',
    ] as const)('is loaded on %s', (route) => {
        const { label } = ruleSystemOf(WFRP_RULES).magic.spellWeight!;

        expect(routeNamespaces(route, WFRP_RULES.system)).toContain(
            label.split('.')[0]
        );
    });
});
