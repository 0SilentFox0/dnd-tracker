'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { FormDialog } from '@/components/common/dialogs/FormDialog';
import type { SystemConditionsDialogProps } from '@/components/systems/types';
import { CONDITION_LIMITS } from '@/lib/constants/battle';
import { WFRP_CONDITIONS } from '@/systems/wfrp/rules/conditions';
import {
    ConditionFields,
    ConditionPicker,
    CurrentConditions,
    MalignantToggle,
    MountSelect,
} from '@/systems/wfrp/ui/SystemConditionsParts';
import type { BattleParticipant } from '@/types/battle';

const toInt = (v: string): number | undefined => {
    const n = parseInt(v, 10);

    return Number.isNaN(n) ? undefined : n;
};

const inRange = (n: number | undefined, max: number) =>
    n !== undefined && n >= 1 && n <= max;

export function SystemConditionsDialog({
    participant,
    ...rest
}: SystemConditionsDialogProps) {
    if (!participant) return null;

    return (
        <DialogBody
            key={participant.basicInfo.id}
            participant={participant}
            {...rest}
        />
    );
}

function DialogBody({
    participant,
    onClose,
    onSubmit,
    isPending,
}: SystemConditionsDialogProps & { participant: BattleParticipant }) {
    const t = useTranslations('battleWfrp.ui.dialog');

    const tClose = useTranslations('battleDm.conditions');

    const [selected, setSelected] = useState(WFRP_CONDITIONS.catalog[0].key);

    const [levels, setLevels] = useState('1');

    const [rounds, setRounds] = useState('');

    const participantId = participant.basicInfo.id;

    const current = WFRP_CONDITIONS.list(participant);

    const info = WFRP_CONDITIONS.catalog.find((c) => c.key === selected);

    const maxLevel = info?.maxLevel ?? null;

    const timed = info?.timed ?? true;

    const levelsCount = toInt(levels);

    const roundsCount = timed ? toInt(rounds) : undefined;

    const valid =
        (!timed ||
            rounds === '' ||
            inRange(roundsCount, CONDITION_LIMITS.rounds)) &&
        (maxLevel === null || inRange(levelsCount, maxLevel));

    const apply = () => {
        if (!valid) return;

        onSubmit({
            action: 'apply',
            participantId,
            condition: selected,
            ...(maxLevel !== null && { levels: levelsCount }),
            ...(roundsCount !== undefined && { rounds: roundsCount }),
        });
    };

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
            cancel={{ label: tClose('close') }}
            form={{ noValidate: true, className: 'space-y-3 py-2' }}
            onSubmit={apply}
            slots={{
                beforeForm: (
                    <>
                        <CurrentConditions
                            current={current}
                            participantId={participantId}
                            isPending={isPending}
                            onSubmit={onSubmit}
                        />

                        <MalignantToggle participant={participant} />

                        <MountSelect participant={participant} />
                    </>
                ),
            }}
        >
            <ConditionPicker selected={selected} onSelect={setSelected} />

            <ConditionFields
                rounds={timed ? { value: rounds, set: setRounds } : null}
                levels={
                    maxLevel === null
                        ? null
                        : { value: levels, set: setLevels, max: maxLevel }
                }
            />
        </FormDialog>
    );
}
