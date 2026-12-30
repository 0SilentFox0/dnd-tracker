import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { opaqueZoneKey } from '@/lib/server/battles/spell/zone-key';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import { casterSpellDice } from '@/lib/utils/battle/spell/numbers/caster-dice';
import { withInlineDefinition } from '@/lib/utils/battle/spell/source/inline-grant';
import { fireZoneTrigger } from '@/lib/utils/battle/spell/zones/fire';
import { spellZoneHazard } from '@/lib/utils/battle/spell/zones/hazard';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle/grid';

const packFile = (name: string): unknown =>
    JSON.parse(
        readFileSync(
            join(process.cwd(), 'data/templates/srd-5.2', name),
            'utf8'
        )
    );

const RULES = RulesetSchema.parse(packFile('rules.json'));

const rows = packFile('spells.json') as (Record<string, unknown> & {
    slug: string;
    name: string;
    level: number;
})[];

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

const caster = (): BattleParticipant => {
    const p = makeParticipant({ id: 'mage', hp: 200, maxHp: 200 });

    return {
        ...p,
        abilities: { ...p.abilities, damageModel: '5e' },
        spellcasting: {
            ...p.spellcasting,
            spellSlots: Object.fromEntries(
                [1, 2, 3, 4, 5].map((l) => [String(l), { max: 9, current: 9 }])
            ),
            spellSaveDC: 30,
            spellAttackBonus: 30,
        },
    };
};

const foe = makeParticipant({
    id: 'foe',
    side: ParticipantSide.ENEMY,
    hp: 200,
    maxHp: 200,
});

/** Every die shows the same face, so a pool of N dice deals N times that number */
const HALF = 0.5;

const faceOf = (sides: number) => Math.floor(HALF * sides) + 1;

const get = (ps: BattleParticipant[], id: string): BattleParticipant => {
    const p = ps.find((x) => x.basicInfo.id === id);

    if (!p) throw new Error(`no ${id}`);

    return p;
};

const cast = (
    ps: BattleParticipant[],
    spell: CastableSpell,
    over: { castLevel?: number; grant?: SpellGrant } = {}
): BattleParticipant[] => {
    const castLevel = over.castLevel ?? spell.level;

    const { definition, level, groupId } = spell;

    const { count, sides } = casterSpellDice(
        get(ps, 'mage'),
        { ...definition, level, groupId },
        RULES,
        castLevel
    );

    const r = castSpell({
        rules: RULES,
        caster: get(ps, 'mage'),
        spell,
        targetIds: ['foe'],
        allParticipants: ps,
        currentRound: over.grant ? 2 : 1,
        battleId: 'b',
        diceRolls: Array.from({ length: count }, () => faceOf(sides)),
        rng: () => HALF,
        castLevel,
        ...(over.grant
            ? { grant: over.grant }
            : { slotKey: spell.level ? String(castLevel) : undefined }),
    });

    return r.allParticipantsUpdated ?? ps;
};

const hpOf = (ps: BattleParticipant[]) => get(ps, 'foe').combatStats.currentHp;

const repeatAt = (slug: string, castLevel: number) => {
    const spell = srd(slug);

    const first = cast([caster(), foe], spell, { castLevel });

    const grant = get(first, 'mage').spellcasting.grants?.find(
        (g) => g.inline && g.castCost
    );

    if (!grant) throw new Error(`${slug} repeats nothing`);

    const again = cast(first, withInlineDefinition(spell, grant), { grant });

    return { first, grant, dealt: hpOf(first) - hpOf(again) };
};

describe('the repeated strike of a spell keeps the slot of its cast', () => {
    it.each([
        ['spiritual-weapon', 2, 1, 8],
        ['heat-metal', 2, 2, 8],
        ['call-lightning', 3, 3, 10],
        ['vampiric-touch', 3, 3, 6],
    ])('%s', (slug, level, dice, sides) => {
        const base = repeatAt(slug, level);

        const high = repeatAt(slug, level + 2);

        expect(base.grant.inline?.dice).toBe(dice);
        expect(high.grant.inline?.dice).toBe(dice + 2);
        expect(high.dealt - base.dealt).toBe(2 * faceOf(sides));
    });

    it('Spiritual Weapon holds the concentration its text asks for', () => {
        const { first, grant } = repeatAt('spiritual-weapon', 2);

        expect(srd('spiritual-weapon').definition.concentration).toBe(true);
        expect(grant.concentrationOf).toBeDefined();
        expect(
            get(first, 'mage').battleData.activeEffects.some(
                (e) => e.concentration
            )
        ).toBe(true);
    });
});

describe('spells of the pack that had lost a part of their text', () => {
    it('Chill Touch deals 1d10 and stops healing', () => {
        const ps = cast([caster(), foe], srd('chill-touch'));

        expect(hpOf(ps)).toBe(200 - faceOf(10));
        expect(
            JSON.stringify(get(ps, 'foe').battleData.activeEffects)
        ).toContain('noHealing');
    });

    it('Telekinesis restrains whom it moves', () => {
        const ps = cast([caster(), foe], srd('telekinesis'));

        expect(
            get(ps, 'foe').battleData.activeEffects.map((e) => e.name)
        ).toContain('restrained');
    });

    it.each([
        [3, 5],
        [5, 7],
    ])(
        'Glyph of Warding by a slot of level %i blasts with %id8',
        (slot, dice) => {
            const spell = srd('glyph-of-warding');

            const map = spellZoneHazard({
                zoneKey: opaqueZoneKey,
                map: { cols: 9, rows: 9, background: null, opacity: 1 },
                spell,
                cells: ['4:4'],
                round: 1,
                casterId: 'mage',
                caster: caster(),
                dc: 30,
                centre: { x: 4, y: 4 },
                castLevel: slot,
            }) as BattleMapConfig;

            const [id, zone] = Object.entries(map.spellZones ?? {})[0];

            const out = fireZoneTrigger(
                [caster(), foe],
                id,
                zone.triggers.onEnter,
                'onEnter',
                'foe',
                { rules: RULES, rng: () => HALF, round: 1, map }
            );

            expect(hpOf(out.participants)).toBe(200 - dice * faceOf(8));
        }
    );
});
