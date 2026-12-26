import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { resolved } from '@/lib/utils/abilities/__tests__/fixtures';
import { rollInitialSaves } from '@/lib/utils/abilities/engine/core/run/initial-save';
import { byId, placed, testMap } from '@/lib/utils/battle/__tests__/fixtures/placed';
import type { CritPicker } from '@/lib/utils/battle/crit-choice/types';
import { castSpell } from '@/lib/utils/battle/spell';
import type {
    CastableSpell,
    CastSpellParams,
} from '@/lib/utils/battle/types/spell-process';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';

const rulesOf = (key: string) => parseRules(initialRules({ key }));

const DND = rulesOf('dnd5e');

type Definition = CastableSpell['definition'];

// caster (1,5), target (8,5), cover on the way
const map = (cover?: 'half' | 'threeQuarters', at = '6:5') =>
    testMap(12, 12, {
        ...(cover && { terrain: { [at]: { kind: 'feature' as const, cover } } }),
    });

const spellOf = (over: Partial<Definition>): CastableSpell => ({
    id: 'sp',
    name: 'Ray',
    level: 0,
    groupId: 'evocation',
    definition: {
        dice: 1,
        cost: 'action',
        targeting: { kind: 'enemy', range: 60 },
        resolution: { kind: 'attack' },
        effects: [
            {
                kind: 'dealDamage',
                amount: { spellRoll: 100 },
                damageType: 'fire',
            },
        ],
        raceModifiers: [],
        ...over,
    },
});

const saveSpell = (
    resolution: Partial<Extract<Definition['resolution'], { kind: 'save' }>> = {},
    over: Partial<Definition> = {}
) =>
    spellOf({
        resolution: {
            kind: 'save',
            ability: 'dexterity',
            onSuccess: 'none',
            ...resolution,
        },
        ...over,
    });

function cast(
    spell: CastableSpell,
    over: Partial<CastSpellParams> & { natural?: number } = {}
) {
    const { natural = 10, ...params } = over;

    const p = placed('c', { side: ParticipantSide.ALLY, at: { x: 1, y: 5 } });

    const caster = {
        ...p,
        spellcasting: { ...p.spellcasting, spellAttackBonus: 5 },
    };

    const base = placed('e', { at: { x: 8, y: 5 } });

    const enemy = {
        ...base,
        combatStats: { ...base.combatStats, armorClass: 12 },
    };

    const r = castSpell({
        caster,
        spell,
        targetIds: ['e'],
        allParticipants: [caster, enemy],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [4],
        dice: { count: 1, sides: 6 },
        attackRolls: [{ participantId: 'e', roll: natural }],
        saveRolls: [{ participantId: 'e', roll: natural }],
        grant: { spellId: 'sp', dc: 14, via: 'slotOrGrant' },
        rng: () => 0.5,
        rules: DND,
        ...params,
    });

    const { spellAttacks, savingThrows } = r.battleAction.actionDetails;

    return {
        ac: spellAttacks?.[0]?.ac,
        hit: spellAttacks?.[0]?.hit,
        save: savingThrows?.[0],
        hurt: byId(r.allParticipantsUpdated, 'e').combatStats.currentHp < 200,
    };
}

describe('cover against a spell attack', () => {
    it.each([
        ['none', undefined, 12],
        ['half', 'half', 14],
        ['three quarters', 'threeQuarters', 17],
    ] as const)('%s', (_name, cover, ac) => {
        expect(cast(spellOf({}), { map: map(cover) }).ac).toBe(ac);
    });

    it('decides the hit, and a reaction adds to it', () => {
        const shield = Object.assign(() => undefined, {
            react: () => ({
                reacted: ['e'],
                modifiers: {
                    e: [{ kind: 'modifyStat', stat: 'armor', flat: 5 }],
                },
            }),
        }) as unknown as CritPicker;

        const open = { map: map(), natural: 12 };

        const behind = { map: map('threeQuarters'), natural: 12 };

        expect(cast(spellOf({}), open).hit).toBe(true);
        expect(cast(spellOf({}), behind).hit).toBe(true);
        expect(cast(spellOf({}), { ...open, crit: shield }).hit).toBe(true);
        expect(cast(spellOf({}), { ...behind, crit: shield }).ac).toBe(22);
        expect(cast(spellOf({}), { ...behind, crit: shield }).hit).toBe(false);
    });

    it('not without a map, nor for a spell that ignores cover', () => {
        const piercing = spellOf({
            resolution: { kind: 'attack', ignoresCover: true },
        });

        expect(cast(spellOf({})).ac).toBe(12);
        expect(cast(piercing, { map: map('threeQuarters') }).ac).toBe(12);
    });

    it.each([
        ['homm', 12],
        ['dnd5e', 14],
    ])('by the rules of %s', (key, ac) => {
        const rules = rulesOf(key);

        const flipped = {
            ...rules,
            criticals: {
                ...rules.criticals,
                doubleDice: !rules.criticals.doubleDice,
            },
        };

        expect(cast(spellOf({}), { map: map('half'), rules }).ac).toBe(ac);
        expect(cast(spellOf({}), { map: map('half'), rules: flipped }).ac).toBe(
            ac
        );
    });
});

