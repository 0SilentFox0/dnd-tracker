'use client';

import { useTranslations } from 'next-intl';

import { AddHeroField } from './AddHeroField';
import { AddUnitFields } from './AddUnitFields';
import { LabeledField as Field } from './LabeledField';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import {
    ParticipantSide,
    ParticipantSourceType,
    type ParticipantSourceTypeValue,
} from '@/lib/constants/battle';
import { useAddParticipantForm } from '@/lib/hooks/battle';
import type { BattleParticipant } from '@/types/battle';
import type { AddParticipantData } from '@/types/battle-actions';

const FORM_ID = 'add-participant-form';

interface AddParticipantDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    campaignId: string;
    onAdd: (data: AddParticipantData) => void;
    status?: { isPending?: boolean; isError?: boolean };
    /** map mode: the unit is not added right away but waits for a cell click */
    onPlace?: (data: AddParticipantData) => void;
    /** what the battle already holds, and whether the newcomer starts in its reserve */
    battle?: { defaultReserved?: boolean; inBattle?: BattleParticipant[] };
}

export function AddParticipantDialog({
    open,
    onOpenChange,
    campaignId,
    onAdd,
    status,
    onPlace,
    battle,
}: AddParticipantDialogProps) {
    const t = useTranslations('battleDm.addParticipant');

    const tActions = useTranslations('common.actions');

    const {
        form: { type, side, characterId, quantity, reserved },
        set,
        characters,
        picker,
        submit: { placing, canSubmit, handleSubmit },
    } = useAddParticipantForm({
        campaignId,
        open,
        onOpenChange,
        onAdd,
        onPlace,
        isError: status?.isError,
        ...battle,
    });

    return (
        <FormDialog
            dialog={{
                open,
                onOpenChange,
                size: 'md',
                title: t('title'),
                description: t('description'),
            }}
            submit={{
                label: status?.isPending
                    ? t('adding')
                    : placing
                      ? t('pickCell')
                      : tActions('add'),
                canSubmit,
                pending: status?.isPending,
            }}
            cancel={{ label: tActions('cancel') }}
            form={{ id: FORM_ID, className: 'space-y-4 py-2' }}
            onSubmit={handleSubmit}
        >
            <Field label={t('side')}>
                {(label) => (
                    <SelectField
                        aria-label={label}
                        triggerClassName="w-full"
                        value={side}
                        onValueChange={(v) => set.side(v as ParticipantSide)}
                        options={[
                            { value: ParticipantSide.ALLY, label: t('ally') },
                            { value: ParticipantSide.ENEMY, label: t('enemy') },
                        ]}
                    />
                )}
            </Field>
            <Field label={t('type')}>
                {(label) => (
                    <SelectField
                        aria-label={label}
                        triggerClassName="w-full"
                        value={type}
                        onValueChange={(v) =>
                            set.type(v as ParticipantSourceTypeValue)
                        }
                        options={[
                            {
                                value: ParticipantSourceType.CHARACTER,
                                label: t('hero'),
                            },
                            {
                                value: ParticipantSourceType.UNIT,
                                label: t('unit'),
                            },
                        ]}
                    />
                )}
            </Field>
            {type === ParticipantSourceType.CHARACTER && (
                <AddHeroField
                    characters={characters}
                    value={characterId}
                    onChange={set.characterId}
                />
            )}
            {type === ParticipantSourceType.UNIT && (
                <AddUnitFields
                    picker={picker}
                    quantity={{ value: quantity, set: set.quantity }}
                />
            )}
            <Label variant="plain" className="flex items-center gap-2 text-sm">
                <Checkbox
                    checked={reserved}
                    onCheckedChange={(v) => set.reserved(v === true)}
                />
                {t('reserve')}
            </Label>
        </FormDialog>
    );
}
