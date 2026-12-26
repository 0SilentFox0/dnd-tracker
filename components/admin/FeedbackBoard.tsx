'use client';

import Image from 'next/image';
import { useLocale, useTranslations } from 'next-intl';

import { HudButton } from '@/components/hud';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { FEEDBACK_STATUSES } from '@/lib/constants/feedback';
import { useAdminFeedback } from '@/lib/hooks/feedback';

export function FeedbackBoard() {
    const t = useTranslations('admin.feedback');

    const tActions = useTranslations('common.actions');

    const dateLocale = useLocale();

    const board = useAdminFeedback();

    const { items, loading, error, selection, status: statusActions } = board;

    const { details } = selection;

    return (
        <section className="space-y-4">
            <header className="flex items-center justify-between gap-3">
                <h1 className="hud-sc text-2xl text-hud-ink">{t('title')}</h1>
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={board.refresh}
                    disabled={board.refreshing}
                >
                    {t('refresh')}
                </Button>
            </header>
            {loading && (
                <p className="text-sm text-hud-muted">{t('loading')}</p>
            )}
            {error && (
                <p role="alert" className="text-sm text-hud-crimson-fg">
                    {t('error')}
                </p>
            )}
            <div className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-4">
                {FEEDBACK_STATUSES.map((column) => {
                    const statusItems = items.filter(
                        (item) => item.status === column
                    );

                    return (
                        <section
                            key={column}
                            aria-label={t(`statuses.${column}`)}
                            className="min-h-44 rounded-xl border border-hud-line bg-hud-panel/60 p-3"
                        >
                            <header className="mb-3 flex items-center justify-between gap-2">
                                <h2 className="hud-sc text-sm text-hud-ink">
                                    {t(`statuses.${column}`)}
                                </h2>
                                <span className="rounded-full bg-hud-panel-2 px-2 py-0.5 text-xs text-hud-muted">
                                    {statusItems.length}
                                </span>
                            </header>
                            <div className="space-y-2">
                                {statusItems.map((item) => (
                                    <HudButton
                                        type="button"
                                        key={item.id}
                                        onClick={() =>
                                            selection.select(item.id)
                                        }
                                        className="ds-interactive flex w-full flex-col items-start rounded-lg border border-hud-line bg-hud-panel px-3 py-3 text-left text-sm whitespace-normal hover:border-hud-accent/60"
                                    >
                                        <span className="block w-full">
                                            <span className="line-clamp-4 block whitespace-pre-wrap text-hud-ink">
                                                {item.message}
                                            </span>
                                            <span className="mt-3 block truncate text-xs text-hud-muted">
                                                {item.user.displayName ||
                                                    item.user.email}
                                            </span>
                                            <span className="mt-1 flex justify-between gap-2 text-xs text-hud-muted">
                                                <time dateTime={item.createdAt}>
                                                    {new Date(
                                                        item.createdAt
                                                    ).toLocaleDateString(
                                                        dateLocale
                                                    )}
                                                </time>
                                                {item.attachmentCount > 0 && (
                                                    <span>
                                                        {t('images', {
                                                            count: item.attachmentCount,
                                                        })}
                                                    </span>
                                                )}
                                            </span>
                                        </span>
                                    </HudButton>
                                ))}
                                {!loading && statusItems.length === 0 && (
                                    <p className="px-1 py-3 text-xs text-hud-muted">
                                        {t('empty')}
                                    </p>
                                )}
                            </div>
                        </section>
                    );
                })}
            </div>
            {board.hasMore && (
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={board.loadMore}
                    disabled={board.loadingMore}
                >
                    {t('loadMore')}
                </Button>
            )}
            <ResponsiveDialog
                open={!!selection.id}
                onOpenChange={(open) => !open && selection.select(null)}
                title={
                    details?.user.displayName ||
                    details?.user.email ||
                    t('title')
                }
                description={
                    details
                        ? `${t('author')}: ${details.user.email} · ${new Date(details.createdAt).toLocaleString(dateLocale)}`
                        : undefined
                }
                size="lg"
                className="max-w-3xl"
            >
                {details ? (
                    <>
                        <p className="text-sm break-words whitespace-pre-wrap text-hud-ink">
                            {details.message}
                        </p>
                        {details.attachments.length > 0 && (
                            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                                {details.attachments.map(
                                    (attachment) =>
                                        attachment.url && (
                                            <a
                                                key={attachment.label}
                                                href={attachment.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="space-y-1"
                                            >
                                                {/* Signed URLs are returned only by the admin detail API. */}
                                                <Image
                                                    src={attachment.url}
                                                    alt={attachment.label}
                                                    width={640}
                                                    height={480}
                                                    unoptimized
                                                    className="max-h-64 w-full rounded-lg border border-hud-line object-contain"
                                                />
                                                <span className="text-xs text-hud-muted">
                                                    {attachment.label}
                                                </span>
                                            </a>
                                        )
                                )}
                            </div>
                        )}
                        <div className="flex flex-wrap gap-2 border-t border-hud-line pt-4">
                            {FEEDBACK_STATUSES.map((value) => (
                                <Button
                                    key={value}
                                    type="button"
                                    size="sm"
                                    variant={
                                        details.status === value
                                            ? 'default'
                                            : 'outline'
                                    }
                                    disabled={
                                        statusActions.saving ||
                                        details.status === value
                                    }
                                    onClick={() => statusActions.change(value)}
                                >
                                    {t(`statuses.${value}`)}
                                </Button>
                            ))}
                        </div>
                    </>
                ) : selection.failed ? (
                    <div className="space-y-3">
                        <p role="alert" className="text-sm text-hud-crimson-fg">
                            {t('error')}
                        </p>
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={selection.retry}
                        >
                            {tActions('retry')}
                        </Button>
                    </div>
                ) : (
                    <p className="text-sm text-hud-muted">{t('loading')}</p>
                )}
            </ResponsiveDialog>
        </section>
    );
}
