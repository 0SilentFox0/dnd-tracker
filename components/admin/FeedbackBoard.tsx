'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { FEEDBACK_STATUSES, type FeedbackStatus } from '@/lib/server/feedback/constants';

type FeedbackRow = {
    id: string;
    message: string;
    status: FeedbackStatus;
    createdAt: string;
    attachmentCount: number;
    user: { id: string; email: string; displayName: string };
};

type FeedbackDetails = Omit<FeedbackRow, 'attachmentCount'> & {
    attachments: { label: string; url: string | null }[];
};

export function FeedbackBoard() {
    const t = useTranslations('admin.feedback');

    const [items, setItems] = useState<FeedbackRow[]>([]);

    const [loading, setLoading] = useState(true);

    const [error, setError] = useState(false);

    const [selectedId, setSelectedId] = useState<string | null>(null);

    const [details, setDetails] = useState<FeedbackDetails | null>(null);

    const [saving, setSaving] = useState(false);

    const load = useCallback(async () => {
        setLoading(true);
        setError(false);
        try {
            const response = await fetch('/api/admin/feedback', { cache: 'no-store' });

            if (!response.ok) throw new Error('feedback list failed');

            setItems((await response.json()) as FeedbackRow[]);
        } catch {
            setError(true);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    useEffect(() => {
        if (!selectedId) {
            setDetails(null);

            return;
        }

        let cancelled = false;

        void fetch(`/api/admin/feedback/${selectedId}`, { cache: 'no-store' })
            .then((response) => {
                if (!response.ok) throw new Error('feedback detail failed');

                return response.json() as Promise<FeedbackDetails>;
            })
            .then((item) => {
                if (!cancelled) setDetails(item);
            })
            .catch(() => {
                if (!cancelled) setError(true);
            });

        return () => {
            cancelled = true;
        };
    }, [selectedId]);

    const changeStatus = async (status: FeedbackStatus) => {
        if (!details || saving) return;

        setSaving(true);
        try {
            const response = await fetch(`/api/admin/feedback/${details.id}`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status }),
            });

            if (!response.ok) throw new Error('feedback update failed');

            setItems((current) => current.map((item) =>
                item.id === details.id ? { ...item, status } : item
            ));
            setDetails((current) => current ? { ...current, status } : current);
        } catch {
            setError(true);
        } finally {
            setSaving(false);
        }
    };

    const dateLocale = typeof document === 'undefined' ? 'uk' : document.documentElement.lang;

    return (
        <section className="space-y-4">
            <header className="flex items-center justify-between gap-3">
                <h1 className="hud-sc text-2xl text-hud-ink">{t('title')}</h1>
                <Button type="button" variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
                    {t('refresh')}
                </Button>
            </header>
            {loading && <p className="text-sm text-hud-muted">{t('loading')}</p>}
            {error && <p role="alert" className="text-sm text-hud-crimson-fg">{t('error')}</p>}
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                {FEEDBACK_STATUSES.map((status) => {
                    const statusItems = items.filter((item) => item.status === status);

                    return (
                        <section key={status} aria-label={t(`statuses.${status}`)} className="min-h-44 rounded-xl border border-hud-line bg-hud-panel/60 p-3">
                            <header className="mb-3 flex items-center justify-between gap-2">
                                <h2 className="hud-sc text-sm text-hud-ink">{t(`statuses.${status}`)}</h2>
                                <span className="rounded-full bg-hud-panel-2 px-2 py-0.5 text-xs text-hud-muted">{statusItems.length}</span>
                            </header>
                            <div className="space-y-2">
                                {statusItems.map((item) => (
                                    <Button
                                        type="button"
                                        key={item.id}
                                        onClick={() => setSelectedId(item.id)}
                                        variant="ghost"
                                        className="h-auto w-full justify-start whitespace-normal rounded-lg border border-hud-line bg-hud-panel px-3 py-3 text-left text-sm transition-colors hover:border-hud-accent/60 hover:bg-hud-panel"
                                    >
                                        <span className="block w-full">
                                            <span className="line-clamp-4 block whitespace-pre-wrap text-hud-ink">{item.message}</span>
                                            <span className="mt-3 block truncate text-xs text-hud-muted">{item.user.displayName || item.user.email}</span>
                                            <span className="mt-1 flex justify-between gap-2 text-xs text-hud-muted">
                                                <time dateTime={item.createdAt}>{new Date(item.createdAt).toLocaleDateString(dateLocale)}</time>
                                                {item.attachmentCount > 0 && <span>{t('images', { count: item.attachmentCount })}</span>}
                                            </span>
                                        </span>
                                    </Button>
                                ))}
                                {!loading && statusItems.length === 0 && (
                                    <p className="px-1 py-3 text-xs text-hud-muted">{t('empty')}</p>
                                )}
                            </div>
                        </section>
                    );
                })}
            </div>
            <ResponsiveDialog
                open={!!selectedId}
                onOpenChange={(open) => !open && setSelectedId(null)}
                title={details?.user.displayName || details?.user.email || t('title')}
                description={details ? `${t('author')}: ${details.user.email} · ${new Date(details.createdAt).toLocaleString(dateLocale)}` : undefined}
                size="lg"
                className="max-w-3xl"
            >
                    {details ? (
                        <>
                            <p className="whitespace-pre-wrap break-words text-sm text-hud-ink">{details.message}</p>
                            {details.attachments.length > 0 && (
                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                    {details.attachments.map((attachment) => attachment.url && (
                                        <a key={attachment.label} href={attachment.url} target="_blank" rel="noreferrer" className="space-y-1">
                                            {/* Signed URLs are returned only by the admin detail API. */}
                                            <Image src={attachment.url} alt={attachment.label} width={640} height={480} unoptimized className="max-h-64 w-full rounded-lg border border-hud-line object-contain" />
                                            <span className="text-xs text-hud-muted">{attachment.label}</span>
                                        </a>
                                    ))}
                                </div>
                            )}
                            <div className="flex flex-wrap gap-2 border-t border-hud-line pt-4">
                                {FEEDBACK_STATUSES.map((status) => (
                                    <Button
                                        key={status}
                                        type="button"
                                        size="sm"
                                        variant={details.status === status ? 'default' : 'outline'}
                                        disabled={saving || details.status === status}
                                        onClick={() => void changeStatus(status)}
                                    >
                                        {t(`statuses.${status}`)}
                                    </Button>
                                ))}
                            </div>
                        </>
                    ) : (
                        <p className="text-sm text-hud-muted">{t('loading')}</p>
                    )}
            </ResponsiveDialog>
        </section>
    );
}
