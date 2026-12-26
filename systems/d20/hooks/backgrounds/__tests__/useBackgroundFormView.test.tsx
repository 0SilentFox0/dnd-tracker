// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useBackgroundFormView } from '@/systems/d20/hooks/backgrounds/useBackgroundFormView';
import type { BackgroundFormData } from '@/systems/d20/types/backgrounds';

const feats = vi.hoisted(() => ({ list: undefined as unknown }));

vi.mock('@/lib/hooks/feats', () => ({
    useFeats: () => ({ data: feats.list }),
}));

const data: BackgroundFormData = {
    name: 'Sage',
    icon: null,
    description: null,
    choices: [],
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: null,
    equipmentText: null,
};

beforeEach(() => {
    feats.list = undefined;
});

describe('useBackgroundFormView', () => {
    it('offers only origin feats as options', () => {
        feats.list = [
            { id: 'f1', name: 'Alert', type: 'origin' },
            { id: 'f2', name: 'Grappler', type: 'general' },
            { id: 'f3', name: 'Lucky', type: 'origin' },
        ];

        const { result } = renderHook(() =>
            useBackgroundFormView('c1', 'b1', data)
        );

        expect(result.current.originOptions).toEqual([
            { value: 'f1', label: 'Alert' },
            { value: 'f3', label: 'Lucky' },
        ]);
    });

    it('has no options while feats are not loaded', () => {
        const { result } = renderHook(() =>
            useBackgroundFormView('c1', 'b1', data)
        );

        expect(result.current.originOptions).toEqual([]);
    });

    it('builds the preview from the form data plus the background id', () => {
        const { result } = renderHook(() =>
            useBackgroundFormView('c1', 'b1', data)
        );

        expect(result.current.preview).toEqual({ id: 'b1', ...data });
    });

    it('keeps the options reference stable across rerenders with the same feats', () => {
        feats.list = [{ id: 'f1', name: 'Alert', type: 'origin' }];

        const { result, rerender } = renderHook(() =>
            useBackgroundFormView('c1', 'b1', data)
        );

        const first = result.current.originOptions;

        rerender();

        expect(result.current.originOptions).toBe(first);
    });
});
