'use client';

import { useMemo } from 'react';
import { useTranslations } from 'next-intl';

import { BackgroundStep } from './BackgroundStep';
import { ChoicePicker } from './ChoicePicker';
import { issueFor, pickerBase, pickerContextFor } from './picker-context';
import { SubclassCard } from './SubclassCard';
import { WizardStepHead } from './WizardStepHead';

import { Button } from '@/components/ui/button';
import { type ChoiceRefsView, useChoiceWizard } from '@/systems/d20/hooks/hero';
import type { ChoiceHero } from '@/systems/d20/rules/choices/hero';
import {
    backgroundConflict,
    picksAtStep,
    withStepPicks,
    withStepSubclass,
} from '@/systems/d20/rules/choices/wizard';
import type { ChoicesState } from '@/systems/d20/types/choices';
import type { Character } from '@/types/characters';

interface ChoiceWizardProps {
    campaignId: string;
    characterId: string;
    initial: ChoicesState;
    hero: ChoiceHero;
    refs: ChoiceRefsView;
    options?: { startAt?: string; canCreateBackground?: boolean };
    actions: { onSaved?: (updated: Character) => void; onClose: () => void };
}

export function ChoiceWizard({
    campaignId,
    characterId,
    initial,
    hero,
    refs,
    options,
    actions,
}: ChoiceWizardProps) {
    const { startAt, canCreateBackground } = options ?? {};

    const { onSaved, onClose } = actions;

    const t = useTranslations('choices');

    const tc = useTranslations('common');

    const wizard = useChoiceWizard({
        campaignId,
        characterId,
        initial,
        hero,
        refs,
        startAt,
        onSaved,
        onFinish: onClose,
    });

    const { step, steps, index, state, isPending, error, issues } = wizard;

    const { level, scores, skills, classMode } = hero;

    const base = useMemo(
        () =>
            pickerBase(
                state.data,
                refs,
                { level, scores, skills, classMode },
                wizard.saved
            ),
        [state.data, refs, level, scores, skills, classMode, wizard.saved]
    );

    if (!step) {
        return (
            <div className="space-y-4">
                <p className="hud-sc text-lg">{t('wizard.allChosen')}</p>
                <p className="text-sm text-hud-muted">
                    {t('wizard.allChosenHint')}
                </p>
                <Button type="button" onClick={onClose}>
                    {t('wizard.close')}
                </Button>
            </div>
        );
    }

    const { data, set } = state;

    const last = index === steps.length - 1;

    const conflict =
        step.kind === 'background' ? backgroundConflict(data, refs) : null;

    const blocked =
        step.kind === 'background' && (!data.backgroundId || !!conflict);

    const cls = step.classId ? refs.classesById[step.classId] : undefined;

    return (
        <div className="space-y-4">
            <WizardStepHead step={step} index={index} total={steps.length} />
            {step.kind === 'background' ? (
                <BackgroundStep
                    state={state}
                    saved={wizard.saved}
                    refs={refs}
                    create={canCreateBackground ? { campaignId } : undefined}
                    conflict={conflict}
                />
            ) : step.kind === 'subclass' && cls ? (
                <SubclassCard
                    cls={cls}
                    value={
                        data.classes.find((e) => e.classId === step.classId)
                            ?.subclassId ?? undefined
                    }
                    locked={
                        !!wizard.saved.classes.find(
                            (e) => e.classId === step.classId
                        )?.subclassId
                    }
                    onChange={(id) => set(withStepSubclass(data, step, id))}
                />
            ) : (
                step.choice && (
                    <ChoicePicker
                        key={step.key}
                        choice={step.choice}
                        value={picksAtStep(data, step)}
                        onChange={(list) =>
                            set(withStepPicks(data, step, list))
                        }
                        ctx={pickerContextFor(
                            base,
                            step,
                            data,
                            refs,
                            hero.level
                        )}
                        error={issueFor(
                            issues,
                            `${step.path}.${step.choice.id}`
                        )}
                    />
                )
            )}
            {error && (
                <p role="alert" className="text-sm text-hud-danger">
                    {error}
                </p>
            )}
            <div className="flex flex-wrap gap-2">
                <Button
                    type="button"
                    variant="outline"
                    onClick={wizard.back}
                    disabled={index === 0 || isPending}
                >
                    {t('wizard.back')}
                </Button>
                <Button
                    type="button"
                    onClick={() => void wizard.next()}
                    disabled={isPending || blocked}
                >
                    {isPending
                        ? tc('actions.saving')
                        : last
                          ? t('wizard.finish')
                          : t('wizard.next')}
                </Button>
                <Button type="button" variant="ghost" onClick={onClose}>
                    {t('wizard.close')}
                </Button>
            </div>
        </div>
    );
}
