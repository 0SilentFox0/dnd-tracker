// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';

import {
    listOptions,
    pickOption,
} from '@/components/ui/__tests__/radix-select';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { characterKeys } from '@/lib/hooks/characters/keys';
import { updateBackground } from '@/systems/d20/api/backgrounds';
import { backgroundKeys } from '@/systems/d20/hooks/backgrounds';
import type { BackgroundData } from '@/systems/d20/types/backgrounds';
import type { Choice } from '@/systems/d20/types/choices';
import { BackgroundForm } from '@/systems/d20/ui/content/backgrounds/BackgroundForm';

const push = vi.fn();

const refresh = vi.fn();

const choices: Choice[] = [
    {
        id: 'skill',
        label: 'Навичка',
        level: 1,
        count: 1,
        kind: 'skill',
        skills: ['arcana', 'history'],
    },
];

vi.mock('@/lib/hooks/feats', () => ({
    useFeats: () => ({
        data: [
            { id: 'origin', name: 'Origin', type: 'origin' },
            { id: 'general', name: 'General', type: 'general' },
        ],
    }),
}));
vi.mock('@/systems/d20/api/backgrounds', () => ({ updateBackground: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }));
vi.mock('@/systems/d20/ui/hero/choices/editor/ChoiceListEditor', () => ({
    ChoiceListEditor: ({
        onValidityChange,
        onChange,
    }: {
        onValidityChange: (valid: boolean) => void;
        onChange: (value: Choice[]) => void;
    }) => (
        <>
            <button type="button" onClick={() => onValidityChange(false)}>
                Invalid choices
            </button>
            <button
                type="button"
                onClick={() => {
                    onChange(choices);
                    onValidityChange(true);
                }}
            >
                Valid choices
            </button>
        </>
    ),
}));

const background: BackgroundData = {
    id: 'b',
    name: 'Sage',
    icon: null,
    description: null,
    choices: [],
    skillProficiencies: [],
    toolProficiencies: [],
    originFeatId: null,
    equipmentText: null,
};

const clients: QueryClient[] = [];

function mount() {
    const client = new QueryClient({
        defaultOptions: {
            queries: { retry: false },
            mutations: { retry: false },
        },
    });

    clients.push(client);
    render(
        <QueryClientProvider client={client}>
            <ConfirmProvider>
                <BackgroundForm campaignId="c" background={background} />
            </ConfirmProvider>
        </QueryClientProvider>
    );

    return client;
}

function submit() {
    fireEvent.submit(
        document.getElementById('background-form') as HTMLFormElement
    );
}

afterEach(() => {
    cleanup();
    clients.splice(0).forEach((client) => client.clear());
    vi.resetAllMocks();
});

it('allows only origin feats and explains manual equipment', async () => {
    mount();

    const names = (
        await listOptions(screen.getByLabelText('backgrounds.form.origin'))
    ).map((o) => o.textContent);

    expect(names).toContain('Origin');
    expect(names).not.toContain('General');
    expect(screen.getByText(/backgrounds.form.equipmentNote/)).toBeTruthy();
});

it('blocks invalid choices, then saves one normalized domain body and navigates with refresh', async () => {
    vi.mocked(updateBackground).mockResolvedValue(background);

    const client = mount();

    client.setQueryData(backgroundKeys.list('c'), [background]);
    client.setQueryData(characterKeys.sheet('c'), {});
    fireEvent.click(screen.getByRole('button', { name: 'Invalid choices' }));
    expect(
        (
            screen.getByRole('button', {
                name: 'common.actions.save',
            }) as HTMLButtonElement
        ).disabled
    ).toBe(true);
    submit();
    expect(updateBackground).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Valid choices' }));
    fireEvent.change(screen.getByLabelText('backgrounds.form.name'), {
        target: { value: '  Scholar  ' },
    });
    fireEvent.change(screen.getByLabelText('backgrounds.form.description'), {
        target: { value: '  Lore  ' },
    });
    fireEvent.change(screen.getByLabelText('backgrounds.form.tools'), {
        target: { value: '  Flute  \n\n Dice ' },
    });
    fireEvent.blur(screen.getByLabelText('backgrounds.form.tools'));
    await pickOption(
        screen.getByLabelText('backgrounds.form.origin'),
        'Origin'
    );
    fireEvent.change(screen.getByLabelText('backgrounds.form.equipment'), {
        target: { value: '  Coins  ' },
    });
    submit();
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(updateBackground).toHaveBeenCalledExactlyOnceWith('c', 'b', {
        name: 'Scholar',
        description: '  Lore  ',
        choices,
        toolProficiencies: ['Flute', 'Dice'],
        originFeatId: 'origin',
        equipmentText: '  Coins  ',
        _base: expect.any(Object),
    });
    expect(push).toHaveBeenCalledExactlyOnceWith('/campaigns/c/dm/backgrounds');
    expect(push.mock.invocationCallOrder[0]).toBeLessThan(
        refresh.mock.invocationCallOrder[0]
    );
    expect(client.getQueryState(backgroundKeys.list('c'))?.isInvalidated).toBe(
        true
    );
    expect(client.getQueryState(characterKeys.sheet('c'))?.isInvalidated).toBe(
        true
    );
});

it('does not navigate on failure and enables another save', async () => {
    vi.mocked(updateBackground).mockRejectedValue(
        new Error('Mocked update failure')
    );
    mount();
    submit();
    await screen.findByText('backgrounds.form.saveError');
    expect(updateBackground).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
    fireEvent.click(
        screen.getByRole('button', { name: 'common.notify.gotIt' })
    );
    await waitFor(() =>
        expect(
            (
                screen.getByRole('button', {
                    name: 'common.actions.save',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(false)
    );
});

it('cancel returns to the list without mutation or refresh', () => {
    mount();
    fireEvent.click(
        screen.getByRole('button', { name: 'common.actions.cancel' })
    );
    expect(updateBackground).not.toHaveBeenCalled();
    expect(push).toHaveBeenCalledExactlyOnceWith('/campaigns/c/dm/backgrounds');
    expect(refresh).not.toHaveBeenCalled();
});

it('disables saving until the pending update settles', async () => {
    let resolveUpdate!: (value: BackgroundData) => void;

    vi.mocked(updateBackground).mockImplementation(
        () =>
            new Promise((resolve) => {
                resolveUpdate = resolve;
            })
    );
    mount();
    submit();
    await waitFor(() =>
        expect(
            (
                screen.getByRole('button', {
                    name: 'common.actions.saving',
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true)
    );
    fireEvent.click(
        screen.getByRole('button', { name: 'common.actions.saving' })
    );
    expect(updateBackground).toHaveBeenCalledTimes(1);
    expect(push).not.toHaveBeenCalled();
    await act(async () => resolveUpdate(background));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
});

it('has one save button outside the form that targets it', () => {
    mount();

    const save = screen.getAllByRole('button', { name: 'common.actions.save' });

    expect(save).toHaveLength(1);
    expect(save[0].getAttribute('form')).toBe('background-form');
    expect(save[0].closest('form')).toBeNull();
});
