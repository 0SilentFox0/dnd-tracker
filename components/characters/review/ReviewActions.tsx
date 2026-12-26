'use client';

import { type FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';

import { HudSection } from '@/components/hud/form';
import { HudPanel } from '@/components/hud/page';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { Textarea } from '@/components/ui/textarea';
import { useReviewCharacter } from '@/lib/hooks/characters';
import {
    useConfirm,
    useGuardedClose,
    useNotify,
} from '@/lib/hooks/common';

const FORM_ID = 'review-return-form';

function ReturnDialog({
    open,
    onOpenChange,
    review,
}: {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    review: ReturnType<typeof useReviewCharacter>;
}) {
    const t = useTranslations('characters.review');

    const tc = useTranslations('common.actions');

    const notify = useNotify();

    const [note, setNote] = useState('');

    const close = useGuardedClose(!!note.trim(), () => {
        setNote('');
        onOpenChange(false);
    });

    const sendBack = async (e: FormEvent) => {
        e.preventDefault();

        try {
            await review.returnWithNote(note.trim());
            onOpenChange(false);
            setNote('');
            void notify(t('returned'));
        } catch (error) {
            void notify(
                error instanceof Error && error.message
                    ? error.message
                    : t('returnFailed')
            );
        }
    };

    return (
        <ResponsiveDialog
            open={open}
            onOpenChange={(next) => (next ? onOpenChange(true) : void close())}
            size="sm"
            hud
            title={t('returnWithNote')}
            footer={
                <>
                    <Button
                        variant="outline"
                        onClick={() => void close()}
                    >
                        {tc('cancel')}
                    </Button>
                    <Button
                        type="submit"
                        form={FORM_ID}
                        disabled={review.isPending || !note.trim()}
                    >
                        {t('return')}
                    </Button>
                </>
            }
        >
            <form id={FORM_ID} onSubmit={(e) => void sendBack(e)}>
                <Textarea
                    required
                    maxLength={1000}
                    rows={4}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    aria-label={t('notePlaceholder')}
                    placeholder={t('notePlaceholder')}
                />
            </form>
        </ResponsiveDialog>
    );
}

export function ReviewActions({
    campaignId,
    characterId,
    name,
}: {
    campaignId: string;
    characterId: string;
    name: string;
}) {
    const t = useTranslations('characters.review');

    const tk = useTranslations('choices.kit');

    const review = useReviewCharacter(campaignId, characterId);

    const confirm = useConfirm();

    const notify = useNotify();

    const [open, setOpen] = useState(false);

    const approve = () =>
        confirm({
            title: t('approveTitle'),
            description: t('approveDescription', { name }),
            confirmLabel: t('approve'),
            onConfirm: async () => {
                const { kitSkipped } = await review.approve();

                void notify(
                    kitSkipped?.length
                        ? `${t('approved')}\n${tk('skipped', { names: kitSkipped.join(', ') })}`
                        : t('approved')
                );
            },
        });

    return (
        <HudPanel className="mx-3 mt-3">
            <HudSection
                title={t('panelTitle')}
                action={
                    <div className="flex flex-wrap gap-2">
                        <Button
                            type="button"
                            size="sm"
                            onClick={() => void approve()}
                            disabled={review.isPending}
                        >
                            {t('approve')}
                        </Button>
                        <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setOpen(true)}
                            disabled={review.isPending}
                        >
                            {t('returnWithNote')}
                        </Button>
                    </div>
                }
            >
                <p className="text-sm text-hud-muted">{t('panelHint')}</p>
            </HudSection>
            <ReturnDialog open={open} onOpenChange={setOpen} review={review} />
        </HudPanel>
    );
}
