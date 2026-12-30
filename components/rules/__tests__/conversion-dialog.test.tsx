// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ConversionDialog } from '../magic/ConversionDialog';

import '@/lib/test/install-systems';
import { mockMatchMedia } from '@/components/ui/__tests__/match-media';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ApiError } from '@/lib/api/client';
import {
    getCampaignRules,
    previewMagicConversion,
    updateCampaignRules,
} from '@/lib/api/rules';
import { API_ERRORS } from '@/lib/constants/api-errors';
import { useRulesForm } from '@/lib/hooks/rules-form';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { renderWithIntl } from '@/lib/i18n/test/render-with-intl';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';
import type { MagicConversion } from '@/types/magic-conversion';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

vi.mock('@/lib/api/rules', () => ({
    getCampaignRules: vi.fn(),
    updateCampaignRules: vi.fn(),
    previewMagicConversion: vi.fn(),
}));

enableRealIntl();

const conversion = (
    left: number,
    expected: string
): { conversion: MagicConversion } => ({
    conversion: {
        from: 'system',
        to: 'mana',
        persists: true,
        idle: 2,
        inBattle: false,
        expected,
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
                    left,
                    max: 270,
                },
                exact: false,
            },
        ],
    },
});

const onSaved = vi.fn();

function Harness() {
    const rules = useRulesForm('c1');

    const layers = rules.form?.data.magicLayers;

    if (!rules.form || !layers) return null;

    const { set } = rules.form;

    return (
        <>
            <button
                onClick={() =>
                    set('magicLayers', { ...layers, payment: 'mana' })
                }
            >
                pay
            </button>
            <button
                onClick={() =>
                    set('magicLayers', {
                        ...layers,
                        payment: 'mana',
                        mana: { ...layers.mana, name: 'Energy' },
                    })
                }
            >
                rename
            </button>
            <button
                onClick={() =>
                    set('magicLayers', {
                        ...layers,
                        prices: layers.prices.map((p) => p + 1),
                    })
                }
            >
                price
            </button>
            <button onClick={() => void rules.save().then(onSaved)}>
                save
            </button>
            <span>{rules.isDirty ? 'dirty' : 'clean'}</span>
            <span>{rules.isSaving ? 'saving' : 'still'}</span>
            <button onClick={rules.reset}>discard</button>
            <ConversionDialog request={rules.conversion} />
        </>
    );
}

const click = async (name: string) =>
    fireEvent.click(await screen.findByRole('button', { name }));

async function edit(what = 'pay') {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    await renderWithIntl(
        <QueryClientProvider client={client}>
            <ConfirmProvider>
                <Harness />
            </ConfirmProvider>
        </QueryClientProvider>,
        {
            locale: 'en',
            namespaces: ['common', 'rules', 'rulesBuilder', 'validation'],
        }
    );

    await click(what);
    await click('save');
}

const text = () => document.body.textContent;

beforeEach(() => {
    mockMatchMedia(false);
    vi.clearAllMocks();
    vi.mocked(getCampaignRules).mockResolvedValue(DEFAULT_RULES);
    vi.mocked(updateCampaignRules).mockImplementation(
        async (_id, patch) =>
            ({ ...DEFAULT_RULES, ...patch }) as typeof DEFAULT_RULES
    );
    vi.mocked(previewMagicConversion).mockResolvedValue(conversion(140, 'h1'));
});

afterEach(cleanup);

describe('the dialog of a payment switch', () => {
    it('shows what is left of the maximum and sends the table back', async () => {
        await edit();

        await screen.findByRole('button', { name: 'Change payment' });
        expect(text()).toContain('Mana 140 / 270');
        expect(text()).toContain('Slots → Mana');
        expect(text()).toContain('2 more heroes do not cast');
        expect(updateCampaignRules).not.toHaveBeenCalled();

        await click('Change payment');

        await waitFor(() => expect(onSaved).toHaveBeenCalledWith(true));
        expect(updateCampaignRules).toHaveBeenCalledWith(
            'c1',
            expect.objectContaining({ conversion: 'h1' })
        );
    });

    it('heads the table with the campaign’s own name', async () => {
        await edit('rename');

        await screen.findByRole('button', { name: 'Change payment' });
        expect(text()).toContain('Slots → Energy');
    });

    it('keeps the draft when cancelled', async () => {
        await edit();
        await click('Cancel');

        await waitFor(() => expect(onSaved).toHaveBeenCalledWith(null));
        expect(updateCampaignRules).not.toHaveBeenCalled();
        expect(screen.getByText('dirty')).toBeTruthy();
    });

    it('counts as saving while the table loads and keeps the draft', async () => {
        vi.mocked(previewMagicConversion).mockReturnValue(
            new Promise(() => {})
        );
        await edit();

        expect(await screen.findByText('saving')).toBeTruthy();
        await click('discard');
        expect(screen.getByText('dirty')).toBeTruthy();
    });

    it('lists the maxima where nothing is kept between battles', async () => {
        const { conversion: table } = conversion(270, 'h1');

        vi.mocked(previewMagicConversion).mockResolvedValue({
            conversion: { ...table!, persists: false },
        });
        await edit();

        await screen.findByRole('button', { name: 'Change payment' });
        expect(text()).toContain('nothing to convert');
        expect(text()).toContain('Mana 270 / 270');
    });

    it('asks again with new numbers when the heroes moved', async () => {
        vi.mocked(previewMagicConversion)
            .mockResolvedValueOnce(conversion(140, 'h1'))
            .mockResolvedValueOnce(conversion(120, 'h2'));
        vi.mocked(updateCampaignRules).mockRejectedValueOnce(
            new ApiError(
                'stale',
                409,
                '/rules',
                undefined,
                API_ERRORS.MAGIC_CONVERSION_STALE
            )
        );
        await edit();
        await click('Change payment');

        expect(await screen.findByText(/just changed/)).toBeTruthy();
        expect(text()).toContain('Mana 120 / 270');

        await click('Change payment');

        await waitFor(() => expect(onSaved).toHaveBeenCalledWith(true));
        expect(updateCampaignRules).toHaveBeenLastCalledWith(
            'c1',
            expect.objectContaining({ conversion: 'h2' })
        );
    });

    it('saves at once when there are no heroes', async () => {
        vi.mocked(previewMagicConversion).mockResolvedValue({
            conversion: null,
        });
        await edit();

        await waitFor(() => expect(onSaved).toHaveBeenCalledWith(true));
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('does not ask about a price', async () => {
        await edit('price');

        await waitFor(() => expect(onSaved).toHaveBeenCalledWith(true));
        expect(previewMagicConversion).not.toHaveBeenCalled();
    });
});
