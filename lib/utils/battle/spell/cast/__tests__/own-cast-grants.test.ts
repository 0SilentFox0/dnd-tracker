import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import {
    makeParticipant,
    resolved,
} from '@/lib/utils/abilities/__tests__/fixtures';
import { processAttack } from '@/lib/utils/battle/attack/process/run';
import { castSpell } from '@/lib/utils/battle/spell';
import { withInlineDefinition } from '@/lib/utils/battle/spell/source/inline-grant';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import type { SpellEffect } from '@/lib/utils/spells/model/schema';
import type { BattleAttack, BattleParticipant, SpellGrant } from '@/types/battle';

const rows = JSON.parse(
    readFileSync(
        join(process.cwd(), 'data/templates/srd-5.2/spells.json'),
        'utf8'
    )
) as (Record<string, unknown> & { slug: string; name: string; level: number })[];

const srd = (slug: string): CastableSpell => {
    const row = rows.find((r) => r.slug === `srd-2024_${slug}`);

    if (!row) throw new Error(`no spell ${slug}`);

    const { name, level, ...rest } = row;

    return {
        id: row.slug,
        name,
        level,
        groupId: null,
        definition: readSpellDefinition({ id: row.slug, ...rest }),
    };
};

const slots = Object.fromEntries(
    [1, 2, 3, 4, 5].map((l) => [String(l), { max: 9, current: 9 }])
);

const mage = (id = 'mage'): BattleParticipant => {
    const p = makeParticipant({ id, hp: 100, maxHp: 100 });

    return {
        ...p,
        spellcasting: {
            ...p.spellcasting,
            spellSlots: slots,
            spellSaveDC: 30,
            spellAttackBonus: 30,
        },
    };
};

const foe = makeParticipant({
    id: 'foe',
    side: ParticipantSide.ENEMY,
    hp: 100,
    maxHp: 100,
});

const cast = (
    ps: BattleParticipant[],
    spell: CastableSpell,
    targetIds: string[],
    over: { casterId?: string; grant?: SpellGrant; rolls?: number[] } = {}
): BattleParticipant[] => {
    const r = castSpell({
        rules: DEFAULT_RULES,
        caster: get(ps, over.casterId ?? 'mage'),
        spell,
        targetIds,
        allParticipants: ps,
        currentRound: 1,
        battleId: 'b',
        diceRolls: over.rolls ?? [],
        rng: () => 0.5,
        ...(over.grant && { grant: over.grant }),
    });

    expect(r.success).toBe(true);

    return r.allParticipantsUpdated;
};

const get = (ps: BattleParticipant[], id: string) =>
    ps.find((p) => p.basicInfo.id === id) as BattleParticipant;

const invisible = (ps: BattleParticipant[], id = 'mage') =>
    get(ps, id).battleData.activeEffects.some((e) =>
        e.effects.some((m) => m.type === 'invisible')
    );

const names = (ps: BattleParticipant[], id = 'mage') => [
    ...new Set(get(ps, id).battleData.activeEffects.map((e) => e.name)),
];

const endsOn = (
    trigger: Extract<SpellEffect, { kind: 'grantAbility' }>['ability']['trigger'],
    id: string
): SpellEffect => ({
    kind: 'grantAbility',
    target: 'self',
    duration: { rounds: 10 },
    ability: {
        id,
        name: id,
        trigger,
        effects: [{ kind: 'endEffect', target: 'self', match: 'grant' }],
    },
});

const VEIL: SpellEffect = {
    kind: 'applyCondition',
    condition: 'invisible',
    target: 'self',
    duration: { rounds: 10 },
};

const onAttack = endsOn({ event: 'attack', phase: 'after', role: 'attacker' }, 'a');

const onCast = endsOn({ event: 'spellCast', phase: 'after', role: 'caster' }, 'c');

const onDamage = endsOn({ event: 'damageTaken', role: 'source' }, 'd');

const custom = (
    effects: SpellEffect[],
    over: Partial<CastableSpell['definition']> = {}
): CastableSpell => ({
    id: 'veil',
    name: 'Veil',
    level: 0,
    groupId: null,
    definition: {
        dice: 0,
        cost: 'action',
        targeting: { kind: 'self' },
        resolution: { kind: 'auto' },
        effects,
        raceModifiers: [],
        ...over,
    },
});

