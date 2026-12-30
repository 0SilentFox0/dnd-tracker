'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { X } from 'lucide-react';

import { HudButton } from '@/components/hud';
import type { Toast } from '@/lib/hooks/common';

export function ToastHost({
    toasts,
    onDismiss,
}: {
    toasts: Toast[];
    onDismiss: (id: string) => void;
}) {
    const t = useTranslations('common');

    if (!toasts.length) return null;

    return (
        <div
            role="status"
            data-toasts
            aria-live="polite"
            aria-label={t('notifications.region')}
            className="pointer-events-none fixed inset-x-4 bottom-[calc(1rem+var(--float-bottom,0px)+var(--call-dock-h,0px))] z-50 flex flex-col gap-2 sm:left-auto sm:w-80"
        >
            {toasts.map((toast) => (
                <div
                    key={toast.id}
                    className="hud-surface pointer-events-auto flex items-center gap-3 rounded-lg border border-hud-line bg-hud-panel p-3 text-hud-ink shadow-[var(--hud-sh)]"
                >
                    {toast.icon && (
                        <span className="shrink-0 text-hud-muted">
                            {toast.icon}
                        </span>
                    )}
                    <span className="min-w-0 flex-1 text-sm text-hud-ink">
                        {toast.text}
                    </span>
                    {toast.href && (
                        <Link
                            href={toast.href}
                            onClick={() => onDismiss(toast.id)}
                            className="shrink-0 text-sm text-hud-ink underline"
                        >
                            {t('notifications.open')}
                        </Link>
                    )}
                    {toast.action && (
                        <HudButton
                            type="button"
                            onClick={() => {
                                toast.action?.onClick();
                                onDismiss(toast.id);
                            }}
                            className="shrink-0 text-sm text-hud-ink underline"
                        >
                            {toast.action.label}
                        </HudButton>
                    )}
                    <HudButton
                        type="button"
                        aria-label={t('ui.close')}
                        onClick={() => onDismiss(toast.id)}
                        className="shrink-0 text-hud-muted hover:text-hud-ink"
                    >
                        <X className="size-4" />
                    </HudButton>
                </div>
            ))}
        </div>
    );
}
