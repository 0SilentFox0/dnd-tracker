'use client';

import { type FormEvent, useState } from 'react';
import { useTranslations } from 'next-intl';

import type { SystemConditionsDialogProps } from '@/components/systems/types';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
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

const FORM_ID = 'system-conditions-form';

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

    const apply = (e: FormEvent) => {
        e.preventDefault();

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
        <ResponsiveDialog
            open
            onOpenChange={(open) => !open && onClose()}
            size="md"
            hud
            title={t('title')}
            description={participant.basicInfo.name}
            footer={
                <>
                    <Button type="button" variant="outline" onClick={onClose}>
                        {tClose('close')}
                    </Button>
                    <Button
                        type="submit"
                        form={FORM_ID}
                        disabled={!valid || isPending}
                    >
                        {t('apply')}
                    </Button>
                </>
            }
        >
            <CurrentConditions
                current={current}
                participantId={participantId}
                isPending={isPending}
                onSubmit={onSubmit}
            />

            <MalignantToggle participant={participant} />

            <MountSelect participant={participant} />

            <form
                id={FORM_ID}
                noValidate
                onSubmit={apply}
                className="space-y-3 py-2"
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
            </form>
        </ResponsiveDialog>
    );
}
