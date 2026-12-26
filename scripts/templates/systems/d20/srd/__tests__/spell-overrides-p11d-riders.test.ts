import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { AttackType, ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { processAttack } from '@/lib/utils/battle/attack/process';
import { eventTextOf } from '@/lib/utils/battle/log/__tests__/event-text';
import { castSpell } from '@/lib/utils/battle/spell';
import type { CastableSpell } from '@/lib/utils/battle/types/spell-process';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    type SpellEffect,
    SpellEffectSchema,
} from '@/lib/utils/spells/model/schema';
import type { BattleAttack, BattleParticipant } from '@/types/battle';

const RULES = {
    ...DEFAULT_RULES,
    conditions: {
        ...DEFAULT_RULES.conditions,
        custom: [
            {
                key: 'custom:searing',
                name: 'Searing',
                description: '',
                markers: [],
            },
        ],
    },
};

const get = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 600);

const effectsOf = (slug: string) =>
    (get(slug)?.spellEffects ?? []) as SpellEffect[];

const sword: BattleAttack = {
    id: 'sw',
    name: 'Sword',
    type: AttackType.MELEE,
    attackBonus: 5,
    damageDice: '1d6',
    damageType: 'slashing',
};

const foe = (
    over: { creatureType?: string; size?: 'medium' | 'large' } = {}
) => {
    const f = makeParticipant({
        id: 'f',
        side: ParticipantSide.ENEMY,
        hp: 500,
        maxHp: 500,
    });

    return {
        ...f,
        abilities: {
            ...f.abilities,
            ...(over.creatureType && { creatureType: over.creatureType }),
            ...(over.size && { size: over.size }),
        },
    } as BattleParticipant;
};

const armed = (
    slug: string,
    slot: number,
    target: BattleParticipant,
    dc = 30
) => {
    const base = makeParticipant({ id: 'c' });

    const c: BattleParticipant = {
        ...base,
        battleData: { ...base.battleData, position: { x: 0, y: 5 } },
        spellcasting: {
            ...base.spellcasting,
            spellSaveDC: dc,
            spellSlots: { [slot]: { max: 1, current: 1 } },
        },
    };

    const spell: CastableSpell = {
        id: slug,
        name: slug,
        level: SPELL_LEVEL[slug],
        groupId: null,
        definition: {
            dice: 0,
            cost: 'action',
            targeting: get(slug).targeting ?? { kind: 'self' },
            resolution: { kind: 'auto' },
            effects: effectsOf(slug),
            raceModifiers: [],
        },
    };

    const placed = {
        ...target,
        battleData: { ...target.battleData, position: { x: 1, y: 5 } },
    };

    return castSpell({
        rules: RULES,
        caster: c,
        spell,
        targetIds: [],
        allParticipants: [c, placed],
        currentRound: 1,
        battleId: 'b',
        diceRolls: [],
        rng: () => 0.5,
        map: { cols: 40, rows: 10, background: null, opacity: 0.3 },
        castLevel: slot,
        slotKey: String(slot),
    }).allParticipantsUpdated as BattleParticipant[];
};

const SPELL_LEVEL: Record<string, number> = {
    'searing-smite': 1,
    'shining-smite': 2,
    'ensnaring-strike': 1,
    'divine-smite': 1,
};

const hit = (ps: BattleParticipant[], rng: () => number = () => 0.5) =>
    processAttack({
        attacker: ps.find((p) => p.basicInfo.id === 'c')!,
        target: ps.find((p) => p.basicInfo.id === 'f')!,
        attack: sword,
        d20Roll: 15,
        damageRolls: [3],
        allParticipants: ps,
        currentRound: 1,
        battleId: 'b',
        rng,
        map: { cols: 40, rows: 10, background: null, opacity: 0.3 },
        rules: RULES,
    });

const effectsOnFoe = (r: ReturnType<typeof hit>) =>
    (r.allParticipantsUpdated as BattleParticipant[]).find(
        (p) => p.basicInfo.id === 'f'
    )!.battleData.activeEffects;

const riderOf = (ps: BattleParticipant[]) =>
    ps
        .find((p) => p.basicInfo.id === 'c')
        ?.battleData.activeEffects.find((e) => e.hitRider)?.hitRider;

describe('p11d rider data', () => {
    it('effects satisfy the schema', () => {
        for (const slug of Object.keys(SPELL_LEVEL))
            for (const e of effectsOf(slug))
                expect(SpellEffectSchema.safeParse(e).success, slug).toBe(true);
    });

    it('searing-smite at slot 3: 3d6 on the hit, a 3d6 dot tied to the searing condition', () => {
        const ps = armed('searing-smite', 3, foe());

        expect(riderOf(ps)).toMatchObject({
            extraDice: '3d6',
            onHit: [{ kind: 'applyCondition' }, { damagePerRound: '3d6' }],
        });
        expect(riderOf(ps)?.save).toBeUndefined();

        const r = hit(ps);

        const effects = effectsOnFoe(r);

        expect(effects.some((e) => e.type === 'condition')).toBe(true);
        expect(effects.find((e) => e.dotDamage)).toMatchObject({
            dotDamage: { dice: '3d6', damageType: 'fire' },
            linkedTo: expect.stringContaining('#200'),
        });
        expect(eventTextOf(r.battleAction)).toContain('3d6 =');
    });

    it('shining-smite marks the target revealed and lets attackers hit it with advantage', () => {
        const r = hit(armed('shining-smite', 2, foe()));

        const flags = effectsOnFoe(r).flatMap((e) =>
            (e.abilityEffects ?? []).map((a) => ('flag' in a ? a.flag : a.kind))
        );

        expect(flags).toEqual(
            expect.arrayContaining([
                'advantageForAttackers',
                'revealed',
                'emitLight',
            ])
        );
    });

    it('divine-smite adds 1d8 only against fiends and undead', () => {
        const fiend = hit(
            armed('divine-smite', 1, foe({ creatureType: 'fiend' }))
        );

        const human = hit(
            armed('divine-smite', 1, foe({ creatureType: 'humanoid' }))
        );

        expect(eventTextOf(fiend.battleAction)).toContain('+1d8 =');
        expect(eventTextOf(human.battleAction)).not.toContain('1d8');
    });

    it('ensnaring-strike gives the save advantage against a Large target only', () => {
        const run = (size: 'medium' | 'large') => {
            const seq = [0, 0.95];

            let i = 0;

            return hit(
                armed('ensnaring-strike', 1, foe({ size }), 11),
                () => seq[Math.min(i++, seq.length - 1)]
            )
                .allParticipantsUpdated?.find((p) => p.basicInfo.id === 'f')
                ?.battleData.activeEffects.some((e) => e.type === 'condition');
        };

        expect(run('large')).toBe(false);
        expect(run('medium')).toBe(true);
    });
});
