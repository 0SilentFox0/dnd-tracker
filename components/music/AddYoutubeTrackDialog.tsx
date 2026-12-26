'use client';

import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Input } from '@/components/ui/input';
import { TRACK_TITLE_MAX } from '@/lib/constants/media/music';
import { useDraftState } from '@/lib/hooks/common';
import { parseYoutubeId } from '@/lib/utils/audio/youtube-id';

export function AddYoutubeTrackDialog({
    open,
    onOpenChange,
    onSubmit,
    pending,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    onSubmit: (data: { url: string; title?: string }) => Promise<boolean>;
    pending: boolean;
}) {
    const t = useTranslations();

    const { draft, set, reset } = useDraftState({ url: '', title: '' });

    const { url, title } = draft;

    const valid = parseYoutubeId(url) !== null;

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: t('music.youtube.title'),
                description: t('music.youtube.description'),
            }}
            submit={{
                label: t('common.actions.add'),
                canSubmit: valid,
                pending,
            }}
            form={{ id: 'add-youtube-track', className: 'flex flex-col gap-3' }}
            onSubmit={async () => {
                if (
                    await onSubmit({
                        url: url.trim(),
                        ...(title.trim() && { title: title.trim() }),
                    })
                ) {
                    reset();
                    onOpenChange(false);
                }
            }}
        >
            <Input
                aria-label={t('music.youtube.urlLabel')}
                placeholder="https://youtu.be/…"
                value={url}
                onChange={(e) => set('url', e.target.value)}
            />
            {url && !valid && (
                <p className="text-xs text-[var(--enemy)]">
                    {t('music.youtube.urlInvalid')}
                </p>
            )}
            <Input
                aria-label={t('music.youtube.titleLabel')}
                placeholder={t('music.youtube.titlePlaceholder')}
                maxLength={TRACK_TITLE_MAX}
                value={title}
                onChange={(e) => set('title', e.target.value)}
            />
        </FormDialog>
    );
}
