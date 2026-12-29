// @vitest-environment happy-dom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { useCustomMechanics } from '@/lib/hooks/mechanics/useCustomMechanics';
import { parseRules } from '@/lib/utils/rules/schema';

const added = (key: string) => {
    const set = vi.fn();

    const data = parseRules({ system: { key } });

    const hook = renderHook(() =>
        useCustomMechanics({ campaignId: 'c', data, stored: data, isDirty: false, set })
    );

    act(() => hook.result.current.actions.add('courageCheck'));

    return set.mock.calls[0]?.[1].list.at(-1).ability.effects[0];
};

describe('useCustomMechanics', () => {
    it('builds a template with the rules of the draft', () => {
        expect(added('dnd5e').bonus).toEqual({ formula: 'wis_mod' });
        expect(added('wfrp').bonus).toBeUndefined();
    });
});
