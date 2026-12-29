// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { RulesHistoryDialog } from '../RulesHistoryDialog';

import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api/client';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import type { MagicConversion } from '@/types/magic-conversion';
import type {
    RulesVersionPreview,
    RulesVersionSummary,
} from '@/types/rules-history';

const api = vi.hoisted(() => ({
    list: vi.fn(),
    preview: vi.fn(),
    restore: vi.fn(),
}));

vi.mock('@/lib/api/rules-history', () => ({
    getRulesVersions: api.list,
    getRulesVersion: api.preview,
    restoreRulesVersion: api.restore,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ refresh: vi.fn() }),
}));

enableRealIntl();

const version = (
    number: number,
    over: Partial<RulesVersionSummary> = {}
): RulesVersionSummary => ({
    number,
    createdAt: '2026-12-26T12:00:00Z',
    updatedAt: '2026-12-26T12:00:00Z',
    source: 'dm',
    author: { id: 'u', displayName: 'Olena', avatar: null },
    restoredFrom: null,
    changed: ['criticals.critOn'],
    isCurrent: false,
    ...over,
});

const preview = (
    over: Partial<RulesVersionPreview> = {},
    restore: Partial<RulesVersionPreview['restore']> = {}
): RulesVersionPreview => ({
    number: 2,
    made: [],
    same: false,
    expected: 'h',
    conversion: null,
    restore: { changes: [], warnings: [], blocked: null, ...restore },
    ...over,
});

const onRestored = vi.fn();

async function open(isDirty = false) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    await renderWithIntl(
        <QueryClientProvider client={client}>
            <ConfirmProvider>
                <RulesHistoryDialog
                    campaignId="c1"
                    isDirty={isDirty}
                    labelOf={(key) => `[${key}]`}
                    onRestored={onRestored}
                />
            </ConfirmProvider>
        </QueryClientProvider>,
        {
            locale: 'en',
            namespaces: [
                'common',
                'rules',
                'rulesBuilder',
                'gameTerms',
                'validation',
            ],
        }
    );
}

const click = (name: string | RegExp) =>
    fireEvent.click(screen.getByRole('button', { name }));

async function openVersion(isDirty = false) {
    await open(isDirty);
    click('History');
    fireEvent.click(await screen.findByRole('button', { name: 'View' }));
}

const restoreButton = () => screen.findByRole('button', { name: 'Restore' });

const text = () => document.body.textContent;

beforeEach(() => {
    mockMatchMedia(false);
    vi.clearAllMocks();
    api.list.mockResolvedValue([
        version(3, { isCurrent: true }),
        version(2, { source: 'template' }),
    ]);
    api.preview.mockResolvedValue(preview());
});

afterEach(cleanup);

