'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { TargetRadioList } from '@/components/battle/hud/TargetRadioList';
import { SpellBook } from '@/components/battle/wizards/SpellBook';
import { OptionButton } from '@/components/hud/OptionButton';
import type { ParticipantToolDialogProps } from '@/components/systems/types';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useSpellBook } from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/use-text';
import { toggleAbilityTarget } from '@/lib/utils/battle/validation/ability-targets';
import { useLegendaryAction } from '@/systems/d20/hooks/battle/useLegendaryAction';
import {
    type LegendaryChoice,
    legendaryOptionOf,
} from '@/systems/d20/rules/legendary/choices';

function ChoiceList({
    choices,
    value,
    onPick,
}: {
    choices: LegendaryChoice[];
    value: string | null;
    onPick: (id: string) => void;
}) {
    const t = useTranslations('battleD20.legendary');

    const text = useText();

    return (
        <div
            className="grid gap-1"
            role="radiogroup"
            aria-label={t('action')}
        >
            {choices.map((c) => (
                <OptionButton
                    key={c.id}
                    role="radio"
                    checked={value === c.id}
                    disabled={!!c.blocked}
                    onClick={() => onPick(c.id)}
                    text={{
                        title: c.label,
                        meta: c.cost,
                        note: c.blocked && (
                            <span className="text-hud-danger">
                                {text(c.blocked)}
                            </span>
                        ),
                    }}
                />
            ))}
        </div>
    );
}

export function LegendaryActionDialog({
    participant,
    onClose,
}: ParticipantToolDialogProps) {
    const t = useTranslations('battleD20.legendary');

    const tUi = useTranslations('common.ui');

    const { legendary, choices, run, isPending } =
        useLegendaryAction(participant);

    const [choiceId, setChoiceId] = useState<string | null>(null);

    const [targets, setTargets] = useState<string[]>([]);

    const choice = choices.find((c) => c.id === choiceId) ?? null;

    const book = useSpellBook(participant, {
        ...(choice?.spellId &&
            choice.abilityKey && {
                legendary: {
                    abilityKey: choice.abilityKey,
                    spellId: choice.spellId,
                },
            }),
        onDone: onClose,
    });

    const ready =
        !!choice &&
        !choice.blocked &&
        !isPending &&
        (!choice.needsTarget || targets.length > 0);

    const submit = async () => {
        if (choice?.spellId) book.actions.open();
        else if (choice && (await run(legendaryOptionOf(choice, targets))))
            onClose();
    };

    const pick = (id: string) => {
        setChoiceId(id);
        setTargets([]);
    };

    const pickTarget = (id: string) =>
        setTargets(
            choice && choice.maxTargets > 1
                ? toggleAbilityTarget(targets, id, choice.maxTargets)
                : [id]
        );

    return (
        <>
            <SpellBook book={book} />
            <ResponsiveDialog
                open={
                    book.state.step === 'closed' || book.state.step === 'result'
                }
                onOpenChange={(open) => !open && onClose()}
                size="md"
                hud
                title={t('title', { name: participant.basicInfo.name })}
                description={
                    legendary
                        ? t('left', {
                              left: legendary.actionsLeft,
                              max: legendary.actions,
                          })
                        : ''
                }
                footer={
                    <>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={onClose}
                        >
                            {tUi('close')}
                        </Button>
                        <Button
                            type="button"
                            disabled={!ready}
                            onClick={() => void submit()}
                        >
                            {t('run')}
                        </Button>
                    </>
                }
            >
                <div className="space-y-3">
                    <ChoiceList
                        choices={choices}
                        value={choiceId}
                        onPick={pick}
                    />
                    {choice?.needsTarget && (
                        <TargetRadioList
                            targets={choice.candidates}
                            value={targets}
                            onChange={pickTarget}
                        />
                    )}
                </div>
            </ResponsiveDialog>
        </>
    );
}