describe('what a cast puts on its own caster outlives that cast', () => {
    it.each(['invisibility', 'mislead'])('%s on oneself stays', (slug) => {
        const ps = cast([mage(), foe], srd(slug), ['mage']);

        expect(invisible(ps)).toBe(true);
    });

    it('Sanctuary on oneself stays, the next cast ends it', () => {
        const ps = cast([mage(), foe], srd('sanctuary'), ['mage']);

        expect(names(ps)).toEqual(['Sanctuary']);
        expect(names(cast(ps, srd('fire-bolt'), ['foe'], { rolls: [5] }))).toEqual(
            []
        );
    });

    it('the next spell ends Invisibility, and so does one that deals nothing', () => {
        const ps = cast([mage(), foe], srd('invisibility'), ['mage']);

        expect(
            invisible(cast(ps, srd('fire-bolt'), ['foe'], { rolls: [5] }))
        ).toBe(false);
        expect(invisible(cast(ps, srd('mage-armor'), ['mage']))).toBe(false);
    });

    it('a second Invisibility on oneself renews the first', () => {
        const once = cast([mage(), foe], srd('invisibility'), ['mage']);

        expect(invisible(cast(once, srd('invisibility'), ['mage']))).toBe(true);
    });

    it('a second Sanctuary on an ally ends the one on oneself in the same round', () => {
        const ps = cast([mage(), makeParticipant({ id: 'ally' })], srd('sanctuary'), [
            'mage',
        ]);

        const both = cast(ps, srd('sanctuary'), ['ally']);

        expect(names(both)).toEqual([]);
        expect(names(both, 'ally')).toEqual(['Sanctuary']);
    });

    it('moving the double of Mislead is no new spell; another spell is', () => {
        const ps = cast([mage(), foe], srd('mislead'), ['mage']);

        const grant = get(ps, 'mage').spellcasting.grants?.[0] as SpellGrant;

        const moved = cast(ps, withInlineDefinition(srd('mislead'), grant), [], {
            grant,
        });

        expect(invisible(moved)).toBe(true);
        expect(
            invisible(cast(moved, srd('fire-bolt'), ['foe'], { rolls: [5] }))
        ).toBe(false);
    });

    it('a granted strike of the same spell ends it', () => {
        const strike: SpellEffect = {
            kind: 'grantCast',
            label: 'Strike',
            cost: 'action',
            duration: { rounds: 10 },
            cast: {
                targeting: { kind: 'enemy', range: 60 },
                resolution: { kind: 'attack' },
                dice: 1,
                dieSides: 6,
                effects: [
                    {
                        kind: 'dealDamage',
                        amount: { spellRoll: 100 },
                        damageType: 'fire',
                    },
                ],
            },
        };

        const ps = cast([mage(), foe], custom([VEIL, onCast, strike]), []);

        expect(invisible(ps)).toBe(true);

        const grant = get(ps, 'mage').spellcasting.grants?.[0] as SpellGrant;

        const struck = cast(ps, withInlineDefinition(custom([]), grant), ['foe'], {
            grant,
            rolls: [3],
        });

        expect(invisible(struck)).toBe(false);
    });

    it('its own attack and its own damage, early or late, do not end it', () => {
        const ps = cast(
            [mage(), foe],
            custom(
                [
                    VEIL,
                    onAttack,
                    onDamage,
                    {
                        kind: 'dealDamage',
                        amount: { spellRoll: 100 },
                        damageType: 'cold',
                    },
                    {
                        kind: 'burst',
                        radiusFeet: 5,
                        dice: '2d6',
                        trigger: {
                            effects: [
                                {
                                    kind: 'dealDamage',
                                    amount: { spellRoll: 100 },
                                    damageType: 'cold',
                                },
                            ],
                        },
                    },
                ],
                {
                    dice: 1,
                    dieSides: 8,
                    targeting: { kind: 'enemy', range: 60 },
                    resolution: { kind: 'attack' },
                }
            ),
            ['foe'],
            { rolls: [8] }
        );

        expect(get(ps, 'foe').combatStats.currentHp).toBeLessThan(92);
        expect(invisible(ps)).toBe(true);
    });

    it('an effect saved before the cast was remembered ends as it did', () => {
        const ps = cast([mage(), foe], srd('invisibility'), ['mage']).map((p) => ({
            ...p,
            battleData: {
                ...p.battleData,
                activeEffects: p.battleData.activeEffects.map((e) =>
                    e.granted
                        ? { ...e, granted: { ...e.granted, castId: undefined } }
                        : e
                ),
            },
        }));

        expect(invisible(cast(ps, srd('mage-armor'), ['mage']))).toBe(false);
    });
});

describe('the same trap elsewhere', () => {
    it('Modify Memory is not ended by its own cast, only by another spell', () => {
        const ps = cast([mage(), foe], srd('modify-memory'), ['foe']);

        expect(names(ps, 'foe')).toContain('charmed');
        expect(
            names(cast(ps, srd('guidance'), ['foe']), 'foe')
        ).not.toContain('charmed');
    });

    it('a state that ends on the own action outlives the action of its cast', () => {
        const veil = custom([{ ...VEIL, endsOn: ['ownAction'] } as SpellEffect]);

        const once = cast([mage(), foe], veil, []);

        expect(invisible(once)).toBe(true);
        expect(invisible(cast(once, veil, []))).toBe(true);
        expect(invisible(cast(once, srd('mage-armor'), ['mage']))).toBe(false);
    });

    it('a spell cast by a weapon hit is not ended by that attack, only by the next', () => {
        const veil = custom([VEIL, onAttack]);

        const sword: BattleAttack = {
            id: 'sword',
            name: 'Sword',
            type: AttackType.MELEE,
            attackBonus: 20,
            damageDice: '1d8',
            damageType: 'slashing',
        } as BattleAttack;

        const attacker: BattleParticipant = {
            ...mage(),
            battleData: {
                ...mage().battleData,
                attacks: [sword],
                resolvedAbilities: [
                    resolved({
                        trigger: { event: 'passive' },
                        effects: [
                            {
                                kind: 'flag',
                                flag: 'castSpellOnHit',
                                spellIds: ['veil'],
                            },
                        ],
                    }),
                ],
            },
        };

        const strike = (
            ps: BattleParticipant[],
            hitSpells?: Map<string, CastableSpell>
        ) =>
            processAttack({
                attacker: get(ps, 'mage'),
                target: get(ps, 'foe'),
                attack: sword,
                d20Roll: 15,
                damageRolls: [4],
                allParticipants: ps,
                currentRound: 1,
                battleId: 'b',
                rng: () => 0.5,
                rules: DEFAULT_RULES,
                ...(hitSpells && { hitSpells }),
            }).allParticipantsUpdated as BattleParticipant[];

        const once = strike([attacker, foe], new Map([['veil', veil]]));

        expect(invisible(once)).toBe(true);
        expect(invisible(strike(once))).toBe(false);
    });
});
