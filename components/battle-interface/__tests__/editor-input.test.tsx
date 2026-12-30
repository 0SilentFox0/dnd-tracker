/**
 * @vitest-environment happy-dom
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
    within,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/lib/hooks/common/device/useIsMobile', async (original) => ({
    ...(await original<object>()),
    useIsCompact: () => false,
}));

import { InterfaceEditor } from '../InterfaceEditor';

import '@/lib/test/install-systems';
import '@/components/systems/registry';
import { ConfirmProvider } from '@/components/ui/confirm-dialog';
import { resetHudVisibility } from '@/lib/hooks/battle/scene/hud/useHudVisibility';
import { uiLayoutKeys } from '@/lib/hooks/battle-interface';
import { battleMapKeys } from '@/lib/hooks/battle-maps/keys';
import { DEFAULT_RULES } from '@/lib/utils/rules/__tests__/fixtures/default-rules';

const fetched = vi.fn();

function renderEditor() {
    const client = new QueryClient();

    client.setQueryData(uiLayoutKeys.view('c1'), { version: 0, layout: null });
    client.setQueryData(battleMapKeys.list('c1'), []);

    return render(
        <QueryClientProvider client={client}>
            <ConfirmProvider>
                <InterfaceEditor campaignId="c1" rules={DEFAULT_RULES} />
            </ConfirmProvider>
        </QueryClientProvider>
    );
}

const row = (id: string) =>
    within(screen.getByTestId(`row-${id}`)).getAllByRole('button');

const pick = (id: string) => fireEvent.click(row(id)[0]);

const button = (name: RegExp) => screen.getByRole('button', { name });

const radio = (name: RegExp) => screen.getByRole('radio', { name });

const width = () =>
    screen.getByRole<HTMLInputElement>('textbox', { name: /editor\.width/ });

const stageButton = (id: string) =>
    within(screen.getByTestId(`stage-${id}`)).getByRole('button', {
        name: new RegExp(`blocks\\.${id}`),
    });

const said = () => screen.getByTestId('said').textContent;

const key = (init: KeyboardEventInit, target: Element = document.body) =>
    act(() => void fireEvent.keyDown(target, init));

/** typed but not committed: no Enter, no blur */
const type = (value: string) => {
    const input = width();

    act(() => input.focus());
    fireEvent.change(input, { target: { value } });

    return input;
};

beforeEach(() => {
    vi.stubGlobal('fetch', fetched);
});

afterEach(() => {
    cleanup();
    fetched.mockReset();
    resetHudVisibility();
});

describe('InterfaceEditor input', () => {
    it('keeps a typed number when another block is pressed', () => {
        renderEditor();
        pick('palette');

        const before = width().value;

        type('2000');
        fireEvent.pointerDown(stageButton('hero'), { pointerId: 1 });
        fireEvent.pointerUp(stageButton('hero'), { pointerId: 1 });
        pick('palette');

        expect(width().value).not.toBe(before);
    });

    it('commits a field and saves on Ctrl+S', async () => {
        renderEditor();
        pick('palette');

        key({ code: 'KeyS', ctrlKey: true }, type('2000'));

        await waitFor(() => expect(fetched).toHaveBeenCalled());
        expect(String(fetched.mock.calls[0][1]?.body)).toContain('palette');
    });

    it('drops the selection of a copy that was undone', () => {
        renderEditor();
        fireEvent.click(row('log')[1]);
        fireEvent.click(button(/editor\.duplicate$/));

        key({ code: 'KeyZ', ctrlKey: true });
        fireEvent.click(button(/editor\.lockElement/));

        expect(said()).toContain('editor.refuse.noSelection');
    });

    it('drops the selection of a block the viewer does not see', () => {
        renderEditor();
        pick('dm');

        fireEvent.click(
            screen.getByRole('switch', { name: /editor\.playerEyes/ })
        );
        fireEvent.click(button(/editor\.lockElement/));

        expect(said()).toContain('editor.refuse.noSelection');
    });

    it('ignores Delete while a block is dragged', () => {
        renderEditor();

        const block = stageButton('palette');

        fireEvent.pointerDown(block, { pointerId: 1, clientX: 0 });
        fireEvent.pointerMove(block, { pointerId: 1, clientX: 40 });
        key({ key: 'Delete' });

        expect(screen.getByTestId('stage-palette')).toBeTruthy();

        fireEvent.pointerCancel(block, { pointerId: 1, clientX: 40 });
        key({ key: 'Delete' });

        expect(screen.queryByTestId('stage-palette')).toBeNull();
    });

    it('shows a glass block as thin and lets it be ornate', () => {
        renderEditor();
        pick('tools');
        fireEvent.click(radio(/editor\.style$/));

        expect(radio(/frames\.thin/)).toHaveAttribute('aria-checked', 'true');

        fireEvent.click(radio(/frames\.ornate/));

        expect(radio(/frames\.ornate/)).toHaveAttribute(
            'aria-checked',
            'true'
        );
        expect(
            screen
                .getByTestId('stage-tools')
                .querySelector('[data-frame="ornate"]')
        ).not.toBeNull();
    });

    it('takes one undo step for one slider gesture', () => {
        renderEditor();
        pick('palette');
        fireEvent.click(radio(/editor\.style$/));

        const slider = screen.getByRole<HTMLInputElement>('slider', {
            name: /editor\.bg/,
        });

        for (const value of ['90', '80', '70'])
            fireEvent.change(slider, { target: { value } });

        fireEvent.pointerUp(slider);
        fireEvent.change(slider, { target: { value: '60' } });
        fireEvent.keyUp(slider, { key: 'ArrowLeft' });

        key({ code: 'KeyZ', ctrlKey: true });
        expect(slider.value).toBe('70');

        key({ code: 'KeyZ', ctrlKey: true });
        expect(slider.value).toBe('100');
    });

    it('widens the touch area of the handles that move, up to half a side', () => {
        renderEditor();
        pick('hero');

        const moving = screen.getByTestId('handle-n');

        expect(moving.className).toContain('ie-handle');
        expect(moving.style.getPropertyValue('--hit-w')).toMatch(/px$/);
        expect(
            parseFloat(moving.style.getPropertyValue('--hit-w'))
        ).toBeLessThanOrEqual(40);
        expect(screen.getByTestId('handle-s').className).not.toContain(
            'ie-handle'
        );
    });
});
