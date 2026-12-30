import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import {
    context,
    goblin,
    hero,
} from '@/lib/server/battles/__tests__/mutations/fixtures';
import { mapTerrainMutation } from '@/lib/server/battles/mutations/map-terrain/map-terrain-mutation';
import { matchesDamageType } from '@/lib/utils/battle/resistance/match';
import {
    damageTypesOf,
    isPhysicalType,
} from '@/lib/utils/rules/systems/damage-types';
import { skillKeySchema } from '@/lib/utils/rules/systems/skill-key-schema';
import {
    isSkillKey,
    skillAbilityOf,
} from '@/lib/utils/rules/systems/skill-keys';
import enGameTerms from '@/messages/en/gameTerms.json';
import ukGameTerms from '@/messages/uk/gameTerms.json';

vi.mock('@/lib/utils/rules/systems/meta', async (orig) => {
    const { withD6poolVocab } = await import(
        '@/lib/__tests__/fixtures/d6pool/meta'
    );

    return withD6poolVocab(await orig());
});

const d20 = { key: 'dnd5e' };

const wfrp = { key: 'wfrp' };

const d6 = { key: 'd6pool' };

const TYPES = [
    'fire',
    'cold',
    'lightning',
    'acid',
    'poison',
    'necrotic',
    'radiant',
    'thunder',
    'psychic',
    'force',
    'bludgeoning',
    'piercing',
    'slashing',
    'bleed',
];

const textOf = (messages: object, label: string) =>
    label
        .split('.')
        .slice(1)
        .reduce<unknown>(
            (node, key) => (node as Record<string, unknown>)?.[key],
            messages
        );

describe('damage types of a system', () => {
    it.each([d20, wfrp])('$key: the fourteen ids in their order', (system) => {
        expect(damageTypesOf(system).map((t) => t.id)).toEqual(TYPES);
    });

    it.each([d20, wfrp])('$key: every label is translated', (system) => {
        for (const { label } of damageTypesOf(system)) {
            expect(textOf(ukGameTerms, label), label).toEqual(
                expect.any(String)
            );
            expect(textOf(enGameTerms, label), label).toEqual(
                expect.any(String)
            );
        }
    });

    it('the physical family', () => {
        expect(TYPES.filter((id) => isPhysicalType(d20, id))).toEqual([
            'bludgeoning',
            'piercing',
            'slashing',
        ]);
        expect(isPhysicalType(undefined, 'physical')).toBe(true);
    });

    it('a resistance to physical cuts slashing, not fire', () => {
        expect(matchesDamageType('physical', 'slashing', false, d20)).toBe(
            true
        );
        expect(matchesDamageType('physical', 'fire', false, d20)).toBe(false);
    });

    it('a base reads its own list', () => {
        expect(damageTypesOf(d6).map((t) => t.id)).toEqual([
            'fire',
            'slashing',
        ]);
    });
});

describe('skills of a system', () => {
    it('a base does not see the skills of another', () => {
        expect(skillAbilityOf(d6, 'acrobatics')).toBeUndefined();
    });

    it('the same id rolls the ability of its system', () => {
        expect(skillAbilityOf(d20, 'stealth')).toBe('dexterity');
        expect(skillAbilityOf(d6, 'stealth')).toBe('intelligence');
    });

    it('an open key passes by the pattern', () => {
        expect(skillKeySchema.safeParse('lore:smithing').success).toBe(true);
        expect(skillKeySchema.safeParse('stealth').success).toBe(true);
        expect(skillKeySchema.safeParse('lore:').success).toBe(false);
        expect(isSkillKey('lore:')).toBe(false);
    });
});

describe('a hazard of the map', () => {
    const paint = (key: string, type: string) => {
        const base = context({ participants: [hero, goblin], isDM: true });

        return mapTerrainMutation(
            {
                ...base,
                meta: {
                    ...base.meta,
                    rules: { ...base.meta.rules, system: { key } },
                    map: {
                        cols: 10,
                        rows: 5,
                        background: null,
                        opacity: 0.3,
                    },
                },
            },
            {
                cells: ['4:4'],
                terrain: { kind: 'hazard', damage: { dice: '1d6', type } },
            }
        );
    };

    const refused = expect.objectContaining({ name: 'BattleRuleError' });

    it('takes only a type of the campaign', () => {
        expect(() => paint('dnd5e', 'banana')).toThrowError(refused);
        expect(() => paint('d6pool', 'cold')).toThrowError(refused);
        expect(() => paint('d6pool', 'fire')).not.toThrow();
    });
});
