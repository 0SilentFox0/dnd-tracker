import { useState } from 'react';

import {
    type ExposureDegree,
    type ExposureSkill,
    GRANT_MAX,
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
        points.trim() !== '' && Number.isInteger(n) && n >= 1 && n <= GRANT_MAX;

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
