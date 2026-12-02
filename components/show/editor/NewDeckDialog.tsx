'use client';

import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/FormDialog';
import { Input } from '@/components/ui/input';
import { DECK_TITLE_MAX } from '@/lib/constants/show';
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
    const t = useTranslations('show');

    const tc = useTranslations('common');

    const { draft, set, reset } = useDraftState({ title: '' }, open);

    const trimmed = draft.title.trim();

    return (
        <FormDialog
            open={open}
            onOpenChange={onOpenChange}
            title={t('newDeck.title')}
            submitLabel={tc('actions.create')}
            canSubmit={!!trimmed}
            pending={pending}
            formClassName=""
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
