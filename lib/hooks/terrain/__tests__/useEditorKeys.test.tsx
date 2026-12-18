// @vitest-environment happy-dom
import { useRef } from 'react';
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useEditorKeys } from '../useEditorKeys';

import { isTerrainEditorOpen } from '@/lib/utils/terrain/editor-open';

const handle = vi.fn(() => true);

function Host() {
    const rootRef = useRef<HTMLDivElement>(null);

    useEditorKeys({ rootRef, handle });

    return (
        <div ref={rootRef} tabIndex={-1}>
            <input type="text" data-testid="field" />
        </div>
    );
}

afterEach(() => {
    cleanup();
    handle.mockClear();
});

describe('useEditorKeys', () => {
    it('raises the open flag while mounted only', () => {
        const { unmount } = render(<Host />);

        expect(isTerrainEditorOpen()).toBe(true);

        unmount();

        expect(isTerrainEditorOpen()).toBe(false);
    });

    it('swallows handled keys but lets unhandled ones reach bubble listeners', () => {
        const page = vi.fn();

        window.addEventListener('keydown', page);
        render(<Host />);

        handle.mockReturnValueOnce(true);
        fireEvent.keyDown(document.body, { code: 'KeyB', key: 'b' });

        expect(page).not.toHaveBeenCalled();

        handle.mockReturnValueOnce(false);
        fireEvent.keyDown(document.body, { code: 'Space', key: ' ' });

        expect(page).toHaveBeenCalledTimes(1);

        window.removeEventListener('keydown', page);
    });

    it('lets an unhandled key reach a React onKeyDown inside the root', () => {
        const onKeyDown = vi.fn();

        function Inner() {
            const rootRef = useRef<HTMLDivElement>(null);

            useEditorKeys({ rootRef, handle: () => false });

            return (
                <div ref={rootRef} tabIndex={-1}>
                    <button type="button" data-testid="btn" onKeyDown={onKeyDown} />
                </div>
            );
        }

        const { getByTestId } = render(<Inner />);

        fireEvent.keyDown(getByTestId('btn'), { key: 'Enter' });

        expect(onKeyDown).toHaveBeenCalledTimes(1);
    });

    it('treats keys from an outside button as the editor\'s', () => {
        render(
            <>
                <Host />
                <button type="button" data-testid="outside" />
            </>
        );

        const outside = document.querySelector<HTMLElement>('[data-testid=outside]');

        fireEvent.keyDown(outside as HTMLElement, { code: 'KeyB', key: 'b' });

        expect(handle).toHaveBeenCalledTimes(1);
    });

    it('passes keys from another dialog through', () => {
        render(
            <>
                <Host />
                <div role="dialog">
                    <button type="button" data-testid="in-dialog" />
                </div>
            </>
        );

        fireEvent.keyDown(document.querySelector('[data-testid=in-dialog]') as HTMLElement, { key: 'b' });

        expect(handle).not.toHaveBeenCalled();
    });

    it('refocuses the root when focus lands outside any layer', () => {
        const { container } = render(
            <>
                <Host />
                <button type="button" data-testid="outside" />
            </>
        );

        (container.querySelector('[data-testid=outside]') as HTMLElement).focus();

        expect(document.activeElement).toBe(container.querySelector('[tabindex="-1"]'));
    });

    it('leaves typing in a text input untouched', () => {
        const { getByTestId } = render(<Host />);

        const own = vi.fn();

        const input = getByTestId('field');

        input.addEventListener('keydown', own);
        fireEvent.keyDown(input, { key: 'b' });

        expect(own).toHaveBeenCalledTimes(1);
        expect(handle).not.toHaveBeenCalled();
    });

    it('calls handle once for Ctrl+Z', () => {
        render(<Host />);

        fireEvent.keyDown(document.body, { key: 'z', ctrlKey: true });

        expect(handle).toHaveBeenCalledTimes(1);
    });

    it('focuses the root on mount', () => {
        const { container } = render(<Host />);

        expect(document.activeElement).toBe(container.firstChild);
    });
});
