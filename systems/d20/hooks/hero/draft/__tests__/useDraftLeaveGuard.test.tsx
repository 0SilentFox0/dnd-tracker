// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useDraftLeaveGuard } from '../useDraftLeaveGuard';

import { emptyDraft } from '@/systems/d20/hooks/hero/draft/form-helpers';
import type { DraftInput } from '@/types/characters';

const guard = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useUnsavedChangesGuard: guard,
    useFormGuard: (dirty: boolean, saved: boolean) => guard(dirty && !saved),
}));

const blank = emptyDraft('en');

const stored: DraftInput = { ...blank, name: 'Aria', race: 'Elf' };

type Args = Parameters<typeof useDraftLeaveGuard>[0];

const setup = (first: Partial<Args> = {}) => {
    const { rerender } = renderHook(
        (over: Partial<Args>) =>
            useDraftLeaveGuard({
                initial: undefined,
                values: blank,
                stepIndex: 0,
                saved: false,
                ...first,
                ...over,
            }),
        { initialProps: {} }
    );

    return (over: Partial<Args> = {}) => {
        rerender(over);

        return guard.mock.lastCall?.[0] as boolean;
    };
};

describe('useDraftLeaveGuard', () => {
    beforeEach(() => void guard.mockClear());

    it('a new hero: quiet with the race and class filled in by themselves, asks after typing or a step', () => {
        const picked = { ...blank, race: 'Elf', classId: 'c1', class: 'Mage' };

        expect(setup()({ values: picked })).toBe(false);
        expect(setup()({ values: { ...picked, name: 'A' } })).toBe(true);
        expect(setup()({ values: { ...picked, background: 'Born' } })).toBe(
            true
        );
        expect(setup()({ values: picked, stepIndex: 1 })).toBe(true);
    });

    it('text that was typed and erased still counts, a sent draft does not', () => {
        const at = setup();

        at({ values: { ...blank, name: 'A' } });
        expect(at({ values: blank })).toBe(true);
        expect(at({ values: blank, saved: true })).toBe(false);
    });

    it('a rolled hero is quiet until something in it is changed', () => {
        const at = setup({ initial: 'generate' });

        expect(at({ values: stored })).toBe(false);
        expect(at({ values: { ...stored, name: 'Lira' } })).toBe(true);
    });

    it('a stored draft may be read step by step, only a change asks', () => {
        const at = setup({ initial: stored, values: { ...stored } });

        expect(at({ stepIndex: 2 })).toBe(false);
        expect(at({ values: { ...stored, race: 'Dwarf' } })).toBe(true);
    });
});
