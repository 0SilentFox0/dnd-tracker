'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import type { ConfirmFn } from './confirm-context';
import { useConfirm } from './useConfirm';

const MODIFIED = (e: MouseEvent) =>
    e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

const askToLeave = (
    confirm: ConfirmFn,
    t: (key: 'confirm.unsavedTitle' | 'confirm.leave') => string
) =>
    confirm({
        title: t('confirm.unsavedTitle'),
        confirmLabel: t('confirm.leave'),
        destructive: true,
    });

// one question answers for every guard on the page
const guards = new Set<() => void>();

/** Returns the same question for a way out that is not a link: resolves to true when it is fine to leave. */
export function useUnsavedChangesGuard(
    active: boolean,
    onLeave?: () => void,
    /** True for a link the draft survives: a page of the same editor */
    keeps?: (url: URL) => boolean
): () => Promise<boolean> {
    const t = useTranslations('common');

    const router = useRouter();

    const confirm = useConfirm();

    const latest = useRef({ router, confirm, t, onLeave, keeps });

    useEffect(() => {
        latest.current = { router, confirm, t, onLeave, keeps };
    });

    useEffect(() => {
        if (!active) return;

        const leave = () => latest.current.onLeave?.();

        const warn = (e: BeforeUnloadEvent) => e.preventDefault();

        const onClick = (e: MouseEvent) => {
            if (e.defaultPrevented || MODIFIED(e)) return;

            const anchor = (e.target as Element | null)?.closest?.(
                'a[href]'
            ) as HTMLAnchorElement | null;

            if (
                !anchor ||
                (anchor.target && anchor.target !== '_self') ||
                anchor.hasAttribute('download')
            )
                return;

            const url = new URL(anchor.href, window.location.href);

            if (
                url.origin !== window.location.origin ||
                (url.pathname === window.location.pathname &&
                    url.search === window.location.search) ||
                latest.current.keeps?.(url)
            )
                return;

            e.preventDefault();
            e.stopPropagation();

            // a guard may go quiet while the question is open: a repeated save is on its way
            const asked = [...guards];

            void askToLeave(latest.current.confirm, latest.current.t).then(
                (ok) => {
                    if (!ok) return;

                    asked.forEach((notify) => notify());
                    latest.current.router.push(
                        url.pathname + url.search + url.hash
                    );
                }
            );
        };

        guards.add(leave);
        window.addEventListener('beforeunload', warn);
        document.addEventListener('click', onClick, true);

        return () => {
            guards.delete(leave);
            window.removeEventListener('beforeunload', warn);
            document.removeEventListener('click', onClick, true);
        };
    }, [active]);

    return useCallback(
        async () =>
            !active || askToLeave(latest.current.confirm, latest.current.t),
        [active]
    );
}
