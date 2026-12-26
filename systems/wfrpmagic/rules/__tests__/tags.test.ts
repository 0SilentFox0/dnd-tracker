import { describe, expect, it } from 'vitest';

import { caster } from './fixtures';

import spells from '@/data/templates/grim-d100/spells.json';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { matchesTargetFilter } from '@/lib/utils/battle/spell/target-filter';
import { mulberry32 } from '@/lib/utils/common/rng';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import type { SpellPowerSource } from '@/lib/utils/rules/systems/types';
import type { SpellMagic } from '@/lib/utils/spells/model/schema';
import { SpellMagicSchema } from '@/lib/utils/spells/model/schema';
import { conditionLevel } from '@/systems/wfrp/rules/conditions/levels';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { ACTION_SLOT } from '@/systems/wfrp/rules/slots';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { targetHasTag } from '@/systems/wfrp/rules/traits/creature';
import { WFRP_MAGIC } from '@/systems/wfrpmagic/rules';
import { wfrpLoreAttribute } from '@/systems/wfrpmagic/rules/attribute/attribute';
import type { BattleParticipant } from '@/types/battle';

const canon = RulesetSchema.parse({
    ...WFRP_RULES,
    edition: { preset: 'canon5e' },
});

const creature = (
    id: string,
    over: {
        traits?: string[];
        race?: string;
        creatureType?: string;
        character?: boolean;
        size?: string;
    } = {}
): BattleParticipant => {
    const p = makeParticipant({
        id,
        hp: 30,
        maxHp: 30,
        abilities: [
            ...(over.traits ?? []).map((t) =>
                trait([{ kind: 'wfrpCreature', trait: t }])
            ),
        ],
    });

    const base = caster().abilities.system as unknown as {
        key: string;
        data: { stats: object };
    };

    const system = over.size
        ? {
              ...base,
              data: { ...base.data, stats: { ...base.data.stats, size: over.size } },
          }
        : p.abilities.system;

    return {
        ...p,
        basicInfo: {
            ...p.basicInfo,
            sourceType: over.character ? 'character' : 'unit',
        },
        abilities: {
            ...p.abilities,
            system,
            race: over.race,
            creatureType: over.creatureType,
        },
    } as BattleParticipant;
};

describe('targetHasTag', () => {
    it('reads creature traits', () => {
        expect(
            targetHasTag(creature('f', { traits: ['daemonic'] }), 'daemonic')
        ).toBe(true);
        expect(
            targetHasTag(creature('s', { traits: ['undead'] }), 'undead')
        ).toBe(true);
        expect(targetHasTag(creature('x'), 'undead')).toBe(false);
    });

    it('falls back to race or creature type for non-characters only', () => {
        expect(targetHasTag(creature('o', { race: 'Orc' }), 'orc')).toBe(true);
        expect(
            targetHasTag(
                creature('h', { race: 'Undead Hunter', character: true }),
                'undead'
            )
        ).toBe(false);
    });
});

const pyre = (
    spells as { slug: string; casting: { magic: SpellMagic } }[]
).find((s) => s.slug === 'spirit-pyre')?.casting.magic as SpellMagic;

const spell = (magic: SpellMagic): SpellPowerSource => ({
    name: 'Pyre',
    definition: {
        casting: { magic },
        effects: [{ kind: 'dealDamage', damageType: 'magic' }],
    },
});

const soak = (victim: BattleParticipant, magic: SpellMagic, sl = 3) =>
    WFRP_MAGIC.soakSpellDamage?.({
        caster: caster(),
        target: victim,
        amount: 5,
        spell: spell(magic),
        castDetails: ACTION_SLOT.write({
            cast: { sl, roll: 50 } as never,
        }),
        rules: canon,
        rng: mulberry32(7),
    });

describe('tagged spell damage (spirit-pyre)', () => {
    it('is schema-valid', () => {
        expect(SpellMagicSchema.safeParse(pyre).success).toBe(true);
    });

    it('everyone takes the dice damage ignoring TB and AP', () => {
        expect(soak(creature('h', { race: 'Human' }), pyre)?.amount).toBe(5);
    });

    it('an orc takes +SL Wounds, a human does not', () => {
        expect(soak(creature('o', { race: 'Orc' }), pyre)?.amount).toBe(8);
    });

    it('only/except drop untagged and excluded targets', () => {
        const only = { ...pyre, tagged: { only: ['undead'] } };

        expect(soak(creature('h'), only)?.amount).toBe(0);
        expect(
            soak(creature('u', { traits: ['undead'] }), only)?.amount
        ).toBe(5);

        const except = { ...pyre, tagged: { except: ['undead'] } };

        expect(
            soak(creature('u', { traits: ['undead'] }), except)?.amount
        ).toBe(0);
    });

    it('ablaze lands on daemons and the undead only', () => {
        const ps = [
            creature('f', { traits: ['daemonic'] }),
            creature('h', { race: 'Human' }),
        ];

        const r = wfrpLoreAttribute(
            ps,
            ['f', 'h'],
            pyre,
            1,
            canon,
            { sl: 2, casterId: 'c' }
        );

        const burning = (id: string) =>
            JSON.stringify(
                r.participants.find((p) => p.basicInfo.id === id)?.battleData
            ).includes('ablaze');

        expect(burning('f')).toBe(true);
        expect(burning('h')).toBe(false);
    });
});

describe('attribute levels from a cast formula', () => {
    const blind = (
        spells as { slug: string; casting: { magic: SpellMagic } }[]
    ).find((s) => s.slug === 'blinding-standard')?.casting.magic;

    it('the blinding-standard row carries the formula', () => {
        expect(SpellMagicSchema.safeParse(blind).success).toBe(true);
        expect(JSON.stringify(blind)).toContain('1+floor(sl/2)');
    });

    const levelsAt = (sl: number) => {
        const magic: SpellMagic = {
            cn: 0,
            kind: 'miracle',
            overcast: null,
            attribute: {
                condition: 'bleeding',
                levels: { cast: '1+floor(sl/2)' },
            },
        };

        const r = wfrpLoreAttribute([caster(), creature('t')], ['t'], magic, 1, canon, {
            sl,
            casterId: 'c',
        });

        const t = r.participants.find((p) => p.basicInfo.id === 't');

        return t && conditionLevel(t, 'bleeding');
    };

    it('SL 4 gives 3 levels, SL 14 clamps to 6', () => {
        expect(levelsAt(4)).toBe(3);
        expect(levelsAt(14)).toBe(6);
    });
});

describe('target size below the caster (gentle-beast)', () => {
    const filter = { sizes: { max: 'belowCaster' as const } };

    const level = { spellLevel: 1 };

    it('a Small beast passes for an Average caster, an Average one does not', () => {
        const c = caster();

        expect(
            matchesTargetFilter(creature('b', { size: 'small' }), filter, level, canon, {
                caster: c,
            })
        ).toBe(true);
        expect(
            matchesTargetFilter(creature('b'), filter, level, canon, { caster: c })
        ).toBe(false);
    });
});
