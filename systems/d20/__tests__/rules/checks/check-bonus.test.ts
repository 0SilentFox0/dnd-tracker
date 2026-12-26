import { describe, expect, it } from 'vitest';

import { seq } from '@/lib/utils/abilities/__tests__/fixtures';
import type { StaticEffect } from '@/lib/utils/abilities/schema';
import { EffectSchema } from '@/lib/utils/abilities/schema/effects/effects';
import {
    createMockParticipant,
    grantPassive,
} from '@/lib/utils/battle/__tests__/fixtures/mock-participant';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import {
    checkBonus,
    passivePerception,
    rollCheck,
} from '@/systems/d20/rules/checks/roll-check';

const effect = (e: object) => e as StaticEffect;

const actorWith = (...effects: StaticEffect[]) =>
    grantPassive(createMockParticipant(), effects);

const check = (
    effects: StaticEffect[],
    subject: Parameters<typeof rollCheck>[0]['subject'],
    rng = seq(0.5)
) => {
    const actor = actorWith(...effects);

    return rollCheck({
        actor,
        subject,
        participants: [actor],
        rules: DEFAULT_RULES,
        rng,
    });
};

const pass = effect({
    kind: 'modifyStat',
    stat: 'checkBonus',
    skill: 'stealth',
    flat: 10,
});

describe('checkBonus stat', () => {
    it('applies only to the named skill', () => {
        const base = check([], { skill: 'stealth' });

        expect(check([pass], { skill: 'stealth' }).total).toBe(base.total + 10);
        expect(check([pass], { skill: 'perception' }).total).toBe(
            check([], { skill: 'perception' }).total
        );
    });

    it('without skill or ability it applies to every check', () => {
        const all = effect({ kind: 'modifyStat', stat: 'checkBonus', flat: 2 });

        expect(check([all], { skill: 'arcana' }).total).toBe(
            check([], { skill: 'arcana' }).total + 2
        );
        expect(check([all], { ability: 'wisdom' }).total).toBe(
            check([], { ability: 'wisdom' }).total + 2
        );
    });

    it('checkAbility covers skills of that ability and the raw ability', () => {
        const strong = effect({
            kind: 'modifyStat',
            stat: 'checkBonus',
            checkAbility: 'strength',
            flat: 3,
        });

        for (const subject of [
            { skill: 'athletics' },
            { ability: 'strength' },
        ] as const)
            expect(check([strong], subject).total).toBe(
                check([], subject).total + 3
            );

        expect(check([strong], { skill: 'stealth' }).total).toBe(
            check([], { skill: 'stealth' }).total
        );
    });

    it('a rolled bonus reports its dice and uses the rng', () => {
        const guidance = effect({
            kind: 'modifyStat',
            stat: 'checkBonus',
            roll: '1d4',
        });

        const base = check([], { skill: 'stealth' }, seq(0.5, 0.99));

        const r = check([guidance], { skill: 'stealth' }, seq(0.5, 0.99));

        expect(r.bonusDice).toHaveLength(1);
        expect(r.bonusDice?.[0].value).toBe(4);
        expect(r.total).toBe(base.total + 4);
    });

    it('previews and passive perception use the average, without throwing', () => {
        const guidance = effect({
            kind: 'modifyStat',
            stat: 'checkBonus',
            roll: '1d4',
            flat: 1,
        });

        const actor = actorWith(guidance);

        const plain = createMockParticipant();

        expect(
            checkBonus(actor, { skill: 'perception' }, [actor], DEFAULT_RULES)
                .bonus
        ).toBe(
            checkBonus(plain, { skill: 'perception' }, [plain], DEFAULT_RULES)
                .bonus + 3
        );
        expect(passivePerception(actor, [actor], DEFAULT_RULES)).toBe(
            passivePerception(plain, [plain], DEFAULT_RULES) + 3
        );
    });
});

describe('checkBonus schema', () => {
    it('rejects skill on another stat', () => {
        const parsed = EffectSchema.safeParse({
            kind: 'modifyStat',
            stat: 'armor',
            flat: 1,
            skill: 'stealth',
        });

        expect(parsed.success).toBe(false);
    });

    it('accepts skill with checkBonus', () => {
        expect(
            EffectSchema.safeParse({
                kind: 'modifyStat',
                stat: 'checkBonus',
                flat: 1,
                skill: 'stealth',
            }).success
        ).toBe(true);
    });
});
