'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { GrantFields } from './GrantFields';
import { GrantSummaryView } from './GrantSummaryView';

import { UndoableResultDialog } from '@/components/common/dialogs/UndoableResultDialog';
import { useCampaignRules } from '@/lib/hooks/systems-kit';
import { editionOf } from '@/systems/wfrp/rules/public';
import {
    useGrantCorruption,
    useGrantForm,
    useUndoCorruption,
} from '@/systems/wfrpcorruption/hooks';

export function GrantCorruptionDialog({
    campaignId,
    characterId,
    name,
}: {
    campaignId: string;
    characterId: string;
    name?: string;
}) {
    const t = useTranslations('wfrpCorruption.grant');

    const grant = useGrantCorruption(campaignId, characterId);

    const undo = useUndoCorruption(campaignId, characterId);

    const rules = useCampaignRules(campaignId);

    const rulesLoading = rules.isPending;

    const canExposure = editionOf(rules.data).magicModel === 'canon5e';

    const { form, exposureMode, valid, body, resetFields, markAttempted } =
        useGrantForm(canExposure);

    const [granted, setGranted] = useState(false);

    const result = granted ? (grant.data ?? null) : null;

    const [undone, setUndone] = useState(false);

    const reset = () => {
        setGranted(false);
        setUndone(false);
        resetFields();
    };

    const submit = () => {
        if (!valid) {
            markAttempted();

            return;
        }

        void grant.mutateOk(body).then((ok) => {
            if (ok) {
                setGranted(true);
                setUndone(false);
            }
        });
    };

    return (
        <UndoableResultDialog
            labels={{
                button: t('button'),
                title: t('title'),
                submit: t('submit'),
                result: t('result'),
                undo: t('undo'),
                undone: t('undone'),
                undoConfirm: t('undoConfirm'),
            }}
            result={
                result && (
                    <GrantSummaryView summary={result.summary} name={name} />
                )
            }
            submit={{
                onClick: submit,
                disabled: grant.isPending || rulesLoading,
            }}
            undo={{
                pending: undo.isPending,
                hidden: !!result && !result.grantId,
                done: undone,
                onConfirm: async () => {
                    if (
                        result?.grantId &&
                        (await undo.mutateOk({ grantId: result.grantId }))
                    )
                        setUndone(true);
                },
            }}
            onClosed={reset}
        >
            <GrantFields
                form={form}
                canExposure={canExposure}
                exposureMode={exposureMode}
                rulesLoading={rulesLoading}
            />
        </UndoableResultDialog>
    );
}
