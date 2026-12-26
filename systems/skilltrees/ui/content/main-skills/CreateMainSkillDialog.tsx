'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';

import { MainSkillFormFields } from './MainSkillFormFields';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { useDialogSession, useNotify } from '@/lib/hooks/common';
import { useSpellGroups } from '@/lib/hooks/systems-kit';
import { useCreateMainSkill } from '@/systems/skilltrees/hooks';
import { buildMainSkillPayload } from '@/systems/skilltrees/rules/form/payload';
import type { MainSkillFormData } from '@/systems/skilltrees/types';

const EMPTY: MainSkillFormData = {
    name: '',
    color: '#000000',
    icon: '',
    isEnableInSkillTree: false,
    spellGroupId: null,
};

interface CreateMainSkillDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    campaignId: string;
}

export function CreateMainSkillDialog({
    open,
    onOpenChange,
    campaignId,
}: CreateMainSkillDialogProps) {
    const t = useTranslations();

    const notify = useNotify();

    const router = useRouter();

    const createMainSkillMutation = useCreateMainSkill(campaignId);

    const { data: spellGroups = [] } = useSpellGroups(campaignId, {
        enabled: open,
    });

    const [formData, setFormData] = useState<MainSkillFormData>(EMPTY);

    const begin = useDialogSession(open);

    const handleSubmit = async () => {
        if (!formData.name.trim()) {
            void notify(t('common.form.nameRequired'));

            return;
        }

        const isCurrent = begin();

        try {
            await createMainSkillMutation.mutateAsync(
                buildMainSkillPayload(formData)
            );
            router.refresh();

            if (!isCurrent()) return;

            setFormData(EMPTY);
            onOpenChange(false);
        } catch (error) {
            console.error('Error creating main skill:', error);
            void notify(
                error instanceof Error
                    ? error.message
                    : t('skills.mainSkills.list.createFailed')
            );
        }
    };

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: t('skills.mainSkills.create.title'),
                description: t('skills.mainSkills.create.description'),
                size: 'sm',
            }}
            submit={{
                label: createMainSkillMutation.isPending
                    ? t('common.actions.creating')
                    : t('common.actions.create'),
                pending: createMainSkillMutation.isPending,
            }}
            cancel={{ label: t('common.actions.cancel') }}
            form={{ id: 'create-main-skill-form', className: 'space-y-4' }}
            onSubmit={handleSubmit}
        >
            <MainSkillFormFields
                form={formData}
                onChange={(patch) =>
                    setFormData((prev) => ({ ...prev, ...patch }))
                }
                spellGroups={spellGroups}
            />
        </FormDialog>
    );
}
