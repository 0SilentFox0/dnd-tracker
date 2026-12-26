// @vitest-environment happy-dom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/lib/test/install-systems';
import { FeatForm } from '@/components/feats/FeatForm';
import type { FeatFormChoicesProps } from '@/components/systems/types';
import type { FeatEntry } from '@/types/content/feats';

const mutate = vi.fn();

const failed = vi.hoisted(() => ({ error: null as Error | null }));

vi.mock(
    '@/components/ui/select-field',
    () => import('@/components/ui/__tests__/select-field-mock')
);

vi.mock('@/components/content-import/shared/SourceNotes', () => ({
    SourceNotes: () => null,
}));
vi.mock('@/lib/hooks/common/confirm/useConfirm', () => ({
    useConfirm: () => async () => true,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/hooks/common', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/hooks/common')>()),
    useNavigateFresh: () => vi.fn(),
}));
vi.mock('@/lib/hooks/common/confirm/useNotify', () => ({
    useNotify: () => vi.fn(),
}));

const rules = vi.hoisted(() => ({ system: 'dnd5e' }));

vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: { system: { key: rules.system } } }),
    useCampaignSystemSelection: () => ({ key: rules.system }),
}));
vi.mock('@/components/systems', async () => {
    const { FeatPrerequisiteFields } = await vi.importActual<
        typeof import('@/systems/d20/ui/hero/feat/FeatPrerequisiteFields')
    >('@/systems/d20/ui/hero/feat/FeatPrerequisiteFields');

    return {
        systemUiOf: (key: string) =>
            key === 'dnd5e'
                ? {
                      hero: {
                          FeatFormTabs: {
                              Prerequisite: FeatPrerequisiteFields,
                              Choices: ({ form }: FeatFormChoicesProps) => (
                                  <div data-testid="choice-editor">
                                      {form.data.name}
                                  </div>
                              ),
                          },
                      },
                  }
                : {},
    };
});
vi.mock('@/lib/hooks/feats/useFeats', () => ({
    useUpdateFeat: () => ({
        mutateAsync: mutate,
        isPending: false,
        error: failed.error,
    }),
}));
vi.mock('@/lib/hooks/abilities', () => ({
    useAbilityValidity: () => ({ valid: true, errors: 0, setErrors: vi.fn() }),
}));
vi.mock('@/components/abilities', async () => ({
    AbilityFormActions: (
        await vi.importActual<
            typeof import('@/components/abilities/editor/AbilityFormActions')
        >('@/components/abilities/editor/AbilityFormActions')
    ).AbilityFormActions,
    AbilityListEditor: () => <div data-testid="ability-editor" />,
    withAbilityErrors: (label: string) => label,
}));

const feat: FeatEntry = {
    id: 'f1',
    name: 'Grappler',
    icon: null,
    type: 'general',
    prerequisite: { level: 4 },
    repeatable: false,
    description: null,
    abilities: [],
    choices: [],
};

describe('FeatForm', () => {
    afterEach(() => {
        cleanup();
        mutate.mockClear();
        rules.system = 'dnd5e';
        failed.error = null;
    });

    it('edits type, prerequisites and repeatable, then submits', () => {
        render(<FeatForm campaignId="c1" feat={feat} />);

        fireEvent.change(screen.getByLabelText('feats.form.type'), {
            target: { value: 'origin' },
        });
        fireEvent.change(screen.getByLabelText('feats.form.minLevel'), {
            target: { value: '' },
        });
        fireEvent.click(
            screen.getByRole('checkbox', { name: 'feats.form.repeatable' })
        );
        fireEvent.submit(
            document.getElementById('feat-form') as HTMLFormElement
        );

        expect(mutate.mock.calls[0][0]).toMatchObject({
            featId: 'f1',
            data: { type: 'origin', prerequisite: {}, repeatable: true },
        });
    });

    it('the choices tab is the part of the system', () => {
        render(<FeatForm campaignId="c1" feat={feat} />);

        expect(screen.getByTestId('choice-editor').textContent).toBe(
            'Grappler'
        );
    });

    it('hides the XP fields in d20 systems', () => {
        render(<FeatForm campaignId="c1" feat={feat} />);

        expect(screen.queryByLabelText('feats.form.xpCost')).toBeNull();
        expect(screen.queryByLabelText('feats.form.maxRank')).toBeNull();
        expect(screen.getByLabelText('feats.form.type')).toBeTruthy();
    });

    it('in wfrp shows XP cost and max rank, hides type, level prerequisite and choices', () => {
        rules.system = 'wfrp';

        render(<FeatForm campaignId="c1" feat={feat} />);

        expect(screen.queryByLabelText('feats.form.type')).toBeNull();
        expect(screen.queryByLabelText('feats.form.minLevel')).toBeNull();
        expect(screen.queryByTestId('choice-editor')).toBeNull();

        fireEvent.change(screen.getByLabelText('feats.form.xpCost'), {
            target: { value: '100' },
        });
        fireEvent.change(screen.getByLabelText('feats.form.maxRank'), {
            target: { value: '3' },
        });
        fireEvent.submit(
            document.getElementById('feat-form') as HTMLFormElement
        );

        expect(mutate.mock.calls[0][0]).toMatchObject({
            featId: 'f1',
            data: { xpCost: 100, maxRank: 3 },
        });
    });

    it('says why a save failed', () => {
        failed.error = new Error('Name is taken');

        render(<FeatForm campaignId="c1" feat={feat} />);

        expect(screen.getByText('Name is taken')).toBeTruthy();
    });
});
