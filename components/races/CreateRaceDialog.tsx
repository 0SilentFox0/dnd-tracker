'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { RaceFormFields } from './RaceFormFields';

import { withAbilityErrors } from '@/components/abilities';
import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { DEFAULT_SPELL_SLOT_PROGRESSION } from '@/lib/constants/spells/spells';
import { useTranslator } from '@/lib/i18n/react/use-translator';
import { errorMessage } from '@/lib/utils/common/error-message';
import type { RaceFormData } from '@/types/content/races';

interface CreateRaceDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    campaignId: string;
    onCreateRace: (data: RaceFormData, onSuccess: () => void) => void;
    status?: { isPending: boolean; error: unknown };
}

const EMPTY_FORM: RaceFormData = {
    name: '',
    color: '',
    availableSkills: [],
    disabledSkills: [],
    passiveAbility: {
        description: '',
        statImprovements: '',
        statModifiers: {},
    },
    spellSlotProgression: DEFAULT_SPELL_SLOT_PROGRESSION,
    abilities: [],
};

export function CreateRaceDialog({
    open,
    onOpenChange,
    campaignId,
    onCreateRace,
    status,
}: CreateRaceDialogProps) {
    const t = useTranslations('races');

    const ta = useTranslator('abilityEditor');

    const tc = useTranslations('common');

    const [formData, setFormData] = useState<RaceFormData>(EMPTY_FORM);

    const [abilityErrors, setAbilityErrors] = useState(0);

    const abilitiesValid = abilityErrors === 0;

    const handleSubmit = () => {
        if (!abilitiesValid) return;

        onCreateRace(formData, () => setFormData(EMPTY_FORM));
    };

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                title: t('create.title'),
                description: t('create.description'),
                size: 'lg',
            }}
            submit={{
                label: status?.isPending
                    ? tc('actions.creating')
                    : withAbilityErrors(t('create.submit'), abilityErrors, ta),
                canSubmit: abilitiesValid,
                pending: status?.isPending,
            }}
            cancel={{ label: tc('actions.cancel') }}
            form={{ id: 'create-race-form', className: 'space-y-4' }}
            slots={{
                footer: status?.error != null && (
                    <p role="alert" className="w-full text-sm text-destructive">
                        {errorMessage(status.error, t('create.error'))}
                    </p>
                ),
            }}
            onSubmit={handleSubmit}
        >
            <RaceFormFields
                campaignId={campaignId}
                form={{ data: formData, set: setFormData }}
                compact
                onAbilitiesValidityChange={(_, n) => setAbilityErrors(n)}
            />
        </FormDialog>
    );
}
