// @vitest-environment happy-dom
import type { ReactElement } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { sheetFixture } from '../../__tests__/sheet-fixture';
import { ProfileProvider } from '../../ProfileContext';
import { ResourcesDialog } from '../ResourcesDialog';

import '@/lib/test/install-systems';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import type { SheetRest } from '@/types/characters/sheet';

const h = vi.hoisted(() => ({
    edit: { mutateOk: vi.fn(async () => true), isPending: false },
}));

vi.mock('@/lib/hooks/characters', async (orig) => ({
    ...(await orig<object>()),
    useEditResources: () => h.edit,
}));

const renderDialog = (ui: ReactElement) =>
    renderWithConfirm(
        <QueryClientProvider client={new QueryClient()}>
            {ui}
        </QueryClientProvider>
    );

const rest: SheetRest = {
    persist: true,
    hp: { current: 10, max: 20, temp: 0 },
    dead: false,
    exhaustion: 0,
    shortRestOpen: false,
    hitDice: [],
    charges: [
        {
            key: 'pool:item:wand',
            name: 'Wand of Magic Missiles',
            uses: 7,
            used: 2,
            rest: 'long',
        },
        {
            key: 'artifact:x:rage',
            name: 'Rage',
            uses: 3,
            used: 1,
            rest: 'long',
        },
        {
            key: 'pool:grant:feat%3Amagic-initiate:sp-guidance',
            name: 'Magic Initiate: Guidance',
            uses: 1,
            used: 1,
            rest: 'long',
        },
        {
            key: 'pool:consumable:scroll-stack',
            name: 'Spell Scroll',
            uses: 1,
            used: 0,
            rest: null,
        },
    ],
    arcaneRecovery: null,
    inspiration: null,
    xp: null,
};

afterEach(cleanup);

describe('ResourcesDialog: persistent charges', () => {
    it('lists item and spell grant pools but excludes consumables, then saves changed use counts', () => {
        mockMatchMedia(false);
        renderDialog(
            <ProfileProvider
                campaignId="c"
                characterId="ch"
                sheet={{ ...sheetFixture, rest }}
                canEdit={false}
            >
                <ResourcesDialog rest={rest} open onOpenChange={vi.fn()} />
            </ProfileProvider>
        );

        expect(
            screen.getByLabelText(
                'rest.resources.chargeSpent {"name":"Magic Initiate: Guidance"}'
            )
        ).toBeTruthy();
        expect(
            screen.queryByLabelText(
                'rest.resources.chargeSpent {"name":"Spell Scroll"}'
            )
        ).toBeNull();
        expect(
            screen.queryByLabelText(
                'rest.resources.chargeSpent {"name":"Rage"}'
            )
        ).toBeNull();

        const input = screen.getByLabelText(
            'rest.resources.chargeSpent {"name":"Wand of Magic Missiles"}'
        );

        fireEvent.change(input, { target: { value: '0' } });
        fireEvent.change(
            screen.getByLabelText(
                'rest.resources.chargeSpent {"name":"Magic Initiate: Guidance"}'
            ),
            { target: { value: '0' } }
        );

        const form = input.closest('form');

        if (!form) throw new Error('Resources form missing');

        fireEvent.submit(form);

        expect(h.edit.mutateOk).toHaveBeenCalledWith({
            charges: {
                'pool:item:wand': 0,
                'pool:grant:feat%3Amagic-initiate:sp-guidance': 0,
            },
        });
    });
});

describe('ResourcesDialog: only what the DM changed', () => {
    const ui = (value: SheetRest, onOpenChange: (open: boolean) => void) => (
        <QueryClientProvider client={new QueryClient()}>
            <ProfileProvider
                campaignId="c"
                characterId="ch"
                sheet={{ ...sheetFixture, rest: value }}
                canEdit={false}
            >
                <ResourcesDialog
                    rest={value}
                    open
                    onOpenChange={onOpenChange}
                />
            </ProfileProvider>
        </QueryClientProvider>
    );

    const submit = () =>
        fireEvent.submit(document.getElementById('resources-edit-form')!);

    it('keeps damage and a used charge that happened while the dialog was open', () => {
        mockMatchMedia(false);
        h.edit.mutateOk.mockClear();

        const { rerender } = renderWithConfirm(ui(rest, vi.fn()));

        rerender(
            <ConfirmProvider>
                {ui(
                    {
                        ...rest,
                        hp: { current: 3, max: 20, temp: 0 },
                        charges: rest.charges.map((c) => ({
                            ...c,
                            used: c.used + 1,
                        })),
                    },
                    vi.fn()
                )}
            </ConfirmProvider>
        );
        fireEvent.change(
            screen.getByLabelText(
                'rest.resources.chargeSpent {"name":"Wand of Magic Missiles"}'
            ),
            { target: { value: '0' } }
        );
        submit();

        expect(h.edit.mutateOk).toHaveBeenCalledWith({
            charges: { 'pool:item:wand': 0 },
        });
    });

    it('closes an untouched dialog without a request', () => {
        mockMatchMedia(false);
        h.edit.mutateOk.mockClear();

        const onOpenChange = vi.fn();

        renderWithConfirm(ui(rest, onOpenChange));
        submit();

        expect(h.edit.mutateOk).not.toHaveBeenCalled();
        expect(onOpenChange).toHaveBeenCalledWith(false);
    });
});

describe('ResourcesDialog: wfrp Sin', () => {
    it('shows a Sin field only for wfrp and sends it on save', () => {
        mockMatchMedia(false);
        h.edit.mutateOk.mockClear();

        const wfrpSheet = {
            ...sheetFixture,
            rest,
            system: 'wfrp' as const,
            wfrp: {
                characteristics: [],
                wounds: { max: 10, breakdown: [] },
                move: { value: 4, walkYd: 8, runYd: 16 },
                skills: [],
                fate: 2,
                fortune: 2,
                sin: 2,
                corruption: { points: 0, threshold: 6, mutations: [] },
            },
        };

        renderDialog(
            <ProfileProvider
                campaignId="c"
                characterId="ch"
                sheet={wfrpSheet}
                canEdit={false}
            >
                <ResourcesDialog rest={rest} open onOpenChange={vi.fn()} />
            </ProfileProvider>
        );

        const input = screen.getByLabelText('rest.resources.sin');

        fireEvent.change(input, { target: { value: '5' } });

        const form = input.closest('form');

        if (!form) throw new Error('Resources form missing');

        fireEvent.submit(form);

        expect(
            screen.getByLabelText(/^rest\.resources\.hp .*stats\.wounds/)
        ).toBeTruthy();
        expect(h.edit.mutateOk).toHaveBeenCalledWith(
            expect.objectContaining({
                pools: expect.objectContaining({ sin: 5 }),
            })
        );
    });

    it('d20 has no Sin field', () => {
        mockMatchMedia(false);
        renderDialog(
            <ProfileProvider
                campaignId="c"
                characterId="ch"
                sheet={{ ...sheetFixture, rest }}
                canEdit={false}
            >
                <ResourcesDialog rest={rest} open onOpenChange={vi.fn()} />
            </ProfileProvider>
        );

        expect(screen.queryByLabelText('rest.resources.sin')).toBeNull();
    });
});
