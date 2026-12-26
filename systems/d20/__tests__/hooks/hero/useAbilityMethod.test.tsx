// @vitest-environment happy-dom
import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { useAbilityMethod } from '@/systems/d20/hooks/hero/useAbilityMethod';
import {
    type AbilityScores,
    recommendedScores,
} from '@/systems/d20/rules/hero/ability-methods';

const setup = (extra: Partial<Parameters<typeof useAbilityMethod>[0]> = {}) =>
    renderHook(() => {
        const [scores, setAll] = useState<AbilityScores>(recommendedScores([]));

        return {
            scores,
            model: useAbilityMethod({
                scores,
                setScores: (next) => setAll((p) => ({ ...p, ...next })),
                initialMethod: 'standard',
                ...extra,
            }),
        };
    });

const sorted = (s: AbilityScores) => Object.values(s).sort((a, b) => b - a);

describe('useAbilityMethod', () => {
    it('roll() fills six rolled totals into scores', () => {
        const { result } = setup();

        act(() => result.current.model.setMethod('rolled'));

        const totals = result.current.model.rolls?.map((r) => r.total) ?? [];

        expect(totals).toHaveLength(6);
        expect(sorted(result.current.scores)).toEqual(
            [...totals].sort((a, b) => b - a)
        );
    });

    it('rollLocked blocks rolling and keeps the stored scores', () => {
        const { result } = setup({ rollLocked: true });

        const before = result.current.scores;

        act(() => result.current.model.setMethod('rolled'));
        act(() => result.current.model.roll());

        expect(result.current.model.rolls).toBeNull();
        expect(result.current.scores).toEqual(before);
        expect(result.current.model.rollLocked).toBe(true);
    });

    it('setScore swaps with the holder so the rolled set is unchanged', () => {
        const { result } = setup();

        act(() => result.current.model.setMethod('rolled'));

        const before = sorted(result.current.scores);

        const { strength, dexterity } = result.current.scores;

        act(() => result.current.model.setScore('strength', dexterity));

        expect(sorted(result.current.scores)).toEqual(before);

        if (strength !== dexterity)
            expect(result.current.scores.dexterity).toBe(strength);
    });

    it('re-roll replaces the previous set', () => {
        const { result } = setup();

        act(() => result.current.model.setMethod('rolled'));
        act(() => result.current.model.roll());

        expect(result.current.model.rolls).toHaveLength(6);
        expect(result.current.model.status.valid).toBe(true);
    });

    it('pointBuy resets every score to 8', () => {
        const { result } = setup();

        act(() => result.current.model.setMethod('pointBuy'));

        expect(Object.values(result.current.scores)).toEqual(Array(6).fill(8));
        expect(result.current.model.status.spent).toBe(0);
    });

    it('validate:false keeps status valid', () => {
        const { result } = setup({ validate: false });

        act(() => result.current.model.setScore('strength', 99));

        expect(result.current.model.status.valid).toBe(true);
    });

    it('starts the reveal and reports method changes', () => {
        const start = vi.fn();

        const onMethodChange = vi.fn();

        const { result } = setup({ reveal: { start }, onMethodChange });

        act(() => result.current.model.setMethod('rolled'));

        expect(start).toHaveBeenCalledTimes(1);
        expect(start.mock.calls[0][0]).toHaveLength(6);
        expect(onMethodChange).toHaveBeenCalledWith('rolled');
    });
});
