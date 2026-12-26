'use client';

import { useTranslations } from 'next-intl';
import { Trash2 } from 'lucide-react';

import { ScaleRecoveryFields } from './ScaleRecoveryFields';
import { ThresholdEditor } from './ThresholdEditor';

import { HudSegmented } from '@/components/hud';
import { useIssueText } from '@/components/rules/mechanics/use-issue-text';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NumberInput } from '@/components/ui/number-input';
import { SwitchField } from '@/components/ui/switch-field';
import { Textarea } from '@/components/ui/textarea';
import { useConfirm } from '@/lib/hooks/common';
import type { ScaleSectionState } from '@/lib/hooks/mechanics';
import { useText } from '@/lib/i18n/react/use-text';
import {
    type Scale,
    SCALE_APPLIES_TO,
    SCALE_COLORS,
    SCALE_KEEP,
    SCALE_LIMIT,
    SCALE_VISIBILITY,
    scaleLabel,
} from '@/lib/utils/rules/scales/schema';

const BOUNDS = ['min', 'max', 'start'] as const;

export function ScaleEditor({
    campaignId,
    scale,
    restsOff,
    scales,
}: {
    campaignId: string;
    scale: Scale;
    restsOff: boolean;
    scales: ScaleSectionState;
}) {
    const t = useTranslations('rulesBuilder.scales.editor');

    const ts = useTranslations('rulesBuilder.scales');

    const text = useText();

    const confirm = useConfirm();

    const issueText = useIssueText();

    const { actions } = scales;

    const id = `scale-${scale.id}`;

    const issues = scales.issuesOf(scale);

    const shown = text(scaleLabel(scale));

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
            <div className="space-y-1">
                <Label htmlFor={`${id}-name`}>{t('name')}</Label>
                <Input
                    id={`${id}-name`}
                    maxLength={40}
                    value={scale.name}
                    placeholder={scale.ready ? shown : t('namePlaceholder')}
                    aria-invalid={
                        (!scale.ready && !scale.name.trim()) || undefined
                    }
                    onChange={(e) => patch({ name: e.target.value })}
                />
            </div>
            <div className="space-y-1">
                <Label htmlFor={`${id}-description`}>{t('description')}</Label>
                <Textarea
                    id={`${id}-description`}
                    maxLength={500}
                    value={scale.description ?? ''}
                    placeholder={t('descriptionPlaceholder')}
                    onChange={(e) =>
                        patch({ description: e.target.value || undefined })
                    }
                />
            </div>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('color')}</p>
                <HudSegmented
                    id={`${id}-color`}
                    label={t('color')}
                    value={scale.color}
                    options={SCALE_COLORS.map((color, i) => ({
                        value: color,
                        label: t('colorOption', { n: i + 1 }),
                        icon: (
                            <span
                                className="block size-4 rounded-full"
                                style={{ backgroundColor: color }}
                            />
                        ),
                    }))}
                    onValueChange={(color) => patch({ color })}
                />
            </div>
            <div className="space-y-1">
                <p className="text-sm text-hud-muted">{t('appliesTo')}</p>
                {choice('appliesTo', SCALE_APPLIES_TO, (v) =>
                    t(`appliesToOptions.${v}`)
                )}
            </div>
            <div className="grid grid-cols-3 gap-2">
                {BOUNDS.map((bound) => (
                    <div key={bound} className="min-w-0 space-y-1">
                        <Label htmlFor={`${id}-${bound}`}>{t(bound)}</Label>
                        <NumberInput
                            id={`${id}-${bound}`}
                            min={-SCALE_LIMIT}
                            max={SCALE_LIMIT}
                            emptyValue={0}
                            value={scale[bound]}
                            onChange={(value) => patch({ [bound]: value })}
                        />
                    </div>
                ))}
            </div>
            <p className="text-xs text-hud-muted">{t('startHint')}</p>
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
