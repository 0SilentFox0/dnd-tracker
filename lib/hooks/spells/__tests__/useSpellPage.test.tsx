// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { spellKeys } from '@/lib/hooks/spells';
import { useSpellPage } from '@/lib/hooks/spells/useSpellPage';
import { unitKeys } from '@/lib/hooks/units';
import type { Spell } from '@/types/content/spells';

afterEach(cleanup);

const spell = {
    id: 's1',
    name: 'Bolt',
    level: 1,
    description: null,
    groupId: null,
    icon: null,
    dice: 2,
    cost: 'action',
    targeting: { kind: 'enemy' },
    resolution: { kind: 'auto' },
    spellEffects: [],
    raceModifiers: [],
} as unknown as Spell;

function setup() {
    const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });

    qc.setQueryData(spellKeys.detail('c1', 's1'), spell);
    qc.setQueryData(spellKeys.groups('c1'), [{ id: 'g1', name: 'Fire' }]);
    qc.setQueryData(unitKeys.knowing('c1', 's1'), [
        { id: 'u1', name: 'Mage', avatar: null },
    ]);

    const wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );

    return renderHook(() => useSpellPage('c1', 's1'), { wrapper });
}

describe('useSpellPage', () => {
    it('derives card and flow models and exposes seeded data', () => {
        const { result } = setup();

        expect(result.current.card?.name).toBe('Bolt');
        expect(result.current.flow?.mode).toBe('rules');
        expect(result.current.groups).toHaveLength(1);
        expect(result.current.knownBy.map((u) => u.id)).toEqual(['u1']);
    });

    it('builds hrefs', () => {
        const { hrefs } = setup().result.current;

        expect(hrefs.edit).toBe('/campaigns/c1/dm/spells/s1/edit');
        expect(hrefs.print).toContain('?spell=s1');
        expect(hrefs.unit('u9')).toBe('/campaigns/c1/dm/units/u9');
    });
});
