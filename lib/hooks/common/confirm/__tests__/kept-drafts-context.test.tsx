// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
    KeptDraftsProvider,
    useHasKeptDrafts,
    useKeptDraft,
} from '../kept-drafts-context';

import { ConfirmContext } from '@/lib/hooks/common/confirm/context';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));

const confirm = async () => false;

function Field({ name }: { name: string }) {
    const [value, set] = useKeptDraft(name, 'stored', (d) => d !== 'stored');

    return (
        <input
            aria-label={name}
            value={value}
            onChange={(e) => {
                const typed = e.target.value;

                set(() => typed);
            }}
            onBlur={() => {
                set((v) => `${v}!`);
                set((v) => `${v}!`);
            }}
        />
    );
}

const Others = ({ except }: { except: string }) => (
    <output>{String(useHasKeptDrafts(except))}</output>
);

const page = (children: ReactNode) => (
    <ConfirmContext.Provider value={confirm}>
        {children}
    </ConfirmContext.Provider>
);

const type = (name: string, value: string) =>
    fireEvent.change(screen.getByLabelText(name), { target: { value } });

const asks = () =>
    !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

describe('kept drafts', () => {
    afterEach(cleanup);

    it('hold the text and the question while the field is away', () => {
        const kept = (shown: boolean) =>
            page(
                <KeptDraftsProvider>
                    {shown && <Field name="a" />}
                </KeptDraftsProvider>
            );

        const { rerender } = render(kept(true));

        expect(asks()).toBe(false);
        type('a', 'typed');
        rerender(kept(false));
        expect(asks()).toBe(true);

        rerender(kept(true));
        expect(screen.getByLabelText('a')).toHaveValue('typed');

        type('a', 'stored');
        expect(asks()).toBe(false);
    });

    it('keep two fields apart and name the others as unsaved', () => {
        render(
            page(
                <KeptDraftsProvider>
                    <Field name="a" />
                    <Field name="b" />
                    <Others except="a" />
                </KeptDraftsProvider>
            )
        );

        type('a', 'typed');
        expect(screen.getByLabelText('b')).toHaveValue('stored');
        expect(screen.getByRole('status')).toHaveTextContent('false');

        type('b', 'typed too');
        expect(screen.getByRole('status')).toHaveTextContent('true');
    });

    it('a field without a provider keeps its own draft', () => {
        render(page(<Field name="a" />));

        type('a', 'typed');
        fireEvent.blur(screen.getByLabelText('a'));

        expect(screen.getByLabelText('a')).toHaveValue('typed!!');
        expect(asks()).toBe(true);
    });
});
