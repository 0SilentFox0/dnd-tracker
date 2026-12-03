'use client';

import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useDraftState } from '@/lib/hooks/common';

interface NameOnlyCreateDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    formId: string;
    texts: {
        title: string;
        description: string;
        name: string;
        namePlaceholder: string;
        submit: string;
    };
    onSubmit: (name: string) => void;
}

export function NameOnlyCreateDialog({
    open,
    onOpenChange,
    formId,
    texts,
    onSubmit,
}: NameOnlyCreateDialogProps) {
    const tf = useTranslations('common.form');

    const t = useTranslations('common.actions');

    const { draft, set, reset } = useDraftState({ name: '' });

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: texts.title,
                description: texts.description,
            }}
            submit={{
                label: texts.submit,
                canSubmit: !!draft.name.trim(),
                hint: tf('nameRequired'),
            }}
            cancel={{ label: t('cancel') }}
            form={{ id: formId, className: 'space-y-2' }}
            onSubmit={() => {
                onSubmit(draft.name.trim());
                reset();
            }}
        >
            <Label htmlFor={`${formId}-name`}>{texts.name}</Label>
            <Input
                id={`${formId}-name`}
                value={draft.name}
                onChange={(e) => set('name', e.target.value)}
                required
                placeholder={texts.namePlaceholder}
            />
        </FormDialog>
    );
}
