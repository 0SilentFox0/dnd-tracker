import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { withStats } from '@/systems/wfrp/rules/__tests__/slot-fixtures';
import {
    WfrpCastVariantSchema,
} from '@/systems/wfrp/rules/ability-effects';
import { DEFAULT_CHARACTERISTICS } from '@/systems/wfrp/rules/characteristics/keys';
import { wfrpAbilitiesOf } from '@/systems/wfrp/rules/combat/participant';
import { WFRP_RULES } from '@/systems/wfrp/rules/rules-preset';
import { withWfrpState } from '@/systems/wfrp/rules/state';
import { trait } from '@/systems/wfrp/rules/traits/__tests__/fixtures';
import { withVariantExtras } from '@/systems/wfrpmagic/rules/attribute/variant';
import { wfrpSoakSpellDamage, wfrpSpellPower } from '@/systems/wfrpmagic/rules/spell-damage';
import type { BattleParticipant } from '@/types/battle';

const make = (
    id: string,
    side: ParticipantSide,
    effects: unknown[] = []
): BattleParticipant => {
    const p = makeParticipant({
        id,
        side,
        abilities: effects.length ? [trait(effects, { key: `t-${id}` })] : [],
    });

    return {
        ...p,
        abilities: { ...p.abilities, ...wfrpAbilitiesOf(DEFAULT_CHARACTERISTICS) },
    };
};

describe('wfrpCastVariant', () => {
    const spell = (variant: Record<string, unknown>, ignore?: string) => ({
        id: 's',
        name: 'S',
        definition: {
            damageBonus: 0,
            effects: [variant],
            casting: { magic: { cn: 6, kind: 'arcane', missile: true, ...(ignore && { ignore }) } },
        },
    });

    const rules = { ...WFRP_RULES, edition: { preset: 'canon5e' } } as never;

    const power = (variant: Record<string, unknown>) =>
        wfrpSpellPower({
            caster: make('c', ParticipantSide.ALLY),
            rules,
            spell: spell(variant),
            overcastDamage: 0,
        } as never);

    it('schema accepts the six lore variants', () => {
        for (const v of [
            { kind: 'wfrpCastVariant', bonus: 4, extra: [{ kind: 'wfrpArmourWear', amount: 1, location: 'random' }] },
            { kind: 'wfrpCastVariant', bonus: 2, ignore: 'metalAp', attribute: { condition: 'stunned', levels: 1 } },
            { kind: 'wfrpCastVariant', noDamage: true, extra: [{ kind: 'wfrpSuffocate' }] },
        ])
            expect(WfrpCastVariantSchema.safeParse(v).success).toBe(true);
    });

    it('adds its bonus to the spell damage', () => {
        const base = power({ kind: 'wfrpSlay' })?.damage ?? 0;

        expect(power({ kind: 'wfrpCastVariant', bonus: 5 })?.damage).toBe(base + 5);
    });

    it('noDamage zeroes the spell damage', () => {
        expect(power({ kind: 'wfrpCastVariant', noDamage: true, extra: [{ kind: 'wfrpSuffocate' }] })?.damage).toBe(0);
    });

    it('extras join the cast effects', () => {
        const list = withVariantExtras([
            { kind: 'wfrpCastVariant', noDamage: true, extra: [{ kind: 'wfrpSuffocate' }] },
        ] as unknown as { kind: string }[]);

        expect(list.map((e) => e.kind)).toEqual(['wfrpCastVariant', 'wfrpSuffocate']);
    });

    it('metalAp ignores metal armour only', () => {
        const armoured = withWfrpState(
            withStats(make('t', ParticipantSide.ENEMY), {
                tb: 0,
                ap: { head: 0, body: 4, arm: 0, leg: 0 },
                metalAp: { body: 3 },
            } as never),
            {}
        );

        const soak = (variant?: Record<string, unknown>) =>
            wfrpSoakSpellDamage({
                caster: make('c', ParticipantSide.ALLY),
                target: armoured,
                amount: 10,
                spell: spell({ kind: 'wfrpCastVariant', ...variant }),
                rules,
                rng: () => 0.5,
            } as never)?.amount;

        expect(soak({ bonus: 2 })).toBe(10 - 4);
        expect(soak({ bonus: 2, ignore: 'metalAp' })).toBe(10 - 1);
    });
});
