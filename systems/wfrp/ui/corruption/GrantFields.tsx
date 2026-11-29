'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SelectField } from '@/components/ui/select-field';
import { SwitchField } from '@/components/ui/switch-field';
import {
    EXPOSURE_DEGREES,
    EXPOSURE_SKILLS,
    type ExposureDegree,
    type ExposureSkill,
    GRANT_MAX as max,
    REASON_MAX as CORRUPTION_REASON_MAX,
} from '@/systems/wfrp/rules/corruption/constants';

export interface GrantForm {
    manual: boolean;
    setManual(v: boolean): void;
    degree: ExposureDegree;
    setDegree(v: ExposureDegree): void;
    skill: ExposureSkill;
    setSkill(v: ExposureSkill): void;
    points: string;
    setPoints(v: string): void;
    reason: string;
    setReason(v: string): void;
    attempted: boolean;
    pointsValid: boolean;
}

export function useGrantForm(canExposure: boolean) {
    const [manual, setManual] = useState(false);

    const [degree, setDegree] = useState<ExposureDegree>('minor');

    const [skill, setSkill] = useState<ExposureSkill>('endurance');

    const [points, setPoints] = useState('1');

    const [reason, setReason] = useState('');

    const [attempted, setAttempted] = useState(false);

    const exposureMode = canExposure && !manual;

    const n = Number(points);

    const pointsValid =
        points.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= max;

    const valid = (exposureMode || pointsValid) && reason.trim() !== '';

    const body = exposureMode
        ? { exposure: { degree, skill }, reason: reason.trim() }
        : { points: n, reason: reason.trim() };

    const resetFields = () => {
        setPoints('1');
        setDegree('minor');
        setSkill('endurance');
        setManual(false);
        setReason('');
        setAttempted(false);
    };

    return {
        form: {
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
        },
        exposureMode,
        valid,
        body,
        resetFields,
        markAttempted: () => setAttempted(true),
    };
}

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
                <label className="block text-sm">
                    {t('points')}
                    <Input
                        className="mt-1 min-h-11"
                        type="number"
                        min={1}
                        max={max}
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
                        {t('pointsHint', { max })}
                    </span>
                </label>
            )}
            <label className="block text-sm">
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
            </label>
        </>
    );
}
