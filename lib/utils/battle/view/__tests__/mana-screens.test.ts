import { describe, expect, it } from 'vitest';

import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { spellSlotCostLabel } from '@/lib/utils/battle/flows';
import { withMagicLayer } from '@/lib/utils/battle/spell/pay/build';
import { MANA_KEY } from '@/lib/utils/battle/spell/pay/keys';
import { payOptions } from '@/lib/utils/battle/spell/pay/reader';
import { castResourceOf } from '@/lib/utils/battle/spell/pay/resource';
import { canCastAnySpell } from '@/lib/utils/battle/view/dock/hero';
import { testFailLine } from '@/lib/utils/battle/view/magic';
import { quickCast } from '@/lib/utils/battle/view/quick-cast';
import {
    fictionalHero,
    layerExample,
    layerFields,
    weightExamples,
} from '@/lib/utils/rules/magic-layers/cards';
import { magicLayerConflicts } from '@/lib/utils/rules/magic-layers/conflicts';
import { MAGIC_LAYERS_DEFAULTS } from '@/lib/utils/rules/magic-layers/defaults';
import {
    PAY_CARDS,
    payCardsOf,
} from '@/lib/utils/rules/magic-layers/payment';
import type { MagicLayersRules } from '@/lib/utils/rules/magic-layers/schema';
import { missingRestEvents } from '@/lib/utils/rules/rest-kinds';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';
import { ruleSystemOf } from '@/lib/utils/rules/systems';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { caster as wfrpCaster } from '@/systems/wfrpmagic/rules/__tests__/fixtures';
import type { BattleParticipant } from '@/types/battle';
import type { BookSpell } from '@/types/content/spells';

const rulesWith = (
    patch: Partial<MagicLayersRules> = {},
    testFail: MagicLayersRules['weight']['testFail'] = 'half'
): Ruleset => ({
    ...WFRP_RULES,
    magicLayers: {
        ...MAGIC_LAYERS_DEFAULTS,
        payment: 'mana',
        ...patch,
        weight: { ...MAGIC_LAYERS_DEFAULTS.weight, testFail },
    },
    outOfCombat: { ...WFRP_RULES.outOfCombat, persistResources: true },
});

const spell = {
    id: 'sp',
    name: 'Bolt',
    level: 1,
    casting: { magic: { cn: 6, kind: 'arcane', overcast: null } },
} as unknown as BookSpell;

function hero(rules: Ruleset, int = 40): BattleParticipant {
    const base = wfrpCaster({ base: { int, wp: 40 } });

    return withMagicLayer(
        {
            ...base,
            spellcasting: {
                ...base.spellcasting,
                knownSpells: ['sp'],
                slotSpells: ['sp'],
            },
        },
        { rules, stored: {}, levels: { sp: 1 }, weights: { sp: 6 } }
    );
}

const spent = (p: BattleParticipant, used: number): BattleParticipant => ({
    ...p,
    battleData: {
        ...p.battleData,
        abilityUsage: { [MANA_KEY]: { battle: used, round: 0, turn: 0 } },
    },
});

