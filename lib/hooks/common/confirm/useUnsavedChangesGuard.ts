'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import type { ConfirmFn } from './context';
import { useConfirm } from './useConfirm';

const MODIFIED = (e: MouseEvent) =>
    e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

type CommonT = ReturnType<typeof useTranslations<'common'>>;

/** True when it is fine to leave; with `save` the question also offers to save first. */
const askToLeave = (
    confirm: ConfirmFn,
    t: CommonT,
    save?: () => Promise<boolean>
) =>
    confirm(
        save
            ? {
                  title: t('confirm.savedTitle'),
                  description: t('confirm.unsavedText'),
                  cancelLabel: t('confirm.stay'),
                  alternativeLabel: t('confirm.leaveUnsaved'),
                  confirmLabel: t('confirm.saveAndLeave'),
                  // a failed save keeps the page
                  onConfirm: async () => {
                      if (!(await save())) throw new Error(t('confirm.failed'));
                  },
              }
            : {
                  title: t('confirm.unsavedTitle'),
                  confirmLabel: t('confirm.leave'),
                  destructive: true,
              }
    );

// one question answers for every guard on the page; the value marks a form that leaves after its own save
const guards = new Map<() => void, boolean>();

// forms to re-arm when their save did not lead away
const savedForms = new Set<() => void>();

/** Returns the same question for a way out that is not a link: resolves to true when it is fine to leave. */
export function useUnsavedChangesGuard(
    active: boolean,
    onLeave?: () => void,
    /** True for a link the draft survives: a page of the same editor */
    keeps?: (url: URL) => boolean,
    ownForm = false,
    /** saves the draft, for «save and leave»; false when it did not */
    save?: () => Promise<boolean>
): () => Promise<boolean> {
    const t = useTranslations('common');

    const router = useRouter();

    const confirm = useConfirm();

    const latest = useRef({ router, confirm, t, onLeave, keeps, save });

    useEffect(() => {
        latest.current = { router, confirm, t, onLeave, keeps, save };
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
            const asked = [...guards.keys()];

            void askToLeave(
                latest.current.confirm,
                latest.current.t,
                latest.current.save
            ).then((ok) => {
                if (!ok) return;

                asked.forEach((notify) => notify());
                latest.current.router.push(
                    url.pathname + url.search + url.hash
                );
            });
        };

        guards.set(leave, ownForm);
        window.addEventListener('beforeunload', warn);
        document.addEventListener('click', onClick, true);

        return () => {
            guards.delete(leave);
            window.removeEventListener('beforeunload', warn);
            document.removeEventListener('click', onClick, true);
        };
    }, [active, ownForm]);

    return useCallback(
        async () =>
            !active ||
            askToLeave(
                latest.current.confirm,
                latest.current.t,
                latest.current.save
            ),
        [active]
    );
}

/** The guard of a form that leaves after its save: that leave does not ask about the form itself. */
export function useFormGuard(dirty: boolean, saved: boolean): void {
    const [stayed, setStayed] = useState(false);

    useEffect(() => {
        const stay = () => setStayed(true);

        savedForms.add(stay);

        return () => void savedForms.delete(stay);
    }, []);

    useUnsavedChangesGuard(
        dirty && (!saved || stayed),
        undefined,
        undefined,
        true
    );
}

/** The way off a page after a save: asks first while another draft of the page is unsaved. */
export function useLeaveAfterSave(): (go: () => void) => void {
    const t = useTranslations('common');

    const confirm = useConfirm();

    return useCallback(
        (go: () => void) => {
            const others = [...guards].filter(([, ownForm]) => !ownForm);

            if (!others.length) return go();

            const forms = [...savedForms];

            void askToLeave(confirm, t).then((ok) => {
                if (!ok) return forms.forEach((stay) => stay());

                others.forEach(([notify]) => notify());
                go();
            });
        },
        [confirm, t]
    );
}
