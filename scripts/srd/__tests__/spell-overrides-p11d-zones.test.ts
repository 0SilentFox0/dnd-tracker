import { describe, expect, it } from 'vitest';

import { resolveSpellDuration } from '../overrides/durations';
import { SPELL_OVERRIDES } from '../overrides/spells';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { fireTrigger } from '@/lib/utils/battle/spell/zone-fire';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    SpellEffectSchema,
    SpellZoneSchema,
    type ZoneTrigger,
} from '@/lib/utils/spells/model/schema';
import { SpellTargetingSchema } from '@/lib/utils/spells/model/schema-targeting';

const row = (slug: string) =>
    resolveSpellDuration(SPELL_OVERRIDES[`srd-2024_${slug}`], 600);

const zoneOf = (slug: string) => {
    const t = row(slug)?.targeting as { zone?: unknown } | undefined;

    return SpellZoneSchema.parse(t?.zone);
};

const ctx = { round: 1, rng: () => 0.01, rules: DEFAULT_RULES };

const hpOf = (
    ps: ReturnType<typeof makeParticipant>[],
    id: string
): number => ps.find((p) => p.basicInfo.id === id)!.combatStats.currentHp;

const fire = (trigger: ZoneTrigger, victim: 'foe' | 'friend') => {
    const caster = makeParticipant({ id: 'c' });

    const foe = makeParticipant({
        id: 'foe',
        side: ParticipantSide.ENEMY,
        hp: 100,
        maxHp: 100,
    });

    const friend = makeParticipant({ id: 'friend', hp: 10, maxHp: 100 });

    return fireTrigger(
        [caster, foe, friend],
        {
            casterId: 'c',
            spellId: 's',
            spellName: 'Zone',
            side: 'all',
            hitKey: 'k',
            dc: 30,
            dice: '6d12',
        },
        trigger,
        'onTurnEnd',
        victim,
        ctx
    );
};

describe('p11d zone rows', () => {
    it('conjure-animals is a free-moving enemy zone with a Dex save', () => {
        const t = SpellTargetingSchema.parse(row('conjure-animals').targeting);

        expect(t).toMatchObject({ kind: 'template', size: 15 });

        const z = zoneOf('conjure-animals');

        expect(z.move).toEqual({ feet: 30, by: 'free' });
        expect(z.side).toBe('enemies');
        expect(z.onEnter?.save?.ability).toBe('dexterity');
        expect(z.onTurnEnd?.save?.ability).toBe('dexterity');

        const effects = (row('conjure-animals').spellEffects ?? []).map((e) =>
            SpellEffectSchema.parse(e)
        );

        expect(effects).toMatchObject([
            { kind: 'flag', flag: 'saveAdvantage', abilities: ['strength'] },
        ]);
    });

    it('conjure-celestial splits enemies and allies and moves freely', () => {
        const z = zoneOf('conjure-celestial');

        expect(z).toMatchObject({
            light: 'bright',
            side: 'all',
            move: { feet: 30, by: 'free' },
        });

        const trigger = z.onTurnEnd as ZoneTrigger;

        expect(z.onEnter).toEqual(trigger);

        const foe = fire(trigger, 'foe');

        expect(hpOf(foe.participants, 'foe')).toBeLessThan(100);

        const friend = fire(trigger, 'friend');

        expect(hpOf(friend.participants, 'friend')).toBeGreaterThan(10);
        expect(hpOf(friend.participants, 'foe')).toBe(100);
    });

    it('holy-aura grants a melee retaliation against fiends and undead', () => {
        const grant = (row('holy-aura').spellEffects ?? [])
            .map((e) => SpellEffectSchema.parse(e))
            .find((e) => e.kind === 'grantAbility');

        expect(grant).toMatchObject({
            useCasterDc: true,
            ability: {
                trigger: { event: 'hit', role: 'target', attackKind: 'melee' },
                condition: {
                    type: 'targetCreatureType',
                    who: 'eventActor',
                    types: ['fiend', 'undead'],
                },
                save: { ability: 'constitution' },
            },
        });
    });
});
