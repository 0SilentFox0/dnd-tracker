// @vitest-environment happy-dom
import type { ReactNode } from 'react';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
    useFormGuard,
    useLeaveAfterSave,
    useUnsavedChangesGuard,
} from '../useUnsavedChangesGuard';

import { ConfirmContext } from '@/lib/hooks/common/confirm/context';

const push = vi.hoisted(() => vi.fn());

vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const confirm = vi.fn();

const wrapper = ({ children }: { children: ReactNode }) => (
    <ConfirmContext.Provider value={confirm}>
        {children}
    </ConfirmContext.Provider>
);

const link = (href: string, attrs: Record<string, string> = {}) => {
    const a = document.body.appendChild(document.createElement('a'));

    a.setAttribute('href', href);
    Object.entries(attrs).forEach(([k, v]) => a.setAttribute(k, v));

    return a;
};

const click = (el: Element, init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', {
        bubbles: true,
        cancelable: true,
        button: 0,
        ...init,
    });

    el.dispatchEvent(event);

    return event;
};

const flush = () => act(async () => void (await Promise.resolve()));

beforeEach(() => {
    confirm.mockReset();
    push.mockReset();
});

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

describe('useUnsavedChangesGuard', () => {
    it('неактивний — клік проходить', () => {
        renderHook(() => useUnsavedChangesGuard(false), { wrapper });

        expect(click(link('/campaigns/x')).defaultPrevented).toBe(false);
        expect(confirm).not.toHaveBeenCalled();
    });

    it('внутрішнє посилання: підтвердження, потім router.push; відмова — лишаємось', async () => {
        renderHook(() => useUnsavedChangesGuard(true), { wrapper });
        confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);

        const a = link('/campaigns/x?y=1#z');

        expect(click(a).defaultPrevented).toBe(true);
        await flush();
        expect(push).not.toHaveBeenCalled();

        click(a);
        await flush();
        expect(push).toHaveBeenCalledWith('/campaigns/x?y=1#z');
        expect(confirm).toHaveBeenCalledWith({
            title: 'common.confirm.unsavedTitle',
            confirmLabel: 'common.confirm.leave',
            destructive: true,
        });
    });

    it('зовнішні, _blank, модифіковані кліки й якір на цій сторінці — без підтвердження', () => {
        renderHook(() => useUnsavedChangesGuard(true), { wrapper });

        expect(click(link('https://example.com/a')).defaultPrevented).toBe(
            false
        );
        expect(click(link('/x', { target: '_blank' })).defaultPrevented).toBe(
            false
        );
        expect(click(link('/y'), { ctrlKey: true }).defaultPrevented).toBe(
            false
        );
        expect(click(link('#top')).defaultPrevented).toBe(false);
        expect(confirm).not.toHaveBeenCalled();
    });

    it('the returned question asks only while there is something to lose', async () => {
        const { result, rerender } = renderHook(
            ({ active }) => useUnsavedChangesGuard(active),
            { wrapper, initialProps: { active: false } }
        );

        expect(await result.current()).toBe(true);
        expect(confirm).not.toHaveBeenCalled();

        rerender({ active: true });
        confirm.mockResolvedValueOnce(false);

        expect(await result.current()).toBe(false);
        expect(confirm).toHaveBeenCalledOnce();
    });

    it('one question answers for every active guard, a refusal for none', async () => {
        const form = vi.fn();

        const draft = vi.fn();

        const idle = vi.fn();

        renderHook(() => useUnsavedChangesGuard(true, form), { wrapper });
        renderHook(() => useUnsavedChangesGuard(false, idle), { wrapper });

        const { rerender } = renderHook(
            ({ active }) => useUnsavedChangesGuard(active, draft),
            { wrapper, initialProps: { active: true } }
        );

        confirm.mockResolvedValueOnce(false);
        click(link('/campaigns/x'));
        await flush();
        expect(form).not.toHaveBeenCalled();
        expect(draft).not.toHaveBeenCalled();

        let answer: (ok: boolean) => void = () => {};

        confirm.mockReturnValueOnce(
            new Promise<boolean>((resolve) => {
                answer = resolve;
            })
        );
        click(link('/campaigns/y'));
        // the draft is being saved again while the question is open
        rerender({ active: false });
        answer(true);
        await flush();

        expect(confirm).toHaveBeenCalledTimes(2);
        expect(form).toHaveBeenCalledOnce();
        expect(draft).toHaveBeenCalledOnce();
        expect(idle).not.toHaveBeenCalled();
        expect(push).toHaveBeenCalledWith('/campaigns/y');
    });
});

describe('useLeaveAfterSave', () => {
    const page = (saved: boolean, other: boolean) =>
        renderHook(
            ({ saved, other }) => {
                useFormGuard(true, saved);
                useUnsavedChangesGuard(other);

                return useLeaveAfterSave();
            },
            { wrapper, initialProps: { saved, other } }
        );

    it('does not ask about the saved form itself, even while its guard still stands', () => {
        const go = vi.fn();

        page(false, false).result.current(go);

        expect(go).toHaveBeenCalledOnce();
        expect(confirm).not.toHaveBeenCalled();
    });

    it('re-arms the saved form when the person stays', async () => {
        confirm.mockResolvedValue(false);

        const view = page(false, true);

        const go = vi.fn();

        view.result.current(go);
        await flush();
        view.rerender({ saved: true, other: false });
        await flush();

        expect(go).not.toHaveBeenCalled();

        const warn = new Event('beforeunload', { cancelable: true });

        window.dispatchEvent(warn);
        expect(warn.defaultPrevented).toBe(true);
    });
});
