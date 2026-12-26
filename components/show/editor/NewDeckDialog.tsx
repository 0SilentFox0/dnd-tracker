'use client';

import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Input } from '@/components/ui/input';
import { DECK_TITLE_MAX } from '@/lib/constants/media/show';
import { useDraftState } from '@/lib/hooks/common';

export function NewDeckDialog({
    open,
    onOpenChange,
    onCreate,
    pending,
}: {
    open: boolean;
    onOpenChange(open: boolean): void;
    onCreate(title: string): Promise<boolean>;
    pending: boolean;
}) {
    const tf = useTranslations('common.form');

    const t = useTranslations('show');

    const tc = useTranslations('common');

    const { draft, set, reset } = useDraftState({ title: '' });

    const trimmed = draft.title.trim();

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: t('newDeck.title'),
            }}
            submit={{
                label: tc('actions.create'),
                canSubmit: !!trimmed,
                hint: tf('titleRequired'),
                pending,
            }}
            form={{ id: 'new-deck-form', className: '' }}
            onSubmit={async () => {
                if (await onCreate(trimmed)) reset();
            }}
        >
            <Input
                aria-label={t('newDeck.name')}
                placeholder={t('newDeck.name')}
                maxLength={DECK_TITLE_MAX}
                value={draft.title}
                onChange={(e) => set('title', e.target.value)}
            />
        </FormDialog>
    );
}
