// @vitest-environment happy-dom
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ScalesPanel } from '../scales/ScalesPanel';

import '@/lib/test/install-systems';
import { renderWithConfirm } from '@/components/ui/__tests__/render-with-confirm';
import type { Scale } from '@/lib/utils/rules/scales/schema';
import { parseRules, type Ruleset } from '@/lib/utils/rules/schema';

vi.mock('@/lib/hooks/campaigns/rules/useCampaignRules', () => ({
    useCampaignRules: () => ({ data: undefined }),
    useUpdateCampaignRules: () => ({}),
}));

const ns = 'rulesBuilder.scales';

const LAZY = { timeout: 5000 };

let latest: Scale[] = [];

const client = new QueryClient();

function Harness({ initial = [] }: { initial?: Scale[] }) {
    const [section, setSection] = useState<Ruleset['scales']>({
        list: initial,
    });

    const form = {
        campaignId: 'c',
        data: {
            ...parseRules({ system: { key: 'dnd5e' } }),
            scales: section,
        },
        set: (_key: unknown, value: unknown) => {
            latest = (value as Ruleset['scales']).list;
            setSection(value as Ruleset['scales']);
        },
    };

    return (
        <QueryClientProvider client={client}>
            <ScalesPanel form={form as never} />
        </QueryClientProvider>
    );
}

const create = (starter: string) => {
    fireEvent.click(screen.getByRole('button', { name: `${ns}.add` }));
    fireEvent.click(
        screen.getByRole('button', {
            name: new RegExp(`${ns}.templates.${starter}`),
        })
    );
};

afterEach(() => {
    cleanup();
    latest = [];
});

describe('scales builder', () => {
    it('creates from a starter, changes a threshold and switches it off', async () => {
        renderWithConfirm(<Harness />);

        create('fatigue');

        expect(latest.map((s) => s.id)).toEqual(['fatigue']);

        fireEvent.change(
            await screen.findByLabelText(`${ns}.thresholds.value`, {}, LAZY),
            { target: { value: '4' } }
        );

        expect(latest[0]?.thresholds[0]?.value).toBe(4);

        fireEvent.click(
            screen.getByRole('switch', {
                name: new RegExp(`${ns}.enabledAria`),
            })
        );

        expect(latest[0]?.enabled).toBe(false);
    });

    it('shows a conflict and keeps editing', () => {
        renderWithConfirm(<Harness />);

        create('blank');

        expect(
            screen.getByText(new RegExp(`${ns}.conflicts.nothingChanges`))
        ).toBeTruthy();
    });
});
