// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/components/systems/registry';
import '@/lib/test/install-systems';
import { usePresetDraft } from '@/lib/hooks/rule-presets';
import type { RulesFormState } from '@/lib/hooks/rules-form';
import { IntlWrapper } from '@/lib/i18n/test/intl-wrapper';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { initialRules } from '@/lib/utils/rules/initial-rules';
import { paymentChanged } from '@/lib/utils/rules/magic-layers/payment-lock';
import { parseRules } from '@/lib/utils/rules/schema';

enableRealIntl();

const notify = vi.fn();

vi.mock(import('@/lib/hooks/common'), async (importOriginal) => ({
    ...(await importOriginal()),
    useNotify: () => notify,
}));

const stored = parseRules(initialRules({ key: 'dnd5e' }));

const draft = () => {
    const set = vi.fn();

    const form: RulesFormState = {
        campaignId: 'c1',
        data: stored,
        stored,
        isDirty: false,
        set,
    };

    const view = renderHook(() => usePresetDraft(form), {
        wrapper: IntlWrapper,
    });

    return { set, view };
};

afterEach(cleanup);

describe('usePresetDraft', () => {
    it('writes the draft only after the confirmation', () => {
        const { set, view } = draft();

        act(() => view.result.current.choose('manaThreeActions'));

        expect(set).not.toHaveBeenCalled();
        expect(view.result.current.pending?.changed).toEqual([
            'actionBudgets',
            'magicLayers',
        ]);

        act(() => view.result.current.confirm());

        expect(set.mock.calls.map(([key]) => key)).toEqual([
            'actionBudgets',
            'magicLayers',
        ]);
        expect(view.result.current.pending).toBeNull();
    });

    it('writes nothing when cancelled', () => {
        const { set, view } = draft();

        act(() => view.result.current.choose('darkRoad'));
        act(() => view.result.current.cancel());

        expect(set).not.toHaveBeenCalled();
        expect(view.result.current.pending).toBeNull();
    });

    it('changes the payment, so the save asks about the heroes', () => {
        const { view } = draft();

        act(() => view.result.current.choose('manaThreeActions'));

        const rules = view.result.current.pending!.rules;

        expect(paymentChanged(stored, rules)).toBe(true);
    });

    it('says so when the rules are already standard', () => {
        const { view } = draft();

        act(() => view.result.current.choose('standard'));

        expect(notify).toHaveBeenCalled();
        expect(view.result.current.pending).toBeNull();
    });
});
