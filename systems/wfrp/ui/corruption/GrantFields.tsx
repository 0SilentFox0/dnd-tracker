'use client';

import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import type { GrantForm } from '@/systems/wfrp/hooks/corruption';
import {
    EXPOSURE_DEGREES,
    EXPOSURE_SKILLS,
    type ExposureDegree,
    type ExposureSkill,
    GRANT_MAX,
    REASON_MAX as CORRUPTION_REASON_MAX,
} from '@/systems/wfrp/rules/corruption/constants';

export function GrantFields({
    form,
    canExposure,
    exposureMode,
    rulesLoading,
}: {
    form: GrantForm;
    canExposure: boolean;
    exposureMode: boolean;
    rulesLoading: boolean;
}) {
    const t = useTranslations('wfrpCorruption.grant');

    const {
        manual,
        setManual,
        degree,
        setDegree,
        skill,
        setSkill,
        points,
        setPoints,
        reason,
        setReason,
        attempted,
        pointsValid,
    } = form;

    return (
        <>
            {canExposure && (
                <SwitchField
                    id="corruption-manual"
                    label={t('manual')}
                    checked={manual}
                    onCheckedChange={setManual}
                />
            )}
            {exposureMode && (
                <>
                    <div className="space-y-1 text-sm">
                        <Label htmlFor="corruption-degree">{t('degree')}</Label>
                        <SelectField
                            id="corruption-degree"
                            value={degree}
                            onValueChange={(v) =>
                                setDegree(v as ExposureDegree)
                            }
                            options={EXPOSURE_DEGREES.map((k) => ({
                                value: k,
                                label: t(`degrees.${k}`),
                            }))}
                            triggerClassName="w-full"
                        />
                    </div>
                    <div className="space-y-1 text-sm">
                        <Label htmlFor="corruption-skill">{t('skill')}</Label>
                        <SelectField
                            id="corruption-skill"
                            value={skill}
                            onValueChange={(v) => setSkill(v as ExposureSkill)}
                            options={EXPOSURE_SKILLS.map((k) => ({
                                value: k,
                                label: t(`skills.${k}`),
                            }))}
                            triggerClassName="w-full"
                        />
                    </div>
                </>
            )}
            {!exposureMode && !rulesLoading && (
                <Label variant="plain" className="block text-sm">
                    {t('points')}
                    <Input
                        className="mt-1 min-h-11"
                        type="number"
                        min={1}
                        max={GRANT_MAX}
                        inputMode="numeric"
                        aria-invalid={
                            (attempted || points.trim() !== '') && !pointsValid
                        }
                        value={points}
                        onChange={(e) => setPoints(e.target.value)}
                    />
                    <span
                        className={
                            attempted && !pointsValid
                                ? 'text-xs text-destructive'
                                : 'text-xs text-hud-muted'
                        }
                    >
                        {t('pointsHint', { max: GRANT_MAX })}
                    </span>
                </Label>
            )}
            <Label variant="plain" className="block text-sm">
                {t('reason')}
                <Input
                    className="mt-1 min-h-11"
                    maxLength={CORRUPTION_REASON_MAX}
                    aria-invalid={attempted && reason.trim() === ''}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                />
                {attempted && reason.trim() === '' && (
                    <span className="text-xs text-destructive">
                        {t('reasonRequired')}
                    </span>
                )}
            </Label>
        </>
    );
}
