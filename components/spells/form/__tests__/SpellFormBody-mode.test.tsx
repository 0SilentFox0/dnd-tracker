// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SpellFormBody } from '@/components/spells/form/forms/SpellFormBody';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { listOptions } from '@/components/ui/__tests__/radix-select';
import { defaultSpellForm } from '@/lib/utils/spells/model/form';

vi.mock('@/lib/hooks/abilities/useAbilityComposition', () => ({
    useAbilityComposition: () => ({ variables: [], offers: () => true }),
}));
vi.mock('@/lib/hooks/campaigns', () => ({
    useCampaignRules: () => ({ data: undefined }),
}));
vi.mock('@/lib/hooks/systems', () => ({
    useRuleSystem: () => ({ key: undefined, system: undefined }),
}));
vi.mock('@/components/spells/form/forms/SpellFormEffects', () => ({
    SpellFormEffects: () => <p>effects-form</p>,
}));

afterEach(cleanup);

const renderBody = (
    set = vi.fn(),
    executionMode: 'native' | 'utility' = 'native'
) => {
    mockMatchMedia(false);
    render(
        <SpellFormBody
            campaignId="c1"
            form={{
                data: { ...defaultSpellForm(), executionMode },
                set,
                normalise: vi.fn(),
            }}
            spellGroups={[]}
            submit={{ id: 'f', onSubmit: vi.fn() }}
        />
    );

    return set;
};

describe('SpellFormBody execution mode', () => {
    it('offers three modes and sets utility', async () => {
        const set = renderBody();

        const trigger = screen.getByLabelText(
            'spellEditor.body.execution.label'
        );

        const options = await listOptions(trigger);

        expect(options).toHaveLength(3);

        fireEvent.click(options[2]);

        expect(set).toHaveBeenCalledWith(
            expect.objectContaining({ executionMode: 'utility' })
        );
    });

    it('hides the effects tab for utility', () => {
        renderBody(vi.fn(), 'utility');

        expect(screen.queryByRole('tab', { name: /effects/ })).toBeNull();
    });
});

vi.mock('@/components/spells/form/fields/SpellFormPowerFields', async () => {
    const { useAbilityEditor, useErrorsUnder } = await vi.importActual<
        typeof import('@/components/abilities/editor/editor-context')
    >('@/components/abilities/editor/editor-context');

    return {
        SpellFormPowerFields: () => (
            <p data-testid="power">
                {useAbilityEditor().campaignId}:
                {useErrorsUnder('targeting.zone').length > 0 ? 'errors' : 'clean'}
            </p>
        ),
    };
});

describe('SpellFormBody power tab', () => {
    it('gives its fields the campaign and the errors of the zone', async () => {
        mockMatchMedia(false);

        const data = defaultSpellForm();

        render(
            <SpellFormBody
                campaignId="c1"
                form={{
                    data: {
                        ...data,
                        targeting: {
                            kind: 'template',
                            shape: 'circle',
                            size: 20,
                            side: 'enemy',
                            maxTargets: 5,
                            zone: {
                                rounds: 3,
                                onEnter: { effects: [{ kind: 'damage' }] },
                            },
                        } as never,
                    },
                    set: vi.fn(),
                    normalise: vi.fn(),
                }}
                spellGroups={[]}
                submit={{ id: 'f', onSubmit: vi.fn() }}
            />
        );

        fireEvent.mouseDown(screen.getByRole('tab', { name: /power/ }));

        expect((await screen.findByTestId('power')).textContent).toBe('c1:errors');
    });
});
