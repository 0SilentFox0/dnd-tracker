'use client';

import { useTranslations } from 'next-intl';

import {
    ConditionPicker,
    CurrentConditions,
    DurationFields,
    SaveEndsFields,
} from './ConditionsDialogParts';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { AUTO_SOURCE, useConditionsForm } from '@/lib/hooks/battle';
import type { BattleConditionsBody } from '@/lib/hooks/battles';
import type { Ruleset } from '@/lib/utils/rules';
import type { RuleSystemConditionSet } from '@/lib/utils/rules/systems/types';
import type { BattleParticipant } from '@/types/battle';

interface ConditionsDialogProps {
    participant: BattleParticipant | null;
    onClose: () => void;
    onSubmit: (body: BattleConditionsBody) => void;
    isPending?: boolean;
    standard: Pick<RuleSystemConditionSet, 'keys' | 'labelKey' | 'form'>;
    custom?: Ruleset['conditions']['custom'];
    sources?: { id: string; name: string }[];
}

export function ConditionsDialog({
    participant,
    ...rest
}: ConditionsDialogProps) {
    if (!participant) return null;

    return (
        <ConditionsDialogBody
            key={participant.basicInfo.id}
            participant={participant}
            {...rest}
        />
    );
}

function ConditionsDialogBody({
    participant,
    onClose,
    onSubmit,
    isPending,
    standard,
    custom = [],
    sources = [],
}: ConditionsDialogProps & { participant: BattleParticipant }) {
    const t = useTranslations('battleDm.conditions');

    const { values, set, valid, levelsMax, showSource, apply, remove } =
        useConditionsForm({
            participant,
            firstKey: standard.keys[0] ?? '',
            hasSources: sources.length > 0,
            vocab: standard.form,
            onSubmit,
        });

    const sourceOptions = [
        { value: AUTO_SOURCE, label: t('sourceAll') },
        ...sources.map((s) => ({ value: s.id, label: s.name })),
    ];

    return (
        <FormDialog
            dialog={{
                open: true,
                onOpenChange: (open) => !open && onClose(),
                size: 'md',
                title: t('title'),
                description: participant.basicInfo.name,
            }}
            submit={{ label: t('apply'), canSubmit: valid, pending: isPending }}
            cancel={{ label: t('close') }}
            form={{ noValidate: true, className: 'space-y-3 py-2' }}
            onSubmit={apply}
            slots={{
                beforeForm: (
                    <CurrentConditions
                        participant={participant}
                        pending={isPending}
                        onRemove={remove}
                    />
                ),
            }}
        >
            <ConditionPicker
                standard={standard}
                custom={custom}
                selected={values.selected}
                onSelect={set.selected}
            />

            <DurationFields values={values} set={set} levelsMax={levelsMax} />

            {showSource && (
                <div className="space-y-1">
                    <Label>{t('source')}</Label>
                    <SelectField
                        aria-label={t('source')}
                        value={values.sourceId}
                        options={sourceOptions}
                        onValueChange={set.sourceId}
                    />
                </div>
            )}

            {standard.form?.saveAbility && (
                <SaveEndsFields values={values} set={set} />
            )}
        </FormDialog>
    );
}