describe('RulesHistoryDialog', () => {
    it('asks nothing until it is opened', async () => {
        await open();

        expect(api.list).not.toHaveBeenCalled();
        expect(api.preview).not.toHaveBeenCalled();
    });

    it('says that there is no history yet', async () => {
        api.list.mockResolvedValue([]);
        await open();
        click('History');

        expect(await screen.findByText(/No changes yet/)).toBeTruthy();
    });

    it('lists author, source and the current version without a button', async () => {
        api.list.mockResolvedValue([
            version(3, {
                isCurrent: true,
                changed: ['a.x', 'a.y', 'b.x', 'c.x', 'd.x'],
            }),
            version(2, { source: 'assistant', author: null }),
            version(1, { source: 'initial', author: null, changed: [] }),
        ]);
        await open();
        click('History');

        expect(await screen.findByText('Current')).toBeTruthy();
        expect(screen.getAllByRole('button', { name: 'View' })).toHaveLength(2);
        expect(text()).toContain('Olena');
        expect(text()).toContain('[a], [b] and 2 more');
        expect(text()).toContain('Deleted user · Assistant');
        expect(text()).toContain('State before the history began');
    });

    it('words the changes of each kind and hides an unknown item key', async () => {
        api.preview.mockResolvedValue(
            preview(
                {},
                {
                    changes: [
                        {
                            section: 'criticals',
                            item: 'effects',
                            kind: 'toggle',
                            before: false,
                            after: true,
                        },
                        {
                            section: 'criticals',
                            item: 'critOn',
                            kind: 'number',
                            before: 19,
                            after: 20,
                        },
                        {
                            section: 'conditions',
                            item: 'custom',
                            kind: 'list',
                            added: ['Curse'],
                            removed: ['Fatigue'],
                            edited: [],
                        },
                        { section: 'zzz', item: 'qqq', kind: 'other' },
                    ],
                }
            )
        );
        await openVersion();
        await restoreButton();

        expect(text()).toContain('off → on');
        expect(text()).toContain('19 → 20');
        expect(text()).toContain('added: Curse; removed: Fatigue');
        expect(text()).toContain('[zzz]changed');
        expect(text()).not.toContain('qqq');
    });

    it('does not call the missing predecessor of version 1 removed', async () => {
        api.list.mockResolvedValue([
            version(2, { isCurrent: true }),
            version(1, { source: 'initial', author: null, changed: [] }),
        ]);
        api.preview.mockResolvedValue(preview({ number: 1, made: null }));
        await openVersion();
        await restoreButton();

        expect(text()).toContain('before the first recorded change');
        expect(text()).not.toContain('removed');
    });

    it('says when the predecessor was removed', async () => {
        api.preview.mockResolvedValue(preview({ made: null }));
        await openVersion();
        await restoreButton();

        expect(text()).toContain(
            'already removed. Changed sections: [criticals]'
        );
    });

    it('words every warning', async () => {
        api.preview.mockResolvedValue(
            preview(
                {},
                {
                    warnings: [
                        { code: 'conditionsKept', names: ['Curse'] },
                        { code: 'modulesKept' },
                        {
                            code: 'heroesRecalculated',
                            modules: ['heroscaling'],
                        },
                        { code: 'mechanicsOff', names: ['Rally'] },
                    ],
                }
            )
        );
        await openVersion();
        await restoreButton();

        expect(text()).toContain('in use: Curse');
        expect(text()).toContain('no longer valid');
        expect(text()).toContain('Heroes will be recalculated');
        expect(text()).toContain('module is off: Rally');
        expect(text()).not.toContain('history.');
    });

    it.each([
        ['unreadable', /can no longer be restored/],
        ['systemLocked', /has heroes or creatures/],
        ['modulesInBattle', /during an active battle/],
        ['paymentInBattle', /payment cannot be changed during/],
        ['conditionsLimit', /more than 50/],
    ] as const)('explains the block %s', async (blocked, message) => {
        api.preview.mockResolvedValue(preview({}, { blocked }));
        await openVersion();

        expect(await screen.findByText(message)).toBeTruthy();
        expect(await restoreButton()).toBeDisabled();
    });

    it('offers no button for the current rules', async () => {
        api.preview.mockResolvedValue(preview({ same: true }));
        await openVersion();

        expect(await screen.findByText(/Matches the current/)).toBeTruthy();
        expect(screen.queryByRole('button', { name: 'Restore' })).toBeNull();
    });

    it('waits while the form has unsaved changes', async () => {
        await openVersion(true);

        expect(await restoreButton()).toBeDisabled();
        expect(screen.getByText(/Save or discard/)).toBeTruthy();
    });

    it('restores, drops the draft and returns to the list', async () => {
        api.restore.mockResolvedValue({ system: { key: 'dnd5e' } });
        await openVersion();
        fireEvent.click(await restoreButton());

        await waitFor(() => expect(onRestored).toHaveBeenCalled());
        expect(api.restore).toHaveBeenCalledWith('c1', 2, { expected: 'h' });
        expect(await screen.findByText('Current')).toBeTruthy();
    });

    const conversion: MagicConversion = {
        from: 'system',
        to: 'mana',
        persists: true,
        idle: 0,
        inBattle: false,
        expected: 'table',
        heroes: [
            {
                characterId: 'h1',
                name: 'Maya',
                level: 5,
                before: {
                    kind: 'slots',
                    rows: [{ key: '1', level: 1, left: 4, max: 4 }],
                },
                after: {
                    kind: 'mana',
                    name: '',
                    color: '#000',
                    left: 140,
                    max: 270,
                },
                exact: true,
            },
        ],
    };

    it('shows the heroes of a payment rollback and sends their table back', async () => {
        api.preview.mockResolvedValue(preview({ conversion }));
        api.restore.mockResolvedValue({ system: { key: 'dnd5e' } });
        await openVersion();
        await restoreButton();

        expect(text()).toContain('Mana 140 / 270');
        expect(text()).toContain('as it was');
        expect(text()).toContain('spell reserve come back');

        fireEvent.click(await restoreButton());

        await waitFor(() => expect(onRestored).toHaveBeenCalled());
        expect(api.restore).toHaveBeenCalledWith('c1', 2, {
            expected: 'h',
            conversion: 'table',
        });
    });

    it('asks to check again when the rules moved', async () => {
        api.restore.mockRejectedValue(
            new ApiError(
                'changed',
                409,
                '/restore',
                undefined,
                API_ERRORS.RULES_CHANGED
            )
        );
        await openVersion();
        fireEvent.click(await restoreButton());

        expect(await screen.findByText(/just been changed/)).toBeTruthy();
        expect(api.preview).toHaveBeenCalledTimes(2);
        expect(onRestored).not.toHaveBeenCalled();
    });
});
