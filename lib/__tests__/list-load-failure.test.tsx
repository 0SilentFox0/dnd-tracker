// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DMFeatsPageClient } from '@/app/(app)/campaigns/[id]/dm/feats/page-client';
import { OverlayPickerDialog } from '@/components/show/editor/overlay/OverlayPickerDialog';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { ArtifactSetsList } from '@/systems/artifactsets/ui/content/ArtifactSetsList';
import { BackgroundsList } from '@/systems/d20/ui/content/backgrounds/BackgroundsList';
import { ClassesList } from '@/systems/d20/ui/content/classes/ClassesList';
import { CareersPage } from '@/systems/wfrpcareers/ui/dm/CareersPage';

import '@/lib/test/install-systems';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
    usePathname: () => '/p',
    useSearchParams: () => new URLSearchParams(),
}));

const Providers = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider
        client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
    >
        <ConfirmProvider>{children}</ConfirmProvider>
    </QueryClientProvider>
);

const lists: [string, () => ReactNode, RegExp][] = [
    ['feats', () => <DMFeatsPageClient campaignId="c1" />, /emptyTitle/],
    ['classes', () => <ClassesList campaignId="c1" />, /emptyTitle/],
    ['backgrounds', () => <BackgroundsList campaignId="c1" />, /emptyTitle/],
    ['artifact sets', () => <ArtifactSetsList campaignId="c1" />, /emptyTitle/],
    ['careers', () => <CareersPage campaignId="c1" />, /emptyTitle/],
    [
        'overlay picker',
        () => (
            <OverlayPickerDialog
                campaignId="c1"
                open
                onOpenChange={() => {}}
                onPick={{ content: () => {}, image: () => {} } as never}
            />
        ),
        /overlay\.empty/,
    ],
];

describe('a list that failed to load does not look empty', () => {
    beforeEach(() => {
        vi.stubGlobal(
            'fetch',
            vi.fn(async () =>
                Response.json({ error: 'offline' }, { status: 500 })
            )
        );
    });

    afterEach(cleanup);

    it.each(lists)('%s', async (_, list, empty) => {
        render(<Providers>{list()}</Providers>);

        // the picker opens on the upload tab
        const tab = screen.queryByRole('tab', { name: /tabCampaign/ });

        if (tab) fireEvent.mouseDown(tab);

        expect(await screen.findByRole('alert')).toBeTruthy();
        expect(screen.queryByText(empty)).toBeNull();
    });
});
