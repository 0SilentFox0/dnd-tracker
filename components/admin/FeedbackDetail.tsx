'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { FEEDBACK_STATUSES } from '@/lib/constants/platform/feedback';
import type { useAdminFeedback } from '@/lib/hooks/feedback';

type Board = ReturnType<typeof useAdminFeedback>;

export function FeedbackDetail({
    selection,
    status: statusActions,
}: {
    selection: Board['selection'];
    status: Board['status'];
}) {
    const t = useTranslations('admin.feedback');

    const tStates = useTranslations('common.states');

    const { details } = selection;

    if (!details)
        return selection.failed ? (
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
                    {tStates('retry')}
                </Button>
            </div>
        ) : (
            <p className="text-sm text-hud-muted">{t('loading')}</p>
        );

    return (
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
                            details.status === value ? 'default' : 'outline'
                        }
                        disabled={
                            statusActions.saving || details.status === value
                        }
                        onClick={() => statusActions.change(value)}
                    >
                        {t(`statuses.${value}`)}
                    </Button>
                ))}
            </div>
        </>
    );
}
