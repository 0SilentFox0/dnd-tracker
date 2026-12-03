'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

import type { WfrpDraftFormState } from './types';

import { ActionBar } from '@/components/ui/action-bar';
import { Button } from '@/components/ui/button';
import type { CharacterTypeValue } from '@/lib/constants/characters';
import { useTranslator } from '@/lib/i18n/use-translator';
import { errorMessage } from '@/lib/utils/common/error-message';

export function WizardActions({
    form,
    campaignId,
    characterId,
    dm,
}: {
    form: WfrpDraftFormState;
    campaignId: string;
    characterId?: string;
    dm?: { characterType: CharacterTypeValue };
}) {
    const t = useTranslations('wfrpCreation.wizard');

    const te = useTranslator('wfrpCreation');

    const tc = useTranslations('common');

    const { step, submit, reveal } = form;

    const rolling = reveal.rolling;

    const last = step.index === step.total - 1;

    const issueTexts = submit.issueCodes
        .filter((code) => te.has(`errors.${code}`))
        .map((code) => te(`errors.${code}`));

    return (
        <ActionBar
            error={
                submit.error
                    ? issueTexts.length
                        ? issueTexts.join(' · ')
                        : errorMessage(submit.error, t('failed'))
                    : null
            }
            className="mt-4 sm:sticky sm:bottom-0 sm:border-t sm:bg-background/[.97] sm:pt-3"
        >
            {characterId || step.index === 0 ? (
                <Button type="button" variant="outline" asChild>
                    <Link
                        href={
                            dm
                                ? `/campaigns/${campaignId}/dm/characters`
                                : `/campaigns/${campaignId}/character`
                        }
                    >
                        {tc('actions.cancel')}
                    </Link>
                </Button>
            ) : (
                <Button
                    type="button"
                    variant="outline"
                    onClick={step.back}
                    disabled={rolling}
                >
                    {t('back')}
                </Button>
            )}
            {last ? (
                <Button
                    type="button"
                    onClick={submit.run}
                    disabled={!submit.canRun || submit.isPending || rolling}
                >
                    {submit.isPending
                        ? t('submitting')
                        : characterId
                          ? t('submitEdit')
                          : t('submit')}
                </Button>
            ) : (
                !step.hideNext && (
                    <Button
                        type="button"
                        onClick={step.next}
                        disabled={!step.canNext || rolling}
                    >
                        {t('next')}
                    </Button>
                )
            )}
        </ActionBar>
    );
}
