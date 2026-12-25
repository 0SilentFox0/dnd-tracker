import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { castSpell } from '@/lib/utils/battle/spell';
import { casterSpellDice } from '@/lib/utils/battle/spell/caster-dice';
import { fireZoneTrigger } from '@/lib/utils/battle/spell/zone-fire';
import { spellZoneHazard } from '@/lib/utils/battle/spell/zone-hazard';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { RulesetSchema } from '@/lib/utils/rules/schema';
import { readSpellDefinition } from '@/lib/utils/spells/model/read';
import type { BattleParticipant, SpellGrant } from '@/types/battle';
import type { BattleMapConfig } from '@/types/battle-grid';

const packFile = (name: string): unknown =>
    JSON.parse(
        readFileSync(
            join(process.cwd(), 'data/templates/srd-5.2', name),
            'utf8'
        )
    );

const RULES = RulesetSchema.parse(packFile('rules.json'));

const rows = packFile('spells.json') as (Record<string, unknown> & { slug: string; name: string; level: number })[];

const srd = (slug: string): CastableSpell => {
    const row = rows.find((r) => r.slug === `srd-2024_${slug}`);

    if (!row) throw new Error(`no spell ${slug}`);

    const { name, level, ...rest } = row;

    return {
        id: row.slug,
        name,
        level,
        groupId: null,
        definition: readSpellDefinition(rest),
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
    ])('Glyph of Warding by a slot of level %i blasts with %id8', (slot, dice) => {
        const spell = srd('glyph-of-warding');

        const map = spellZoneHazard({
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
    });
});
