// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { createFormCarry, usePageForm } from '../usePageForm';
import { useScenarioEditSession } from '../useScenarioEditSession';

import type { LegendEntry, ScenarioPage } from '@/types/campaign/scenario';

const page = {
    kind: 'scene',
    title: 'Монастир',
    subtitle: null,
    arc: null,
    status: 'draft',
    characterId: null,
} as ScenarioPage;

const legend: LegendEntry[] = [{ kind: 'read', label: 'a' }];

describe('usePageForm over an editor remount', () => {
    it('keeps unsaved fields the server left alone and takes the changed ones', () => {
        const carry = createFormCarry();

        const first = renderHook(() => usePageForm(page, legend, carry));

        act(() => first.result.current.set('title', 'Мій заголовок'));
        act(() => first.result.current.set('arc', 'Моя арка'));
        act(() => first.result.current.legend.patch(0, { label: 'b' }));
        first.unmount();

        // an applied proposal: new arc, same title and legend
        const applied = { ...page, arc: 'З пропозиції' };

        const { result } = renderHook(() =>
            usePageForm(applied, [...legend], carry)
        );

        expect(result.current.values.title).toBe('Мій заголовок');
        expect(result.current.values.arc).toBe('З пропозиції');
        expect(result.current.legend.items[0].label).toBe('b');
        expect(result.current.dirty).toBe(true);
    });

    it('forgets them when edit mode ends, not when the page is rebased', () => {
        const { result } = renderHook(() => useScenarioEditSession());

        const kept = { values: {}, legend: [], base: {} } as never;

        act(() => result.current.start(page));
        result.current.formCarry.set(kept);
        act(() => result.current.rebase({ ...page, version: 2 }));
        expect(result.current.formCarry.get()).toBe(kept);

        act(() => result.current.stop());
        expect(result.current.formCarry.get()).toBeNull();
    });
});
