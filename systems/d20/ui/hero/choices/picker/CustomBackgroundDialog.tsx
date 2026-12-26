'use client';

import { useEffect, useRef } from 'react';
import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useCreateBackgroundForm } from '@/systems/d20/hooks/backgrounds';
import {
    SkillsField,
    ToolsField,
} from '@/systems/d20/ui/hero/choices/editor/BackgroundFields';
import type { BackgroundData } from '@/types/backgrounds';

interface CustomBackgroundDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    campaignId: string;
    onCreated: (background: BackgroundData) => void;
}

export function CustomBackgroundDialog({
    open,
    onOpenChange,
    campaignId,
    onCreated,
}: CustomBackgroundDialogProps) {
    const t = useTranslations('backgrounds');

    const tw = useTranslations('choices.wizard.background.custom');

    const tc = useTranslations('common');

    const { form, status, actions } = useCreateBackgroundForm(
        campaignId,
        (background) => {
            onOpenChange(false);

            onCreated(background);
        }
    );

    // a background created for a cancelled dialog is not selected
    const session = useRef(0);

    useEffect(() => {
        if (!open) session.current += 1;
    }, [open]);

    const submit = () => {
        const sent = session.current;

        actions.submit(() => session.current === sent);
    };

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: tw('title'),
                description: tw('description'),
            }}
            submit={{
                label: t('create.submit'),
                canSubmit: status.canSubmit,
                pending: status.isSaving,
            }}
            cancel={{ label: tc('actions.cancel') }}
            onSubmit={submit}
        >
            <div className="space-y-2">
                <Label htmlFor="custom-background-name">{t('form.name')}</Label>
                <Input
                    id="custom-background-name"
                    required
                    value={form.data.name}
                    onChange={(e) => form.patch({ name: e.target.value })}
                />
            </div>
            <div className="space-y-2">
                <Label htmlFor="custom-background-description">
                    {t('form.description')}
                </Label>
                <Textarea
                    id="custom-background-description"
                    value={form.data.description ?? ''}
                    onChange={(e) =>
                        form.patch({ description: e.target.value || null })
                    }
                />
            </div>
            <SkillsField data={form.data} patch={form.patch} />
            <ToolsField data={form.data} patch={form.patch} />
        </FormDialog>
    );
}
