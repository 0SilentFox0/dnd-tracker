'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { ScaleBoundFields } from './ScaleBoundFields';
import { ScaleIdentityFields } from './ScaleIdentityFields';
import { ScaleRecoveryFields } from './ScaleRecoveryFields';
import { ThresholdEditor } from './ThresholdEditor';

import { HudSegmented } from '@/components/hud';
import { useIssueText } from '@/components/rules/mechanics/use-issue-text';
import { Button } from '@/components/ui/button';
import { SwitchField } from '@/components/ui/switch-field';
import { useConfirm } from '@/lib/hooks/common';
import type { ScaleSectionState } from '@/lib/hooks/mechanics';
import {
    SCALE_APPLIES_TO,
    SCALE_KEEP,
    SCALE_VISIBILITY,
} from '@/lib/utils/rules/scales/constants';
import type { RecoveryEvent, Scale } from '@/lib/utils/rules/scales/schema';

export function ScaleEditor({
    campaignId,
    scale,
    restsOff,
    missingRests,
    scales,
}: {
    campaignId: string;
    scale: Scale;
    restsOff: boolean;
    missingRests: readonly RecoveryEvent[];
    scales: ScaleSectionState;
}) {
    const t = useTranslations('rulesBuilder.scales.editor');

    const ts = useTranslations('rulesBuilder.scales');

    const confirm = useConfirm();

    const issueText = useIssueText();

    const { actions } = scales;

    const id = `scale-${scale.id}`;

    const issues = scales.issuesOf(scale);

    const patch = (next: Partial<Scale>) =>
        actions.update({ ...scale, ...next });

    const remove = async () => {
        const ok = await confirm({
            title: ts('deleteTitle', { name: scales.nameOf(scale) }),
            description: ts('deleteHint'),
            destructive: true,
        });

        if (ok) actions.remove(scale.id);
    };

    const choice = <T extends string>(
        field: 'appliesTo' | 'visibleTo' | 'keep',
        values: readonly T[],
        labelOf: (value: T) => string
    ) => (
        <HudSegmented
            id={`${id}-${field}`}
            label={t(field)}
            value={scale[field] as T}
            options={values.map((value) => ({ value, label: labelOf(value) }))}
            onValueChange={(value) => patch({ [field]: value })}
        />
    );

    return (
        <div className="space-y-4">
            {issues.length > 0 && (
                <p role="alert" className="text-sm text-hud-danger">
                    {issueText(issues)}
                </p>
            )}
            <ScaleIdentityFields id={id} scale={scale} onChange={patch} />
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('appliesTo')}</p>
                {choice('appliesTo', SCALE_APPLIES_TO, (v) =>
                    t(`appliesToOptions.${v}`)
                )}
            </div>
            <ScaleBoundFields id={id} scale={scale} onChange={patch} />
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('visibleTo')}</p>
                {choice('visibleTo', SCALE_VISIBILITY, (v) =>
                    t(`visibilityOptions.${v}`)
                )}
                <p className="text-xs text-hud-muted">
                    {t(`visibilityHints.${scale.visibleTo}`)}
                </p>
            </div>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('keep')}</p>
                {choice('keep', SCALE_KEEP, (v) => t(`keepOptions.${v}`))}
                <p className="text-xs text-hud-muted">
                    {t(`keepHints.${scale.keep}`)}
                </p>
            </div>
            <SwitchField
                id={`${id}-fear`}
                label={t('fear')}
                description={t('fearHint')}
                checked={scale.fear}
                onCheckedChange={(fear) => patch({ fear })}
            />
            <ScaleRecoveryFields
                scale={scale}
                restsOff={restsOff}
                missing={missingRests}
                onChange={(recovery) => patch({ recovery })}
            />
            <ThresholdEditor
                campaignId={campaignId}
                scale={scale}
                onChange={(thresholds) => patch({ thresholds })}
            />
            {!scale.ready && (
                <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-hud-danger"
                    onClick={() => void remove()}
                >
                    <Trash2 aria-hidden />
                    {ts('delete')}
                </Button>
            )}
        </div>
    );
}
