// @vitest-environment happy-dom
import { renderToString } from 'react-dom/server';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import GlobalError from '@/app/global-error';
import { reachableSources } from '@/lib/i18n/test/import-graph';
import en from '@/messages/en/common.json';
import uk from '@/messages/uk/common.json';

const mocks = vi.hoisted(() => ({ broken: false }));

vi.mock('@/messages/uk/common.json', async (importOriginal) => {
    const original = await importOriginal<{ default: typeof uk }>();

    return {
        get default() {
            if (mocks.broken) throw new Error('chunk failed');

            return original.default;
        },
    };
});

const error = Object.assign(new Error('secret stack'), { digest: '77' });

async function open(locale: string) {
    document.cookie = `NEXT_LOCALE=${locale}; path=/`;

    await act(async () => {
        render(<GlobalError error={error} />, {
            container: document as unknown as HTMLElement,
            baseElement: document.body,
        });
    });
}

describe('global error page', () => {
    afterEach(() => {
        cleanup();
        mocks.broken = false;
        document.cookie = 'NEXT_LOCALE=; path=/; max-age=0';
    });

    it('brings its own document and leaves out the raw error', () => {
        const html = renderToString(<GlobalError error={error} />);

        expect(html).toMatch(/^<html lang="en"/);
        expect(html).toContain('<body');
        expect(html).toContain('77');
        expect(html).not.toContain('secret stack');
    });

    it('speaks the language of the cookie', async () => {
        await open('uk');

        expect(await screen.findByText(uk.states.error)).toBeTruthy();
        expect(document.documentElement.lang).toBe('uk');
        expect(screen.getByText(uk.notFound.campaigns)).toBeTruthy();
    });

    it('leaves for the campaigns with a full page load', async () => {
        const assign = vi
            .spyOn(window.location, 'assign')
            .mockImplementation(() => undefined);

        await open('en');
        screen.getByRole('button', { name: en.notFound.campaigns }).click();

        expect(assign).toHaveBeenCalledWith('/campaigns');
        assign.mockRestore();
    });

    it('stays readable when the translations do not load', async () => {
        mocks.broken = true;
        await open('uk');

        expect(screen.getByText(en.states.error)).toBeTruthy();
        expect(document.documentElement.lang).toBe('en');
        expect(
            screen.getByRole('button', { name: en.states.retry })
        ).toBeTruthy();
    });

    it('built-in texts are the English ones', async () => {
        await open('en');

        for (const text of [
            en.states.error,
            en.states.retry,
            en.notFound.campaigns,
        ])
            expect(screen.getByText(text)).toBeTruthy();
    });

    it('reaches no provider, no query client and no next-intl', () => {
        const sources = reachableSources(
            ['app/global-error.tsx'],
            () => false
        );

        const offenders = [...sources]
            .filter(([, text]) =>
                /from ['"](?:next-intl|@tanstack\/react-query|next\/navigation)/.test(
                    text
                )
            )
            .map(([file]) => file);

        expect(offenders).toEqual([]);
    });
});
