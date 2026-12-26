// @vitest-environment happy-dom
import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { ShowControl } from '../useShowControl';
import { useShowKeys } from '../useShowKeys';

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const press = (
    init: KeyboardEventInit & { key: string },
    target: EventTarget = window
) => {
    const event = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        ...init,
    });

    target.dispatchEvent(event);

    return event;
};

const setup = (pending = false, extraKeys: Record<string, () => void> = {}) => {
    let finish!: (ok: boolean) => void;

    const send = vi.fn(() => new Promise<boolean>((r) => (finish = r)));

    const control: ShowControl = { send, pending };

    renderHook(() => useShowKeys(control, extraKeys));

    return { send, finish: (ok = true) => finish(ok) };
};

describe('useShowKeys', () => {
    it('стрілки — next/prev, preventDefault', () => {
        const { send, finish } = setup();

        expect(press({ key: 'ArrowRight' }).defaultPrevented).toBe(true);
        expect(send).toHaveBeenLastCalledWith({ action: 'next' });
        finish();
    });

    it('repeat ігнорується, поки команда в польоті — нові клавіші відкидаються, потім знову працюють', async () => {
        const { send, finish } = setup();

        press({ key: 'ArrowRight' });
        press({ key: 'ArrowRight', repeat: true });
        press({ key: 'ArrowLeft' });
        expect(send).toHaveBeenCalledTimes(1);

        finish();
        await Promise.resolve();
        await Promise.resolve();

        press({ key: 'ArrowLeft' });
        expect(send).toHaveBeenCalledTimes(2);
        expect(send).toHaveBeenLastCalledWith({ action: 'prev' });
    });

    it('pending — клавіші не надсилаються', () => {
        const { send } = setup(true);

        press({ key: 'ArrowRight' });
        expect(send).not.toHaveBeenCalled();
    });

    it('у полі вводу, у діалозі та з відкритим діалогом — ігнор', () => {
        const { send } = setup();

        const input = document.body.appendChild(
            document.createElement('input')
        );

        press({ key: 'ArrowRight' }, input);
        expect(send).not.toHaveBeenCalled();

        const dialog = document.body.appendChild(document.createElement('div'));

        dialog.setAttribute('role', 'dialog');
        press({ key: 'ArrowRight' });
        expect(send).not.toHaveBeenCalled();
    });

    it('B перемикає заглушку (e.code — працює і на українській розкладці)', () => {
        const { send, finish } = setup();

        press({ key: 'и', code: 'KeyB' });
        expect(send).toHaveBeenLastCalledWith({ action: 'curtain' });
        finish();
    });

    it('додаткова клавіша — колбек, без команди', () => {
        const onNextRow = vi.fn();

        const { send } = setup(false, { KeyN: onNextRow });

        press({ key: 'т', code: 'KeyN' });
        expect(onNextRow).toHaveBeenCalledOnce();
        expect(send).not.toHaveBeenCalled();
    });
});

describe('useShowKeys and focused widgets', () => {
    const widget = (role: string) => {
        const el = document.body.appendChild(document.createElement('div'));

        el.setAttribute('role', role);

        return el.appendChild(document.createElement('button'));
    };

    it.each(['menu', 'listbox', 'combobox'])(
        'letters typed in a %s reach neither the show nor extra keys',
        (role) => {
            const onKey = vi.fn();

            const { send } = setup(false, { KeyN: onKey, KeyM: onKey });

            const target = widget(role);

            press({ key: 'b', code: 'KeyB' }, target);
            press({ key: 'n', code: 'KeyN' }, target);
            press({ key: 'm', code: 'KeyM' }, target);

            expect(send).not.toHaveBeenCalled();
            expect(onKey).not.toHaveBeenCalled();
        }
    );

    it.each(['tablist', 'slider', 'radiogroup'])(
        'arrows inside %s stay with the widget, letters still work',
        (role) => {
            const { send, finish } = setup();

            const target = widget(role);

            press({ key: 'ArrowRight' }, target);
            press({ key: 'ArrowLeft' }, target);
            expect(send).not.toHaveBeenCalled();

            press({ key: 'b', code: 'KeyB' }, target);
            expect(send).toHaveBeenCalledWith({ action: 'curtain' });
            finish();
        }
    );

    it('an event already handled by someone else is ignored', () => {
        const onNextRow = vi.fn();

        const { send } = setup(false, { KeyN: onNextRow });

        const target = document.body.appendChild(document.createElement('div'));

        target.addEventListener('keydown', (e) => e.preventDefault());
        press({ key: 'ArrowRight' }, target);
        press({ key: 'n', code: 'KeyN' }, target);

        expect(send).not.toHaveBeenCalled();
        expect(onNextRow).not.toHaveBeenCalled();
    });
});

describe('useShowKeys queued keys', () => {
    const settle = async () => {
        await Promise.resolve();
        await Promise.resolve();
    };

    it('runs a queued key after the show command in flight', async () => {
        let finish!: (ok: boolean) => void;

        const send = vi.fn(() => new Promise<boolean>((r) => (finish = r)));

        const sound = vi.fn();

        const next = vi.fn();

        renderHook(() =>
            useShowKeys({ send, pending: false }, { KeyN: next }, { KeyM: sound })
        );

        press({ key: 'b', code: 'KeyB' });
        press({ key: 'm', code: 'KeyM' });
        press({ key: 'n', code: 'KeyN' });
        expect(sound).not.toHaveBeenCalled();

        finish(true);
        await settle();

        expect(sound).toHaveBeenCalledOnce();
        expect(next).not.toHaveBeenCalled();
    });

    it('waits for a command sent by a button too', () => {
        const sound = vi.fn();

        const send = vi.fn(async () => true);

        const view = renderHook(
            ({ pending }) =>
                useShowKeys({ send, pending }, {}, { KeyM: sound }),
            { initialProps: { pending: true } }
        );

        press({ key: 'm', code: 'KeyM' });
        expect(sound).not.toHaveBeenCalled();

        view.rerender({ pending: false });
        expect(sound).toHaveBeenCalledOnce();
    });
});
