// @vitest-environment happy-dom
import { useState } from 'react';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import srdRules from '@/data/templates/srd-5.2/rules.json';
import { useStartInitiative } from '@/lib/hooks/characters/quiz/useStartInitiative';
import { defaultCharacterFormData } from '@/lib/utils/characters/form/defaults';
import { parseRules } from '@/lib/utils/rules/schema';

const rules = vi.hoisted(() => vi.fn());

vi.mock('@/lib/hooks/campaigns', () => ({ useCampaignRules: rules }));

const setup = () =>
    renderHook(() => {
        const [data, setData] = useState(defaultCharacterFormData.combatStats);

        const set = (field: 'initiative', value: number) =>
            setData((prev) => ({ ...prev, [field]: value }));

        useStartInitiative('c', { data, set });

        return { data, set };
    });

const load = (raw: unknown) => rules.mockReturnValue({ data: parseRules(raw) });

describe('useStartInitiative', () => {
    beforeEach(() => void rules.mockReturnValue({ data: undefined }));

    it('a new hero starts from the minimum of the campaign, not from a fixed 10', () => {
        load(srdRules);
        expect(setup().result.current.data.initiative).toBe(0);
        load({ system: { key: 'homm' } });
        expect(setup().result.current.data.initiative).toBe(10);
    });

    it('a number the DM typed stays, before the rules load and after', () => {
        const { result, rerender } = setup();

        act(() => result.current.set('initiative', 14));
        load(srdRules);
        rerender();
        expect(result.current.data.initiative).toBe(14);

        load(srdRules);

        const loaded = setup();

        act(() => loaded.result.current.set('initiative', 10));
        loaded.rerender();
        expect(loaded.result.current.data.initiative).toBe(10);
    });
});
