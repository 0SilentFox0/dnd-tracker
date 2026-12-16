// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AddSlidesMenu } from '../AddSlidesMenu';

import { aiKeys } from '@/lib/hooks/ai/keys';
import { ConfirmContext } from '@/lib/hooks/common';

vi.mock('@/lib/api/ai', () => ({
    generateSlideImage: vi.fn(),
    discardGeneratedImage: vi.fn(),
    getAiCredentials: vi.fn(async () => []),
    getAiSettings: vi.fn(async () => ({ instructions: '' })),
}));

const wrap = (credentials: unknown[]) => {
    const client = new QueryClient({
        defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });

    client.setQueryData(aiKeys.credentials(), credentials);
    client.setQueryData(aiKeys.settings('c1'), { instructions: '' });

    const Wrapper = ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>
            <ConfirmContext.Provider value={vi.fn(async () => true)}>
                {children}
            </ConfirmContext.Provider>
        </QueryClientProvider>
    );

    return Wrapper;
};

const openai = [
    { provider: 'openai', last4: '1234', defaultModel: null, updatedAt: '' },
];

const makeUpload = () => ({
    addFiles: vi.fn(),
    addUrl: vi.fn(),
    addPuzzle: vi.fn(),
    addText: vi.fn(() => 'slide-new'),
    replaceImage: vi.fn(),
    uploadOverlay: vi.fn(),
    progress: null,
});

const open = (
    credentials: unknown[] = [],
    props: { count?: number; onTextAdded?: (id: string) => void } = {}
) => {
    const upload = makeUpload();

    const onTextAdded = props.onTextAdded ?? vi.fn();

    render(
        <AddSlidesMenu
            campaignId="c1"
            upload={upload}
            count={props.count ?? 0}
            onTextAdded={onTextAdded}
        />,
        { wrapper: wrap(credentials) }
    );

    fireEvent.pointerDown(
        screen.getByRole('button', { name: /showEditor.workspace.add/ }),
        { button: 0, ctrlKey: false }
    );

    return { upload, onTextAdded };
};

afterEach(cleanup);

describe('AddSlidesMenu', () => {
    it('text slide: creates it and reports the new id', () => {
        const { upload, onTextAdded } = open();

        fireEvent.click(screen.getByRole('menuitem', { name: 'show.addSlides.text' }));

        expect(upload.addText).toHaveBeenCalled();
        expect(onTextAdded).toHaveBeenCalledWith('slide-new');
    });

    it('hides generate without an image-capable provider key', () => {
        open([{ ...openai[0], provider: 'anthropic' }]);

        expect(
            screen.queryByRole('menuitem', { name: 'show.addSlides.generate' })
        ).toBeNull();
    });

    it('shows generate with an OpenAI key', () => {
        open(openai);

        expect(
            screen.getByRole('menuitem', { name: 'show.addSlides.generate' })
        ).toBeTruthy();
    });

    it('a full deck disables the menu', () => {
        const upload = makeUpload();

        render(
            <AddSlidesMenu
                campaignId="c1"
                upload={upload}
                count={1000}
                onTextAdded={vi.fn()}
            />,
            { wrapper: wrap([]) }
        );

        expect(
            (
                screen.getByRole('button', {
                    name: /showEditor.workspace.add/,
                }) as HTMLButtonElement
            ).disabled
        ).toBe(true);
    });
});

describe('AddSlidesMenu by link', () => {
    const openLink = () => {
        const r = open();

        fireEvent.click(
            screen.getByRole('menuitem', { name: /showEditor.workspace.byUrl/ })
        );

        return {
            ...r,
            input: screen.getByLabelText('show.addSlides.urlLabel'),
        };
    };

    it('rejects an http link inline and does not add', () => {
        const { upload, input } = openLink();

        fireEvent.change(input, { target: { value: 'http://example.com/a.png' } });

        expect(screen.getByRole('alert')).toBeTruthy();

        fireEvent.submit(input.closest('form') as HTMLFormElement);

        expect(upload.addUrl).not.toHaveBeenCalled();
    });

    it('adds an https link exactly once on submit', () => {
        const { upload, input } = openLink();

        fireEvent.change(input, { target: { value: 'https://example.com/a.png' } });

        expect(screen.queryByRole('alert')).toBeNull();

        fireEvent.submit(input.closest('form') as HTMLFormElement);

        expect(upload.addUrl).toHaveBeenCalledTimes(1);
    });

    it('the Add button adds exactly once', () => {
        const { upload, input } = openLink();

        fireEvent.change(input, { target: { value: 'https://example.com/a.png' } });

        fireEvent.click(screen.getByRole('button', { name: /actions.add/ }));

        expect(upload.addUrl).toHaveBeenCalledTimes(1);
    });
});
