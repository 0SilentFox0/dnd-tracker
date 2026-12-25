'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { BattleParticipant } from '@/types/battle';

interface ChangeHpDialogProps {
    participant: BattleParticipant | null;
    onClose: () => void;
    onConfirm: (participantId: string, newHp: number) => void;
    isPending?: boolean;
}

/** The parent closes it in the mutation onSuccess: until then "Saving…" shows and an error keeps the input. */
export function ChangeHpDialog({ participant, ...rest }: ChangeHpDialogProps) {
    if (!participant) return null;

    return (
        <ChangeHpDialogBody
            key={participant.basicInfo.id}
            participant={participant}
            {...rest}
        />
    );
}

function ChangeHpDialogBody({
    participant,
    onClose,
    onConfirm,
    isPending,
}: ChangeHpDialogProps & { participant: BattleParticipant }) {
    const t = useTranslations('battleDm.changeHp');

    const tActions = useTranslations('common.actions');

    const tf = useTranslations('common.form');

    const { currentHp, maxHp } = participant.combatStats;

    const [typed, setValue] = useState<string | null>(null);

    // an untouched field follows the battle: saving it must not undo a hit taken meanwhile
    const value = typed ?? String(currentHp);

    const num = parseInt(value, 10);

    const isValid = !Number.isNaN(num) && num >= 0;

    const submit = () => {
        if (isValid) onConfirm(participant.basicInfo.id, Math.min(num, maxHp));
    };

    return (
        <FormDialog
            dialog={{
                open: true,
                onOpenChange: (open) => !open && onClose(),
                title: t('title'),
                description: t('description', {
                    name: participant.basicInfo.name,
                    current: currentHp,
                    max: maxHp,
                }),
                size: 'md',
            }}
            submit={{
                label: isPending ? t('saving') : tActions('save'),
                canSubmit: isValid,
                hint: tf('hpInvalid'),
                pending: isPending,
            }}
            cancel={{ label: tActions('cancel') }}
            form={{
                id: 'change-hp-form',
                className: 'space-y-2 py-2',
                noValidate: true,
            }}
            onSubmit={submit}
        >
            <Label htmlFor="change-hp-value">
                {t('value', { max: maxHp })}
            </Label>
            <Input
                id="change-hp-value"
                type="number"
                min={0}
                max={maxHp}
                value={value}
                onChange={(e) => setValue(e.target.value)}
            />
        </FormDialog>
    );
}
