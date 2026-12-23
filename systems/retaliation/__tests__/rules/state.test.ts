import { describe, expect, it } from 'vitest';

import '@/lib/utils/rules/systems/registry';
import { makeParticipant } from '@/lib/utils/abilities/__tests__/fixtures';
import { resetTurnState } from '@/lib/utils/battle/turn/turn-state';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { parseRules } from '@/lib/utils/rules/schema';
import { d20State } from '@/systems/d20/rules/public';
import { INSPIRATION } from '@/systems/inspiration/rules/ext-codec';
import { OFFHAND } from '@/systems/offhand/rules/ext-codec';
import {
    retaliationResetState,
    retaliationStateData,
    retaliationsUsedOf,
    retaliationUsed,
} from '@/systems/retaliation/rules/state';
import type { BattleParticipant } from '@/types/battle';

const of = (
    battleData: Partial<BattleParticipant['battleData']> = {},
    hasUsedReaction = false
): BattleParticipant => {
    const p = makeParticipant({ id: 'p' });

    return {
        ...p,
        actionFlags: { ...p.actionFlags, hasUsedReaction },
        battleData: { ...p.battleData, ...battleData },
    };
};

const slotOf = (used: number, ext: Record<string, unknown> = {}) => ({
    key: 'd20',
    data: { ext: { ...ext, retaliation: { used } } },
});

describe('retaliation count read', () => {
    it('reads the ext of the d20 slot', () => {
        expect(retaliationsUsedOf(of({ system: slotOf(2) }))).toBe(2);
    });

    it('a d20 slot without the ext has no count', () => {
        expect(
            retaliationsUsedOf(of({ system: { key: 'd20', data: {} } }))
        ).toBeUndefined();
    });

    it('is undefined without a slot, and the reaction flag then stands for one', () => {
        expect(retaliationsUsedOf(of())).toBeUndefined();
        expect(retaliationUsed(of())).toBe(0);
        expect(retaliationUsed(of({}, true))).toBe(1);
    });

    it('a malformed ext is ignored', () => {
        expect(
            retaliationsUsedOf(
                of({
                    system: {
                        key: 'd20',
                        data: { ext: { retaliation: { used: 'x' } } },
                    },
                })
            )
        ).toBeUndefined();
    });
});

describe('retaliationStateData', () => {
    it('writes the ext next to the d20 data and keeps what is there', () => {
        const p = OFFHAND.with(of(), { attackedWithLight: true });

        const data = retaliationStateData(p, 1);

        expect(data.system).toEqual(slotOf(1, { offhand: { attackedWithLight: true } }));
    });

    it('a later d20 write keeps the ext', () => {
        const p = of({ system: slotOf(2) });

        const next = INSPIRATION.with(p, { available: true });

        expect(next.battleData.system).toEqual(
            slotOf(2, { inspiration: { available: true } })
        );
        expect(INSPIRATION.of(next)).toEqual({ available: true });
        expect(retaliationsUsedOf(next)).toBe(2);
    });

    it('writes the count into a fresh slot', () => {
        const data = retaliationStateData(of(), 2);

        expect(d20State({ ...of(), battleData: { ...of().battleData, ...data } }).retaliation).toEqual({ used: 2 });
    });
});

describe('retaliationResetState', () => {
    it('zeroes a spent count for the turn and for a regained reaction', () => {
        for (const scope of ['turn', 'reaction'] as const) {
            const next = retaliationResetState(
                of({ system: slotOf(2) }),
                scope
            );

            expect(retaliationsUsedOf(next)).toBe(0);
        }
    });

    it('is a no-op at zero or without a count', () => {
        const zero = of({ system: slotOf(0) });

        const none = of();

        expect(retaliationResetState(zero, 'turn')).toBe(zero);
        expect(retaliationResetState(none, 'turn')).toBe(none);
    });
});

describe('the module off', () => {
    const dnd5e = parseRules({ system: { key: 'dnd5e' } });

    it('an ext lies in the slot and a new turn neither reads nor drops it', () => {
        const p = of({ system: slotOf(2) });

        const next = resetTurnState(p, { rules: dnd5e });

        expect(next.system).toEqual(slotOf(2));
    });

    it('with the module on a new turn zeroes it', () => {
        const p = of({ system: slotOf(2) });

        const next = resetTurnState(p, { rules: DEFAULT_RULES });

        expect(d20State({ ...of(), battleData: { ...of().battleData, system: next.system } }).retaliation).toEqual({ used: 0 });
    });
});
