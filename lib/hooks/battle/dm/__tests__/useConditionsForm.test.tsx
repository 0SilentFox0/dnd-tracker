// @vitest-environment happy-dom

import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { MAX_EXHAUSTION } from '@/systems/d20/constants/exhaustion';
import { useConditionsForm } from '@/lib/hooks/battle/dm/useConditionsForm';
import { hero } from '@/lib/server/battles/__tests__/mutations/fixtures';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import { ruleSystemOf } from '@/lib/utils/rules/systems';

const vocab = ruleSystemOf(DEFAULT_RULES).conditionSet.form;

const setup = (opts: Partial<Parameters<typeof useConditionsForm>[0]> = {}) => {
    const onSubmit = vi.fn();

    const view = renderHook(() =>
        useConditionsForm({
            participant: hero,
            firstKey: 'prone',
            hasSources: true,
            vocab,
            onSubmit,
            ...opts,
        })
    );

    return { ...view, onSubmit };
};

describe('useConditionsForm', () => {
    it('defaults the save ability from the vocabulary', () => {
        expect(setup().result.current.values.saveAbility).toBe('constitution');
    });

    it('shows a source only for sourced conditions', () => {
        const { result } = setup();

        expect(result.current.showSource).toBe(false);

        act(() => result.current.set.selected('frightened'));

        expect(result.current.showSource).toBe(true);
    });

    it('hides the source without vocabulary or without sources', () => {
        const none = setup({ vocab: undefined, firstKey: 'frightened' });

        expect(none.result.current.showSource).toBe(false);

        const noSources = setup({ firstKey: 'charmed', hasSources: false });

        expect(noSources.result.current.showSource).toBe(false);
    });

    it('limits levels of a leveled condition and submits them', () => {
        const { result, onSubmit } = setup({ firstKey: 'exhaustion' });

        expect(result.current.levelsMax).toBe(MAX_EXHAUSTION);

        act(() => result.current.set.levels(String(MAX_EXHAUSTION + 1)));

        expect(result.current.valid).toBe(false);

        act(() => result.current.set.levels('2'));
        act(() => result.current.apply());

        expect(onSubmit).toHaveBeenCalledWith(
            expect.objectContaining({ condition: 'exhaustion', levels: 2 })
        );
    });

    it('has no levels for a plain condition', () => {
        expect(setup().result.current.levelsMax).toBeUndefined();
    });
});
