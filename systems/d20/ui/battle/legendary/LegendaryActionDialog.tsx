'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { TargetRadioList } from '@/components/battle/hud/TargetRadioList';
import { SpellBook } from '@/components/battle/wizards/SpellBook';
import { OptionButton } from '@/components/hud/OptionButton';
import { Button } from '@/components/ui/button';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import { useSpellBook } from '@/lib/hooks/battle';
import { useText } from '@/lib/i18n/use-text';
import { toggleAbilityTarget } from '@/lib/utils/battle/validation/ability-targets';
import { useLegendaryAction } from '@/systems/d20/hooks/battle/useLegendaryAction';
import type { BattleParticipant, LegendaryOption } from '@/types/battle';

interface LegendaryActionDialogProps {
    participant: BattleParticipant | null;
    onClose: () => void;
}

export function LegendaryActionDialog({
    participant,
    onClose,
}: LegendaryActionDialogProps) {
    return participant ? (
        <LegendaryActionBody
            key={participant.basicInfo.id}
            participant={participant}
            onClose={onClose}
        />
    ) : null;
}

function LegendaryActionBody({
    participant,
    onClose,
}: {
    participant: BattleParticipant;
    onClose: () => void;
}) {
    const t = useTranslations('battleD20.legendary');

    const tUi = useTranslations('common.ui');

    const text = useText();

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

    const optionOf = (c: NonNullable<typeof choice>): LegendaryOption =>
        c.kind === 'attack'
            ? {
                  kind: 'attack',
                  attackIndex: c.attackIndex ?? 0,
                  targetId: targets[0] ?? '',
              }
            : {
                  kind: c.kind,
                  abilityKey: c.abilityKey ?? '',
                  ...(targets.length > 0 && { targetIds: targets }),
              };

    const submit = async () => {
        if (choice?.spellId) book.actions.open();
        else if (choice && (await run(optionOf(choice)))) onClose();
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
                    <div
                        className="grid gap-1"
                        role="radiogroup"
                        aria-label={t('action')}
                    >
                        {choices.map((c) => (
                            <OptionButton
                                key={c.id}
                                role="radio"
                                checked={choiceId === c.id}
                                disabled={!!c.blocked}
                                onClick={() => {
                                    setChoiceId(c.id);
                                    setTargets([]);
                                }}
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
