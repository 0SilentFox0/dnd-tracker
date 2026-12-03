'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { FormAlert } from '@/components/common/states';
import { Label } from '@/components/ui/label';
import { LabeledInput } from '@/components/ui/labeled-input';
import { Textarea } from '@/components/ui/textarea';
import { useSaveAsTemplate } from '@/lib/hooks/campaigns';
import { useNotify } from '@/lib/hooks/common';

interface SaveAsTemplateDialogProps {
    campaignId: string;
    defaultName: string;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}

export function SaveAsTemplateDialog({
    campaignId,
    defaultName,
    open,
    onOpenChange,
}: SaveAsTemplateDialogProps) {
    const tf = useTranslations('common.form');

    const t = useTranslations('campaigns');

    const tc = useTranslations('common');

    const save = useSaveAsTemplate(campaignId);

    const notify = useNotify();

    const [name, setName] = useState(defaultName);

    const [description, setDescription] = useState('');

    const [error, setError] = useState<string | null>(null);

    const handleSubmit = () => {
        setError(null);
        save.mutate(
            { name: name.trim(), description: description.trim() || undefined },
            {
                onSuccess: (template) => {
                    onOpenChange(false);
                    void notify(
                        <span>
                            {t('saveAsTemplate.created')}{' '}
                            <Link
                                href={`/campaigns/${template.id}`}
                                className="underline"
                            >
                                {t('saveAsTemplate.open')}
                            </Link>
                        </span>
                    );
                },
                onError: (err) =>
                    setError(
                        err instanceof Error
                            ? err.message
                            : t('saveAsTemplate.failed')
                    ),
            }
        );
    };

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: t('saveAsTemplate.title'),
                description: t('saveAsTemplate.description'),
            }}
            submit={{
                label: save.isPending
                    ? tc('actions.saving')
                    : t('saveAsTemplate.submit'),
                canSubmit: !!name.trim(),
                hint: tf('nameRequired'),
                pending: save.isPending,
            }}
            cancel={{ label: tc('actions.cancel'), disabled: save.isPending }}
            form={{ id: 'save-as-template-form', className: 'space-y-4' }}
            onSubmit={handleSubmit}
        >
            <LabeledInput
                id="template-name"
                label={t('saveAsTemplate.name')}
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={save.isPending}
                required
            />
            <div className="space-y-2">
                <Label htmlFor="template-description">
                    {t('saveAsTemplate.descriptionLabel')}
                </Label>
                <Textarea
                    id="template-description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    disabled={save.isPending}
                    rows={3}
                />
            </div>
            {error && <FormAlert>{error}</FormAlert>}
        </FormDialog>
    );
}
