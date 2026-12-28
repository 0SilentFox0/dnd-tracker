// @vitest-environment happy-dom
import { NextIntlClientProvider } from 'next-intl';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    render,
    renderHook,
    screen,
} from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({ pathname: '/campaigns', fail: false }));

vi.mock('next/navigation', () => ({ usePathname: () => state.pathname }));

vi.mock('@/lib/onboarding/help', () => {
    const HELP_ARTICLES = [1, 2, 3, 4, 5].map((n) => ({
        slug: `a${n}`,
        area: 'maps',
        icon: 'battle',
        audience: n === 2 ? 'dm' : 'all',
        open: { rail: 'maps' },
        sections: [
            { icon: 'battle', blocks: [{ kind: 'link', href: '/help' }] },
        ],
    }));

    return {
        HELP_ARTICLES,
        getHelpArticle: (slug: string) =>
            HELP_ARTICLES.find((a) => a.slug === slug),
    };
});

vi.mock('@/lib/api/help', () => ({
    helpApi: {
        texts: async () => {
            if (state.fail) throw new Error('chunk');

            return {
                default: Object.fromEntries(
                    [1, 2, 3, 4, 5].map((n) => [
                        `a${n}`,
                        {
                            title: `Torch ${n}`,
                            summary: 'Light in the dark',
                            keywords: '',
                            sections: {
                                s0: { heading: 'How', b0: `Link ${n}` },
                            },
                        },
                    ])
                ),
            };
        },
    },
}));

// preloaded, so that the lazy window does not race the query timeout
import '@/components/help/search/HelpSearchDialog';
import { HelpSearchGate } from '@/components/help/search/HelpSearchGate';
import { useEscape } from '@/lib/hooks/common';
import {
    searchEscape,
    searchWindow,
    useSearchWindowOpen,
} from '@/lib/hooks/help';
import { enableRealIntl } from '@/lib/i18n/test/next-intl-mock';
import common from '@/messages/en/common.json';

beforeAll(() => enableRealIntl());

beforeEach(() => {
    state.pathname = '/campaigns';
    state.fail = false;
});

afterEach(() => {
    act(() => searchWindow.close());
    cleanup();
    document.body.innerHTML = '';
});

function Panel({ onEscape }: { onEscape: () => void }) {
    useEscape(true, onEscape, { capture: true });

    return null;
}

function tree(onEscape?: () => void) {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    return (
        <NextIntlClientProvider locale="en" messages={{ common }}>
            <QueryClientProvider client={client}>
                <HelpSearchGate />
                {onEscape && <Panel onEscape={onEscape} />}
            </QueryClientProvider>
        </NextIntlClientProvider>
    );
}

const setup = (onEscape?: () => void) => render(tree(onEscape));

const hotkey = (target: Element | Window = window, init: KeyboardEventInit = {}) =>
    fireEvent.keyDown(target, {
        key: 'k',
        code: 'KeyK',
        ctrlKey: true,
        ...init,
    });

const field = () => screen.findByRole('combobox');

async function search(query: string) {
    hotkey();

    const input = await field();

    fireEvent.change(input, { target: { value: query } });

    return input;
}

