import { describe, expect, it } from 'vitest';

import { ParticipantSide } from '@/lib/constants/battle';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import {
    createMockParticipant,
    grantPassive,
} from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import {
    applyResistance,
    getCombinedResistancePercent,
} from '@/lib/utils/battle/resistance';
import { ignoresResistance } from '@/lib/utils/battle/resistance/match';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const target = (effects: StaticEffect[]) =>
    grantPassive(
        createMockParticipant({
            basicInfo: {
                ...createMockParticipant().basicInfo,
                id: 't',
                side: ParticipantSide.ENEMY,
            },
        }),
        effects
    );

const attacker = (damageTypes?: string[]) =>
    grantPassive(
        createMockParticipant({
            basicInfo: { ...createMockParticipant().basicInfo, id: 'a' },
        }),
        [
            {
                kind: 'flag',
                flag: 'ignoreResistance',
                ...(damageTypes && { damageTypes }),
            },
        ] as StaticEffect[]
    );

const res = (damageType: string, percent: number): StaticEffect =>
    ({ kind: 'flag', flag: 'resistance', damageType, percent }) as StaticEffect;

describe('ignoreResistance', () => {
    it('drops partial resistance of the listed damage types', () => {
        const t = target([res('slashing', 50)]);

        const a = attacker(['physical']);

        expect(
            applyResistance(t, 10, 'slashing', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(5);

        const r = applyResistance(t, 10, 'slashing', {
            rules: DEFAULT_RULES,
            attacker: a,
        });

        expect(r.finalDamage).toBe(10);
        expect(r.resistanceApplied).toBe(false);
        expect(r.steps[0]).toMatchObject({ side: 'attacker', after: 10 });
    });

    it('keeps immunity and vulnerability', () => {
        const a = attacker();

        expect(
            applyResistance(target([res('slashing', 100)]), 10, 'slashing', {
                rules: DEFAULT_RULES,
                attacker: a,
            }).finalDamage
        ).toBe(0);
        expect(
            applyResistance(target([res('slashing', -50)]), 10, 'slashing', {
                rules: DEFAULT_RULES,
                attacker: a,
            }).finalDamage
        ).toBe(15);
    });

    it('does not apply to damage types outside the list', () => {
        const t = target([res('fire', 50)]);

        expect(
            applyResistance(t, 10, 'fire', {
                rules: DEFAULT_RULES,
                attacker: attacker(['physical']),
            }).finalDamage
        ).toBe(5);
    });

    it('behaves as before without an attacker or without the flag', () => {
        const t = target([res('slashing', 50)]);

        expect(
            applyResistance(t, 10, 'slashing', { rules: DEFAULT_RULES })
                .finalDamage
        ).toBe(5);
        expect(
            applyResistance(t, 10, 'slashing', {
                rules: DEFAULT_RULES,
                attacker: createMockParticipant(),
            }).finalDamage
        ).toBe(5);
        expect(ignoresResistance(createMockParticipant(), 'slashing', {})).toBe(
            false
        );
    });

    it('keeps the damage preview equal to the applied result', () => {
        const t = target([res('slashing', 50)]);

        const opts = { rules: DEFAULT_RULES, attacker: attacker() };

        expect(getCombinedResistancePercent(t, 'slashing', opts)).toBe(0);
        expect(
            getCombinedResistancePercent(t, 'slashing', {
                rules: DEFAULT_RULES,
            })
        ).toBe(50);
    });
});