describe('cover for a saving throw', () => {
    // natural 10 against DC 14
    const passes = (spell: CastableSpell, params?: Partial<CastSpellParams>) =>
        cast(spell, params).save?.result === 'success';

    it('counts for Dexterity only', () => {
        expect(passes(saveSpell(), { map: map() })).toBe(false);
        expect(passes(saveSpell(), { map: map('half') })).toBe(false);
        expect(passes(saveSpell(), { map: map('threeQuarters') })).toBe(true);
        expect(
            passes(saveSpell({ ability: 'wisdom' }), {
                map: map('threeQuarters'),
            })
        ).toBe(false);
    });

    it('a choice of two abilities takes Dexterity behind cover', () => {
        const either = saveSpell({
            ability: 'strength',
            orAbility: 'dexterity',
        });

        const ability = (cover?: 'half') =>
            cast(either, { map: map(cover) }).save?.ability;

        expect(ability()).toBe('strength');
        expect(ability('half')).toBe('dexterity');
    });

    it('not for a spell that ignores cover, nor by the rules of HOMM', () => {
        const behind = { map: map('threeQuarters') };

        expect(passes(saveSpell({ ignoresCover: true }), behind)).toBe(false);
        expect(passes(saveSpell(), { ...behind, rules: rulesOf('homm') })).toBe(
            false
        );
    });

    it('an area on the map is covered from its centre, a cone from the caster', () => {
        const area = (shape: 'circle' | 'cone') =>
            saveSpell(
                {},
                {
                    targeting: {
                        kind: 'template',
                        shape,
                        size: shape === 'cone' ? 60 : 20,
                        side: 'enemy',
                        maxTargets: 5,
                        range: 120,
                    },
                }
            );

        const behind = map('threeQuarters');

        // the blast lands past the cover, then before it
        expect(
            passes(area('circle'), { map: behind, aim: { x: 9, y: 5 } })
        ).toBe(false);
        expect(
            passes(area('circle'), { map: behind, aim: { x: 5, y: 5 } })
        ).toBe(true);
        expect(passes(area('cone'), { map: behind, aim: { x: 9, y: 5 } })).toBe(
            true
        );
    });

    it('an explosion around the target is covered from where it starts', () => {
        const burst = spellOf({
            dice: 0,
            resolution: { kind: 'auto' },
            effects: [
                {
                    kind: 'burst',
                    radiusFeet: 60,
                    dice: '2d6',
                    centre: 'self',
                    trigger: {
                        save: { ability: 'dexterity' },
                        effects: [
                            {
                                kind: 'dealDamage',
                                amount: { spellRoll: 100 },
                                damageType: 'cold',
                            },
                        ],
                    },
                },
            ] as Definition['effects'],
        });

        // the save rolls 11 against DC 14
        expect(cast(burst, { map: map() }).hurt).toBe(true);
        expect(cast(burst, { map: map('threeQuarters') }).hurt).toBe(false);
    });

    it('an ability with a save counts it too', () => {
        const breath = resolved({
            trigger: { event: 'action' },
            save: { ability: 'dexterity', dc: 14 },
            effects: [],
        } as unknown as Parameters<typeof resolved>[0]);

        const ps = [
            placed('c', { side: ParticipantSide.ALLY, at: { x: 1, y: 5 } }),
            placed('e', { at: { x: 8, y: 5 } }),
        ];

        const failed = (m: ReturnType<typeof map>, rules: Ruleset = DND) =>
            rollInitialSaves(breath, 'c', ['e'], ps, {
                round: 1,
                rng: () => 0.5,
                rules,
                map: m,
            }).failed.has('e');

        expect(failed(map())).toBe(true);
        expect(failed(map('threeQuarters'))).toBe(false);
        expect(failed(map('threeQuarters'), rulesOf('homm'))).toBe(true);
    });
});
