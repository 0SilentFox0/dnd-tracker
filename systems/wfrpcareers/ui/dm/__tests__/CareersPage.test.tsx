// @vitest-environment happy-dom
import { cleanup, fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import '@/components/ui/__tests__/match-media';
import { ContentAccessProvider } from '@/lib/hooks/common';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import { render } from '@/lib/i18n/test/render-uk';
import { CareersPage } from '@/systems/wfrpcareers/ui/dm/CareersPage';

enableRealIntl();

const mocks = vi.hoisted(() => ({
    push: vi.fn(),
    search: '',
    remove: vi.fn(),
    confirm: vi.fn(),
    notify: vi.fn(),
}));

const tier = (name: string) => ({
    name,
    characteristics: [],
    skills: [],
    talents: [],
    trappings: [],
});

vi.mock('@/systems/wfrpcareers/hooks/useCareers', () => ({
    useCareers: () => ({
        isLoading: false,
        data: [
            {
                id: 'c1',
                name: 'Воїн',
                icon: null,
                class: 'Воїни',
                tiers: [tier('A'), tier('B'), tier('C'), tier('D')],
            },
        ],
    }),
    useDeleteCareer: () => ({ mutateAsync: mocks.remove }),
}));
vi.mock('@/components/content-copy/ContentCopyButton', () => ({
    ContentCopyButton: () => null,
}));
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: mocks.push }),
    usePathname: () => '/campaigns/c/dm/system/careers',
    useSearchParams: () => new URLSearchParams(mocks.search),
}));
vi.mock('@/systems/wfrpcareers/ui/careers/CareerEditPage', async () => {
    const { useState } = await import('react');

    return {
        // keeps what it was opened with, as the real form does
        CareerEditPage: ({ career }: { career?: { name: string } }) => {
            const [name] = useState(career?.name ?? 'new');

            return <p>{`editor:${name}`}</p>;
        },
    };
});
vi.mock('@/lib/hooks/common', async (orig) => ({
    ...(await orig<object>()),
    useConfirm: () => mocks.confirm,
    useNotify: () => mocks.notify,
}));

afterEach(() => {
    mocks.search = '';
    cleanup();
    vi.clearAllMocks();
});

describe('CareersPage', () => {
    it('lists careers with their tiers and offers create/edit/delete to the DM', () => {
        render(<CareersPage campaignId="c" />);

        expect(screen.getByText('Воїн')).toBeTruthy();
        expect(
            screen.getAllByRole('listitem').map((li) => li.textContent)
        ).toEqual(['A', 'B', 'C', 'D']);
        expect(screen.getByRole('group').textContent).toContain('4');
        expect(screen.getByRole('tree').textContent).toContain('Воїни');
        expect(
            screen.getByRole('button', { name: "Нова кар'єра" })
        ).toBeTruthy();
        expect(screen.getByRole('button', { name: 'Видалити' })).toBeTruthy();
    });

    it('surfaces the in-use refusal from the server', async () => {
        mocks.confirm.mockResolvedValue(true);
        mocks.remove.mockRejectedValue(new Error("Кар'єру мають герої"));

        render(<CareersPage campaignId="c" />);
        fireEvent.click(screen.getByRole('button', { name: 'Видалити' }));

        await waitFor(() =>
            expect(mocks.notify).toHaveBeenCalledWith("Кар'єру мають герої")
        );
    });

    it('opens the editor through the url instead of a dialog', () => {
        render(<CareersPage campaignId="c" />);
        fireEvent.click(screen.getByRole('button', { name: "Нова кар'єра" }));

        expect(mocks.push).toHaveBeenCalledWith(
            '/campaigns/c/dm/system/careers?career=new'
        );
        expect(screen.queryByRole('dialog')).toBeNull();
    });

    it('renders the page editor for ?career=new and for a known id', () => {
        mocks.search = 'career=new';

        const view = render(<CareersPage campaignId="c" />);

        expect(screen.getByText('editor:new')).toBeTruthy();
        view.unmount();

        mocks.search = 'career=c1';
        render(<CareersPage campaignId="c" />);

        expect(screen.getByText('editor:Воїн')).toBeTruthy();
    });

    it('another career in the address gets a form of its own', () => {
        mocks.search = 'career=c1';

        const view = render(<CareersPage campaignId="c" />);

        mocks.search = 'career=new';
        view.rerender(<CareersPage campaignId="c" />);

        expect(screen.getByText('editor:new')).toBeTruthy();
    });

    it('does not open the create form for a read-only viewer', () => {
        mocks.search = 'career=new';

        render(
            <ContentAccessProvider canEdit={false}>
                <CareersPage campaignId="c" />
            </ContentAccessProvider>
        );

        expect(screen.queryByText('editor:new')).toBeNull();
        expect(screen.getByText('Воїн')).toBeTruthy();
    });

    it('does not open the editor of an existing career for a read-only viewer', () => {
        mocks.search = 'career=c1';

        render(
            <ContentAccessProvider canEdit={false}>
                <CareersPage campaignId="c" />
            </ContentAccessProvider>
        );

        expect(screen.queryByText('editor:Воїн')).toBeNull();
        expect(screen.getByText('Воїн')).toBeTruthy();
    });
});
