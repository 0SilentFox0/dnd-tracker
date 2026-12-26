'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Presence } from '@/components/ui/presence';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { MAX_SOUND_SECONDS } from '@/lib/constants/media/soundboard';
import { useDialogSession } from '@/lib/hooks/common';
import { useImportSoundLink } from '@/lib/hooks/soundboard';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { translateIssue } from '@/lib/i18n/translate/translate-issue';

function LinkForm({ open, onClose }: { open: boolean; onClose: () => void }) {
    const t = useTranslations('soundboard');

    const tr = useTranslator();

    const importLink = useImportSoundLink();

    const [url, setUrl] = useState('');

    const [error, setError] = useState<string | null>(null);

    const busy = importLink.isPending;

    const begin = useDialogSession(open);

    const submit = async () => {
        const sourceUrl = url.trim();

        if (!sourceUrl) return;

        setError(null);

        const isCurrent = begin();

        try {
            const { rejected } = await importLink.mutateAsync(sourceUrl);

            if (!isCurrent()) return;

            if (rejected) {
                setError(
                    rejected === 'invalid'
                        ? t('link.invalid')
                        : t('link.tooLong', { seconds: MAX_SOUND_SECONDS })
                );

                return;
            }

            onClose();
        } catch (e) {
            if (!isCurrent()) return;

            setError(
                translateIssue(tr, {
                    message: e instanceof Error ? e.message : 'link.invalid',
                })
            );
        }
    };

    return (
        <ResponsiveDialog
            hud
            open={open}
            onOpenChange={(o) => !o && onClose()}
            title={t('link.title')}
            footer={
                <Button
                    disabled={busy || !url.trim()}
                    onClick={() => void submit()}
                >
                    {t('link.import')}
                </Button>
            }
        >
            <div className="flex flex-col gap-2">
                <Label
                    variant="plain"
                    className="flex flex-col gap-1 text-xs text-hud-muted"
                >
                    {t('link.url')}
                    <Input
                        type="url"
                        value={url}
                        placeholder="https://"
                        onChange={(e) => setUrl(e.target.value)}
                    />
                </Label>
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
            </div>
        </ResponsiveDialog>
    );
}

export function LinkDialog({
    open,
    onClose,
}: {
    open: boolean;
    onClose: () => void;
}) {
    return (
        <Presence show={open}>
            {(o) => <LinkForm open={o} onClose={onClose} />}
        </Presence>
    );
}
