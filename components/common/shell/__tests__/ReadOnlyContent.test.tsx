// @vitest-environment happy-dom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ReadOnlyContent } from '@/components/common/shell/ReadOnlyContent';
import { ContentAccessProvider } from '@/lib/hooks/common';

afterEach(cleanup);

function form(onSubmit: () => void) {
    return (
        <form
            onSubmit={(e) => {
                e.preventDefault();
                onSubmit();
            }}
        >
            <input aria-label="name" type="checkbox" />
            <button type="submit">save</button>
        </form>
    );
}

describe('ReadOnlyContent', () => {
    it('renders children untouched for editors', () => {
        const onSubmit = vi.fn();

        render(
            <ContentAccessProvider canEdit>
                <ReadOnlyContent>{form(onSubmit)}</ReadOnlyContent>
            </ContentAccessProvider>
        );

        fireEvent.click(screen.getByText('save'));

        expect(onSubmit).toHaveBeenCalledTimes(1);
        expect(document.querySelector('[data-read-only]')).toBeNull();
    });

    it('blocks edits and submit for players', () => {
        const onSubmit = vi.fn();

        render(
            <ContentAccessProvider canEdit={false}>
                <ReadOnlyContent>{form(onSubmit)}</ReadOnlyContent>
            </ContentAccessProvider>
        );

        const box = screen.getByLabelText('name') as HTMLInputElement;

        fireEvent.click(box);
        fireEvent.click(screen.getByText('save'));

        expect(box.checked).toBe(false);
        expect(onSubmit).not.toHaveBeenCalled();
        expect(document.querySelector('[data-read-only]')).not.toBeNull();
    });
});
