'use client';

import { useEffect } from 'react';
import { useTranslations } from 'next-intl';

import { CareerStep } from './CareerStep';
import { IdentityStep } from './IdentityStep';
import { SpeciesStep } from './SpeciesStep';
import { StatsStep } from './StatsStep';
import { StoryStep } from './StoryStep';
import { TalentsStep } from './TalentsStep';
import { WizardActions } from './WizardActions';

import { StepIndicator } from '@/components/common/shell/StepIndicator';
import { HudButton } from '@/components/hud';
import { HudFormPage } from '@/components/hud/form';
import type { CharacterTypeValue } from '@/lib/constants/characters';
import type { WfrpDraftIdentityInput } from '@/systems/wfrp/api/types';
import { useWfrpDraftForm, type WfrpDraftStepId } from '@/systems/wfrp/hooks';

const STEP_ORDER: WfrpDraftStepId[] = [
    'species',
    'career',
    'stats',
    'talents',
    'story',
    'identity',
];

interface WfrpDraftFormProps {
    campaignId: string;
    characterId?: string;
    initialIdentity?: unknown;
    dm?: { characterType: CharacterTypeValue };
}

export function WfrpDraftForm({
    campaignId,
    characterId,
    initialIdentity,
    dm,
}: WfrpDraftFormProps) {
    const t = useTranslations('wfrpCreation.wizard');

    const te = useTranslations('wfrpCreation.errors');

    const form = useWfrpDraftForm({
        campaignId,
        characterId,
        initialIdentity: initialIdentity as WfrpDraftIdentityInput | undefined,
        dm,
    });

    const { step, reveal } = form;

    const rolling = reveal.rolling;

    const { skip } = reveal;

    useEffect(() => {
        if (!rolling) return;

        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && skip();

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [rolling, skip]);

    const ids = characterId ? (['identity'] as const) : STEP_ORDER;

    return (
        <HudFormPage
            header={{
                title: characterId ? t('titleEdit') : t('title'),
                aside: t('aside'),
            }}
        >
            <div className="flex flex-1 flex-col px-4 pt-4">
                <div className="relative flex-1 pb-2">
                    {!characterId && (
                        <StepIndicator
                            label={t('stepOf', {
                                current: step.index + 1,
                                total: step.total,
                            })}
                            steps={ids.map((id) => t(`steps.${id}`))}
                            current={step.index}
                        />
                    )}
                    {rolling && (
                        <HudButton
                            type="button"
                            aria-label={t('skipHint')}
                            className="absolute inset-0 z-20 cursor-pointer bg-transparent"
                            onClick={skip}
                        >
                            <span className="sr-only">{t('skipHint')}</span>
                        </HudButton>
                    )}
                    {step.id !== 'identity' &&
                        form.stepErrors(step.id).length > 0 && (
                            <ul
                                role="alert"
                                className="mt-4 list-disc pl-5 text-sm text-destructive"
                            >
                                {form.stepErrors(step.id).map((code) => (
                                    <li key={code}>{te(code as never)}</li>
                                ))}
                            </ul>
                        )}
                    <div className="mt-4">
                        {step.id === 'species' && <SpeciesStep form={form} />}
                        {step.id === 'career' && <CareerStep form={form} />}
                        {step.id === 'stats' && <StatsStep form={form} />}
                        {step.id === 'talents' && <TalentsStep form={form} />}
                        {step.id === 'story' && <StoryStep form={form} />}
                        {step.id === 'identity' && <IdentityStep form={form} />}
                    </div>
                </div>
                <WizardActions
                    form={form}
                    campaignId={campaignId}
                    characterId={characterId}
                    dm={dm}
                />
            </div>
        </HudFormPage>
    );
}
