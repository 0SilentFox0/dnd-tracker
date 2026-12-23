'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Minus, Plus } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { HudSegmented } from '@/components/hud/HudSegmented';

interface ModePickerProps<T extends string> {
    id: string;
    label: string;
    value: T;
    options: { value: T; label: string }[];
    onChange: (value: T) => void;
}

export function ModePicker<T extends string>({
    id,
    label,
    value,
    options,
    onChange,
}: ModePickerProps<T>) {
    return (
        <HudSegmented
            id={id}
            label={label}
            value={value}
            options={options}
            onValueChange={onChange}
            classNames={{ root: 'wfrp-modes', item: 'wfrp-mode' }}
        />
    );
}

interface PointStepperProps {
    value: number;
    min: number;
    max: number;
    label: string;
    onStep: (delta: number) => void;
    /** shows the value as an addition: "+2" */
    plus?: boolean;
}

export function PointStepper({
    value,
    min,
    max,
    label,
    onStep,
    plus,
}: PointStepperProps) {
    const t = useTranslations('wfrpCreation.canon');

    return (
        <span className="wfrp-step">
            <HudButton
                aria-label={`${t('dec')}: ${label}`}
                disabled={value <= min}
                onClick={() => onStep(-1)}
            >
                <Minus aria-hidden />
            </HudButton>
            <b>{plus ? `+${value}` : value}</b>
            <HudButton
                aria-label={`${t('inc')}: ${label}`}
                disabled={value >= max}
                onClick={() => onStep(1)}
            >
                <Plus aria-hidden />
            </HudButton>
        </span>
    );
}

export function PanelBlock({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <div>
            <p className="quiz-rows-title">{title}</p>
            <p>{children}</p>
        </div>
    );
}
