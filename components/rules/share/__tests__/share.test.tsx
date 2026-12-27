// @vitest-environment happy-dom
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ExportDialog } from '../ExportDialog';
import { ImportDialog } from '../ImportDialog';
import { MechanicActions, RulesActionsProvider } from '../MechanicActions';
import { ShareMenu } from '../ShareMenu';

import '@/lib/test/install-systems';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api/client';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { PACK_LIMITS } from '@/lib/utils/rules/share/limits';
import type { PlanEntry } from '@/lib/utils/rules/share/plan';
import common from '@/messages/en/common.json';
import rulesShare from '@/messages/en/rulesShare.json';

const api = vi.hoisted(() => ({
    getRulesPack: vi.fn(),
    previewRulesPack: vi.fn(),
    addRulesPack: vi.fn(),
    listOwnCampaigns: vi.fn(),
}));

vi.mock('@/lib/api/rules-share', () => api);
vi.mock('@/lib/hooks/auth/useSessionUser', () => ({
    useSessionUser: () => ({ id: 'me' }),
}));
vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({
        data: {
            customMechanics: { list: [{ id: 'm1', name: 'Горда кров' }] },
            scales: { list: [{ id: 'dread', name: 'Dread' }] },
        },
        isLoading: false,
        error: null,
    }),
}));

const download = vi.hoisted(() => vi.fn());

vi.mock('@/lib/utils/common/browser/download-text', () => ({
    downloadText: download,
}));

const entry = (key: string, over: Partial<PlanEntry>): PlanEntry => ({
    key,
    kind: 'mechanic',
    name: key,
    allowed: ['take', 'skip'],
    choice: 'take',
    same: false,
    needs: [],
    problems: [],
    warnings: [],
    ...over,
});

const ENTRIES = [
    entry('Fresh', {}),
    entry('Clash', {
        kind: 'scale',
        allowed: ['separate', 'existing', 'skip'],
        choice: 'separate',
    }),
    entry('Blocked', {
        allowed: ['skip'],
        choice: 'skip',
        problems: [{ code: 'refMissing', names: ['Ogre'] }],
    }),
];

const preview = () => ({
    plan: {
        entries: ENTRIES,
        room: { mechanic: 5, scale: 4, condition: 3 },
        foreignSystem: false,
    },
    basis: 'b1',
    texts: { Fresh: ['When the turn starts'] },
});

const mount = (ui: React.ReactElement) =>
    render(
        <NextIntlClientProvider
            locale="en"
            messages={{ common, rulesShare }}
            onError={() => {}}
        >
            <QueryClientProvider
                client={
                    new QueryClient({
                        defaultOptions: { queries: { retry: false } },
                    })
                }
            >
                <ConfirmProvider>{ui}</ConfirmProvider>
            </QueryClientProvider>
        </NextIntlClientProvider>
    );

const pickFile = (content: string, size?: number) => {
    const file = new File([content], 'rules.json');

    if (size) Object.defineProperty(file, 'size', { value: size });

    fireEvent.change(screen.getByLabelText('Pick a file', { selector: 'input' }), {
        target: { files: [file] },
    });
};

const openImport = async () => {
    mount(<ImportDialog campaignId="c1" from="file" onClose={vi.fn()} />);
    pickFile('{"v":1}');
    await screen.findByText('Fresh');
};

const addButton = () =>
    screen.getByRole('button', { name: 'Add' }) as HTMLButtonElement;

enableRealIntl();

beforeEach(() => {
    api.previewRulesPack.mockImplementation(async () => preview());
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
});

describe('import dialog', () => {
    it('refuses a too big file and a non-JSON one without a request', async () => {
        mount(<ImportDialog campaignId="c1" from="file" onClose={vi.fn()} />);

        pickFile('{}', PACK_LIMITS.bytes + 1);
        await screen.findByText('The file is larger than 256 KB');

        pickFile('not json');
        await screen.findByText('This is not a rules file');

        expect(api.previewRulesPack).not.toHaveBeenCalled();
    });

    it('shows cards: a free entry, a clash and a blocked one', async () => {
        await openImport();

        expect(document.querySelector('table')).toBeNull();
        expect(screen.getByText('When the turn starts')).toBeTruthy();
        expect(screen.getByText('Not found: Ogre')).toBeTruthy();
        expect(screen.queryByRole('radiogroup', { name: 'Blocked' })).toBeNull();
        expect(
            screen.getAllByText('Entries are added switched off, enable them in the list')
        ).toHaveLength(1);
    });

    it('asks again with the choice and adds with the basis', async () => {
        api.addRulesPack.mockResolvedValue({
            added: { mechanics: 1, scales: 0, conditions: 0 },
        });
        await openImport();

        fireEvent.click(
            within(screen.getByRole('radiogroup', { name: 'Clash' })).getByRole(
                'radio',
                { name: 'Existing' }
            )
        );
        expect(addButton().disabled).toBe(true);
        await waitFor(() =>
            expect(api.previewRulesPack).toHaveBeenLastCalledWith('c1', {
                pack: { v: 1 },
                choices: { Clash: 'existing' },
            })
        );
        await waitFor(() => expect(addButton().disabled).toBe(false));
        fireEvent.click(addButton());

        await waitFor(() =>
            expect(api.addRulesPack).toHaveBeenCalledWith('c1', {
                pack: { v: 1 },
                choices: { Fresh: 'take', Clash: 'existing', Blocked: 'skip' },
                basis: 'b1',
            })
        );
    });

    it('asks for a new plan when the rules changed', async () => {
        api.addRulesPack.mockRejectedValue(
            new ApiError('x', 409, '/', null, API_ERRORS.RULES_CHANGED)
        );
        await openImport();
        await waitFor(() => expect(addButton().disabled).toBe(false));
        fireEvent.click(addButton());

        await screen.findByText('The rules have just changed, check again');
        expect(api.previewRulesPack).toHaveBeenCalledTimes(2);
    });

    it('keeps the plan and the choices beside an error', async () => {
        await openImport();
        api.previewRulesPack.mockRejectedValueOnce(new Error('slow down'));

        const existing = () =>
            within(screen.getByRole('radiogroup', { name: 'Clash' })).getByRole(
                'radio',
                { name: 'Existing' }
            );

        fireEvent.click(existing());

        await screen.findByText('slow down');
        expect(screen.getByText('Fresh')).toBeTruthy();
        expect((existing() as HTMLInputElement).checked).toBe(true);
        expect(addButton().disabled).toBe(true);
    });

    it('takes the pack of another campaign the user runs', async () => {
        api.listOwnCampaigns.mockResolvedValue([
            { id: 'c1', name: 'Here', members: [{ userId: 'me', role: 'dm' }] },
            { id: 'c2', name: 'Other', members: [{ userId: 'me', role: 'dm' }] },
            { id: 'c3', name: 'Played', members: [{ userId: 'me', role: 'player' }] },
            {
                id: 'c4',
                name: 'Demo',
                demoOwnerId: 'me',
                members: [{ userId: 'me', role: 'dm' }],
            },
        ]);
        api.getRulesPack.mockResolvedValue({
            pack: { v: 1 },
            skipped: [],
        });
        mount(<ImportDialog campaignId="c1" from="campaign" onClose={vi.fn()} />);

        fireEvent.click(await screen.findByRole('button', { name: 'Other' }));

        await screen.findByText('Fresh');
        expect(api.getRulesPack).toHaveBeenCalledWith('c2');
        expect(screen.queryByRole('button', { name: 'Played' })).toBeNull();
        expect(screen.queryByRole('button', { name: 'Demo' })).toBeNull();
    });
});

