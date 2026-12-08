// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const getSpellsByIds = vi.hoisted(() =>
    vi.fn(async () => [
        { id: 's1', name: 'Fire Bolt', level: 0 },
        { id: 's2', name: 'Fireball', level: 3 },
    ])
);

vi.mock('@/lib/api/spells', () => ({ getSpellsByIds }));

import { useUnitSpellIndex } from '../useUnitSpellIndex';

function setup() {
    const qc = new QueryClient();

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );

    return wrapper;
}

describe('useUnitSpellIndex', () => {
    beforeEach(() => getSpellsByIds.mockClear());

    it('resolves spells by id and returns undefined for unknown ids', async () => {
        const { result } = renderHook(() => useUnitSpellIndex('c1', ['s1', 's2']), {
            wrapper: setup(),
        });

        await waitFor(() => expect(result.current('s2')?.name).toBe('Fireball'));
        expect(result.current('gone')).toBeUndefined();
    });

    it('requests only the referenced ids, once, and keeps a stable lookup', async () => {
        const wrapper = setup();

        const a = renderHook(() => useUnitSpellIndex('c1', ['s2', 's1']), { wrapper });

        const b = renderHook(() => useUnitSpellIndex('c1', ['s1', 's2']), { wrapper });

        await waitFor(() => expect(a.result.current('s1')).toBeDefined());

        const first = a.result.current;

        a.rerender();
        expect(a.result.current).toBe(first);
        expect(b.result.current('s1')?.name).toBe('Fire Bolt');
        expect(getSpellsByIds).toHaveBeenCalledTimes(1);
        expect(getSpellsByIds).toHaveBeenCalledWith('c1', ['s1', 's2']);
    });

    it('does not request anything without ids', () => {
        renderHook(() => useUnitSpellIndex('c1', []), { wrapper: setup() });
        expect(getSpellsByIds).not.toHaveBeenCalled();
    });
});
