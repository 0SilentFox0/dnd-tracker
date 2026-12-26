// @vitest-environment happy-dom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useParams: () => ({ id: 'c1' }) }));

import { AbbreviationsInfoDialog } from '@/components/layout/header/AbbreviationsInfoDialog';
import { campaignKeys } from '@/lib/hooks/campaigns';

const fetchSpy = vi.fn(() => new Promise<Response>(() => {}));

beforeEach(() => vi.stubGlobal('fetch', fetchSpy));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    fetchSpy.mockClear();
});

const open = (key: string) => {
    const client = new QueryClient();

    client.setQueryData(campaignKeys.system('c1'), { key });

    render(
        <QueryClientProvider client={client}>
            <AbbreviationsInfoDialog />
        </QueryClientProvider>
    );
};

describe('AbbreviationsInfoDialog of a campaign', () => {
    it('draws no button for rules without these names, and asks nothing', () => {
        open('wfrp');

        expect(screen.queryByRole('button')).toBeNull();
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('draws the button at once for d20 rules, and asks nothing', () => {
        open('dnd5e');

        expect(screen.getByRole('button')).toBeTruthy();
        expect(fetchSpy).not.toHaveBeenCalled();
    });
});