describe('quick card of a spell', () => {
    const rules = rulesWith();

    it('is dead and says why when mana is short', () => {
        const card = quickCast(spent(hero(rules), 20), spell, rules);

        expect(card.affordable).toBe(false);
        expect(card.reason).toMatchObject({
            message: 'battleWizards.spell.pay.notEnough',
        });
    });

    it('is live with enough mana', () => {
        const card = quickCast(hero(rules), spell, rules);

        expect(card.affordable).toBe(true);
        expect(card.reason).toBeUndefined();
    });

    const granted = (p: BattleParticipant): BattleParticipant => ({
        ...p,
        spellcasting: {
            ...p.spellcasting,
            slotSpells: [],
            grants: [{ spellId: 'sp', via: 'grant' } as never],
        },
    });

    it('is live when an item pays and the reserve is empty', () => {
        const caster = granted(spent(hero(rules), 24));

        const card = quickCast(caster, spell, rules);

        expect(card.affordable).toBe(true);
        expect(card.reason).toBeUndefined();
    });

    it('is live for a d20 wand while no copy is prepared', () => {
        const copies = parseRules({
            system: { key: 'dnd5e' },
            magicLayers: { ...MAGIC_LAYERS_DEFAULTS, payment: 'copies' },
        });

        const fireball = { id: 'sp', name: 'Fireball', level: 3 } as BookSpell;

        const marked = withMagicLayer(fictionalHero('Мая'), {
            rules: copies,
            stored: {},
        });

        expect(quickCast(marked, fireball, copies).affordable).toBe(false);
        expect(quickCast(granted(marked), fireball, copies)).toMatchObject({
            affordable: true,
            reason: undefined,
        });
    });

    it('is live for an inline grant tile', () => {
        const tile = {
            id: 'g1',
            grantKey: 'g1',
            name: 'Tile',
            level: 0,
        } as BookSpell;

        const caster = spent(hero(rules), 24);

        expect(quickCast(caster, tile, rules).affordable).toBe(true);
        expect(canCastAnySpell(caster, [tile], rules)).toBe(true);
    });

    it('default rules keep the very same hero and resource', () => {
        const plain = parseRules({ system: { key: 'dnd5e' } });

        const mage = fictionalHero('Мая');

        expect(withMagicLayer(mage, { rules: plain, stored: {} })).toBe(mage);
        expect(castResourceOf(plain, mage, null)).toBe(
            ruleSystemOf(plain).magic.resource
        );
    });

    it('a hero without a mark is left as before', () => {
        const card = quickCast(makeParticipant({ id: 'p' }), spell, rules);

        expect(card.reason).toBeUndefined();
        expect(card.affordable).toBe(true);
    });
});

describe('texts of a weighed price', () => {
    it('the pay option names the weight', () => {
        const rules = rulesWith();

        expect(payOptions(rules, hero(rules), spell)[0]?.label).toMatchObject({
            message: 'battleWizards.spell.pay.manaWeighed',
            params: {
                weight: { message: 'wfrpMagic.spellWeight' },
                amount: 6,
                cost: 6,
                left: 18,
            },
        });
    });

    it.each([
        ['half', 3],
        ['full', 6],
    ] as const)('a failed test taking %s costs %i', (testFail, cost) => {
        const rules = rulesWith({}, testFail);

        expect(testFailLine(rules, hero(rules), spell, undefined)).toMatchObject(
            {
                message: 'battleWizards.spell.pay.failCost',
                params: { price: { params: { cost } } },
            }
        );
    });

    it('says nothing when a failure is free', () => {
        const rules = rulesWith({}, 'none');

        expect(testFailLine(rules, hero(rules), spell, undefined)).toBe(
            undefined
        );
    });

    it('a level 0 spell keeps its price caption', () => {
        const fallback = {
            free: false,
            universal: false,
            paid: 'price',
            weighed: true,
        };

        const cantrip = { ...spell, level: 0 };

        expect(spellSlotCostLabel(cantrip, fallback)).toBe('price');
        expect(
            spellSlotCostLabel(cantrip, { ...fallback, weighed: false })
        ).toBeNull();
    });
});

describe('rules screen of a base with weights', () => {
    it('offers two cards there and all of them elsewhere', () => {
        expect(payCardsOf(true)).toEqual(['system', 'mana']);
        expect(payCardsOf(false)).toBe(PAY_CARDS);
        expect(layerFields(MAGIC_LAYERS_DEFAULTS).mana).toBe(false);
    });

    it('prices the example weights 4, 6 and 12', () => {
        expect(weightExamples(rulesWith())).toEqual([
            { weight: 4, price: 4 },
            { weight: 6, price: 6 },
            { weight: 12, price: 12 },
        ]);
    });

    it('the example caster has mana to spend', () => {
        const { summary, cast } = layerExample(
            rulesWith(),
            fictionalHero('Мая'),
            'Мана'
        );

        expect(summary.values.amount).toBe(6);
        expect(summary.values.max).toBeGreaterThan(0);
        expect(summary.values.price).toBe(6);
        expect(cast).toBeDefined();
    });

    it('warns about no slot table only where prices follow levels', () => {
        const facts = { abilities: [], hasTable: false, lowestMaxHp: 1 };

        expect(
            magicLayerConflicts(rulesWith({ shortfall: 'health' }), facts)
        ).toEqual([]);
    });

    it('names the rests a scale cannot recover on', () => {
        expect(missingRestEvents(rulesWith())).toEqual(['shortRest']);
        expect(
            missingRestEvents(parseRules({ system: { key: 'dnd5e' } }))
        ).toEqual([]);
    });
});