describe('export dialog', () => {
    it('warns about a hidden scale and names the file', async () => {
        api.getRulesPack.mockResolvedValue({
            pack: { mechanics: [{ name: 'Горда кров' }], scales: [] },
            skipped: [],
            hidden: ['Dread'],
            iconsDropped: [],
        });
        mount(<ExportDialog campaignId="c1" onClose={vi.fn()} />);

        await screen.findByText(
            'The file holds hidden scales: Dread. Do not give it to the players.'
        );
        fireEvent.click(screen.getByRole('button', { name: 'Save' }));

        expect(download).toHaveBeenCalledWith(
            'rules-горда-кров.json',
            expect.any(String),
            'application/json'
        );
    });
});

describe('export dialog: everything at once', () => {
    it('clears and selects all', async () => {
        api.getRulesPack.mockResolvedValue({
            pack: { mechanics: [], scales: [] },
            skipped: [],
            hidden: [],
            iconsDropped: [],
        });
        mount(<ExportDialog campaignId="c1" onClose={vi.fn()} />);

        const checked = () =>
            screen
                .getAllByRole('checkbox')
                .filter((c) => c.getAttribute('aria-checked') === 'true');

        fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
        expect(checked()).toHaveLength(0);
        expect(
            (screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement)
                .disabled
        ).toBe(true);

        fireEvent.click(screen.getByRole('button', { name: 'Select all' }));
        expect(checked()).toHaveLength(2);
    });
});

describe('export dialog: what stays behind', () => {
    it('says why', async () => {
        api.getRulesPack.mockResolvedValue({
            pack: { mechanics: [], scales: [] },
            skipped: [{ name: 'Wolf call', problem: { code: 'foreignId' } }],
            hidden: [],
            iconsDropped: [],
        });
        mount(<ExportDialog campaignId="c1" onClose={vi.fn()} />);

        await screen.findByText(
            `Left out of the file: Wolf call. ${rulesShare.problems.foreignId}`
        );
    });
});

describe('share menu', () => {
    it('keeps imports off while the rules have unsaved changes', async () => {
        mount(<ShareMenu campaignId="c1" unsaved />);

        fireEvent.keyDown(screen.getByRole('button', { name: 'Exchange' }), {
            key: 'Enter',
        });

        const off = await screen.findByRole('menuitem', { name: 'From a file' });

        expect(off.getAttribute('aria-disabled')).toBe('true');
        expect(
            screen.getByRole('menuitem', { name: 'Save to a file' }).getAttribute(
                'aria-disabled'
            )
        ).toBeNull();
        expect(
            screen.getByText('Save or discard the unsaved rule changes first.')
        ).toBeTruthy();
    });
});

describe('actions above the mechanics', () => {
    const show = (offered: { exchange: boolean; describe: boolean }) =>
        mount(
            <RulesActionsProvider value={offered}>
                <MechanicActions campaignId="c1" unsaved={false} />
            </RulesActionsProvider>
        );

    it('links to the assistant and keeps the exchange', () => {
        show({ exchange: true, describe: true });

        expect(
            screen
                .getByRole('link', { name: 'Describe in words' })
                .getAttribute('href')
        ).toBe('/campaigns/c1/dm/assistant?ask=mechanic');
        expect(screen.getByRole('button', { name: 'Exchange' })).toBeTruthy();
    });

    it('has no AI link without the feature and nothing in a demo copy', () => {
        show({ exchange: true, describe: false });
        expect(screen.queryByRole('link')).toBeNull();
        cleanup();

        show({ exchange: false, describe: false });
        expect(screen.queryByRole('button')).toBeNull();
    });
});
