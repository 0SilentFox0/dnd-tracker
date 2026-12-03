import { describe, expect, it } from 'vitest';

import type { Row } from '../../../../scripts/templates/systems/wfrp/common';
import { spellIssues } from '../../../../scripts/templates/systems/wfrp/spells';

import { WfrpWeaponQualitySchema } from '@/systems/wfrp/rules/ability-effects';

const eff = (over: object) => ({
    kind: 'wfrpWeaponQuality',
    appliesTo: 'melee',
    ...over,
});

describe('WfrpWeaponQualitySchema', () => {
    it('accepts qualities, damage, ignoreAp', () => {
        expect(
            WfrpWeaponQualitySchema.safeParse(
                eff({ qualities: [{ key: 'damaging' }], damage: 'wpb' })
            ).success
        ).toBe(true);
        expect(
            WfrpWeaponQualitySchema.safeParse(eff({ ignoreAp: true })).success
        ).toBe(true);
    });

    it('rejects an empty effect', () => {
        expect(WfrpWeaponQualitySchema.safeParse(eff({})).success).toBe(false);
    });

    it('rejects an unknown quality', () => {
        expect(
            WfrpWeaponQualitySchema.safeParse(
                eff({ qualities: [{ key: 'nope' }] })
            ).success
        ).toBe(false);
    });

    it('rejects strength on a non-entangled quality', () => {
        expect(
            WfrpWeaponQualitySchema.safeParse(
                eff({ qualities: [{ key: 'damaging', strength: 3 }] })
            ).success
        ).toBe(false);
    });
});

describe('Grim validator', () => {
    it('accepts grantAbility with wfrpWeaponQuality', () => {
        const row: Row = {
            name: 'Fixture Brand',
            level: 1,
            cost: 'action',
            description:
                'A burning brand that lingers on the weapon of the caster.',
            casting: { magic: { cn: 4, kind: 'arcane', overcast: null } },
            targeting: { kind: 'self' },
            dice: 0,
            lists: ['School of Embers'],
            spellEffects: [
                {
                    kind: 'grantAbility',
                    target: 'self',
                    duration: { rounds: 3 },
                    ability: {
                        trigger: { event: 'passive' },
                        effects: [eff({ qualities: [{ key: 'damaging' }] })],
                    },
                },
            ],
        };

        expect(spellIssues(row).join('\n')).not.toContain('not honoured');
        expect(
            spellIssues({
                ...row,
                spellEffects: [
                    {
                        ...(row.spellEffects as object[])[0],
                        ability: {
                            trigger: { event: 'passive' },
                            effects: [eff({})],
                        },
                    },
                ],
            }).join('\n')
        ).toContain('not honoured');
    });
});
