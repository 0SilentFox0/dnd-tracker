'use client';

import { useTranslations } from 'next-intl';

import { CritChoiceFooter } from './CritChoiceFooter';
import { CritOptionText } from './CritOptionText';

import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Radio } from '@/components/ui/radio';
import { ResponsiveDialog } from '@/components/ui/responsive-dialog';
import type { CritTrigger } from '@/lib/utils/battle/crit-choice/types';
import { useCritChoiceDialog } from '@/systems/d20/hooks/battle/useCritChoiceDialog';
import { useCritChoiceState } from '@/systems/d20/hooks/battle/useCritChoiceState';
import { RiderRows } from '@/systems/d20/ui/battle/rider-choice/RiderRows';

type Dialog = ReturnType<typeof useCritChoiceDialog>;

export function CritChoiceDialog() {
    const dialog = useCritChoiceDialog();

    return dialog.open ? <CritChoiceForm dialog={dialog} /> : null;
}

// separate so the choice resets when the dialog closes
function CritChoiceForm({
    dialog: { rows, riderRows, submit, cancel, isSubmitting },
}: {
    dialog: Dialog;
}) {
    const t = useTranslations('battle.critChoice');

    const rowTitle = (trigger: CritTrigger, actor: string, target: string) =>
        trigger.source === 'save'
            ? t('saveRow', { target })
            : t('attackRow', {
                  actor,
                  target,
                  kind: t(`kinds.${trigger.kind}`),
              });

    const tRider = useTranslations('battleD20.riderChoice');

    const { choices, setChoices, spend, setSpend, complete, randomAll } =
        useCritChoiceState({ rows, submit });

    return (
        <ResponsiveDialog
            open
            onOpenChange={() => undefined}
            dismissible={false}
            hud
            title={t('title')}
            description={t('description')}
            footer={
                <CritChoiceFooter
                    isSubmitting={isSubmitting}
                    complete={complete}
                    onCancel={cancel}
                    onRandomAll={randomAll}
                />
            }
        >
            <form
                id="crit-choice-form"
                className="space-y-5 py-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    submit(choices, spend);
                }}
            >
                {rows.map(({ trigger, actorName, targetName, options }) => (
                    <fieldset key={trigger.key} className="space-y-1">
                        <legend className="mb-1 flex w-full items-center justify-between gap-2">
                            <span className="font-semibold">
                                {rowTitle(trigger, actorName, targetName)}
                            </span>
                            <Button
                                type="button"
                                size="sm"
                                variant={
                                    choices[trigger.key] === 'random'
                                        ? 'default'
                                        : 'outline'
                                }
                                onClick={() =>
                                    setChoices({
                                        ...choices,
                                        [trigger.key]: 'random',
                                    })
                                }
                            >
                                {t('random')}
                            </Button>
                        </legend>
                        {options.map((o) => (
                            <Label
                                variant="plain"
                                key={o.id}
                                className="flex cursor-pointer items-start gap-2 rounded-sm px-2 py-1 text-sm hover:bg-white/5"
                            >
                                <Radio
                                    name={trigger.key}
                                    className="mt-0.5"
                                    checked={choices[trigger.key] === o.id}
                                    onChange={() =>
                                        setChoices({
                                            ...choices,
                                            [trigger.key]: o.id,
                                        })
                                    }
                                />
                                <CritOptionText
                                    trigger={trigger}
                                    optionId={o.id}
                                />
                            </Label>
                        ))}
                    </fieldset>
                ))}
                {riderRows.length > 0 && (
                    <fieldset className="space-y-1">
                        <legend className="font-semibold">
                            {tRider('title')}
                        </legend>
                        <RiderRows
                            rows={riderRows}
                            spend={spend}
                            onChange={setSpend}
                        />
                    </fieldset>
                )}
            </form>
        </ResponsiveDialog>
    );
}