describe('help search window', () => {
    it('opens from a focused textarea and the second press closes it', async () => {
        setup();

        const textarea = document.body.appendChild(
            document.createElement('textarea')
        );

        textarea.focus();
        hotkey(textarea);

        expect(await field()).toBeTruthy();

        hotkey(await field());

        expect(screen.queryByRole('combobox')).toBeNull();
    });

    it('opens on a Cyrillic layout', async () => {
        setup();

        hotkey(window, { key: 'л' });

        expect(await field()).toBeTruthy();
    });

    it('stays closed on an auth screen', () => {
        state.pathname = '/sign-in';
        setup();

        hotkey();

        // the window itself is lazy, so its absence alone proves nothing
        expect(renderHook(() => useSearchWindowOpen()).result.current).toBe(
            false
        );
        expect(screen.queryByRole('combobox')).toBeNull();
    });

    it('closes when the page changes under it', async () => {
        const { rerender } = setup();

        hotkey();
        await field();

        state.pathname = '/profile';
        rerender(tree());

        expect(renderHook(() => useSearchWindowOpen()).result.current).toBe(
            false
        );
    });

    it('shows three of five matches and a link to all of them', async () => {
        setup();

        await search('torch');

        expect(await screen.findAllByRole('option')).toHaveLength(3);
        expect(
            screen
                .getByRole('link', { name: 'Show all (5)' })
                .getAttribute('href')
        ).toBe('/help?q=torch');
    });

    it('adds the role to the name of an option that is not for all', async () => {
        setup();

        await search('torch');

        const options = await screen.findAllByRole('option');

        expect(options[0].textContent).not.toContain('DM');
        expect(
            screen.getByRole('option', { name: /Torch 2.*Battle maps · DM/ })
        ).toBeTruthy();
    });

    it('opens the second article in the window and goes back with Backspace', async () => {
        setup();

        const input = await search('torch');

        await screen.findAllByRole('option');

        fireEvent.keyDown(input, { key: 'ArrowDown' });
        fireEvent.keyDown(input, { key: 'Enter' });

        expect(
            screen.getByRole('heading', { name: 'Torch 2' })
        ).toBeTruthy();
        expect(screen.queryByRole('link', { name: 'Open screen' })).toBeNull();

        fireEvent.keyDown(document.activeElement as Element, {
            key: 'Backspace',
        });

        const back = await field();

        expect((back as HTMLInputElement).value).toBe('torch');
        expect(document.activeElement).toBe(back);
        expect(
            screen.getAllByRole('option')[1].getAttribute('aria-selected')
        ).toBe('true');
    });

    it('closes on Esc without reaching the panel underneath', async () => {
        const onEscape = vi.fn();

        setup(onEscape);
        hotkey();

        fireEvent.keyDown(await field(), { key: 'Escape' });

        expect(screen.queryByRole('combobox')).toBeNull();
        expect(onEscape).not.toHaveBeenCalled();
    });

    it('gives Esc to what is open inside the window first', async () => {
        setup();
        hotkey();

        const input = await field();

        const inner = vi.fn();

        const release = searchEscape.hold(inner);

        fireEvent.keyDown(input, { key: 'Escape' });

        expect(inner).toHaveBeenCalledOnce();
        expect(screen.getByRole('combobox')).toBeTruthy();

        release();
        fireEvent.keyDown(input, { key: 'Escape' });

        expect(screen.queryByRole('combobox')).toBeNull();
    });

    it('closes on a link, even one an unsaved-changes guard stops', async () => {
        setup();

        const input = await search('torch');

        await screen.findAllByRole('option');

        fireEvent.keyDown(input, { key: 'Enter' });

        const guard = (e: Event) => {
            e.preventDefault();
            e.stopPropagation();
        };

        document.addEventListener('click', guard, true);
        fireEvent.click(screen.getByRole('link', { name: 'Full page' }));
        document.removeEventListener('click', guard, true);

        await vi.waitFor(() =>
            expect(screen.queryByRole('heading', { name: 'Torch 1' })).toBeNull()
        );
    });

    it('offers a retry when the texts fail to load', async () => {
        state.fail = true;
        setup();

        hotkey();

        expect(
            await screen.findByRole('button', { name: common.states.retry })
        ).toBeTruthy();
    });

    it('keeps the content of an editor and returns focus to it', async () => {
        setup();

        const editor = document.body.appendChild(document.createElement('div'));

        editor.setAttribute('contenteditable', 'true');
        editor.tabIndex = 0;
        editor.textContent = 'Draft';
        editor.focus();
        hotkey(editor);

        fireEvent.keyDown(await field(), { key: 'Escape' });

        await vi.waitFor(() => expect(document.activeElement).toBe(editor));
        expect(editor.textContent).toBe('Draft');
    });
});
