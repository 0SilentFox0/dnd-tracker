'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Dices, Minus, Plus } from 'lucide-react';

import { HudButton } from '@/components/hud';
import { HudSegmented } from '@/components/hud/HudSegmented';

interface ModePickerProps<T extends string> {
    id: string;
    label: string;
    value: T;
    modes: readonly T[];
    nameOf: (mode: T) => string;
    /** experience a mode brings */
    xp?: Partial<Record<T, number>>;
    onChange: (value: T) => void;
}

export function ModePicker<T extends string>({
    id,
    label,
    value,
    modes,
    nameOf,
    xp,
    onChange,
}: ModePickerProps<T>) {
    const t = useTranslations('wfrpCreation.wizard');

    return (
        <HudSegmented
            id={id}
            label={label}
            value={value}
            options={modes.map((mode) => ({
                value: mode,
                label: xp?.[mode]
                    ? `${nameOf(mode)} (${t('modeBonus', { xp: xp[mode] })})`
                    : nameOf(mode),
            }))}
            onValueChange={onChange}
            classNames={{ root: 'wfrp-modes', item: 'wfrp-mode' }}
        />
    );
}

interface RollButtonProps {
    label: string;
    onRoll: () => void;
}

export function RollButton({ label, onRoll }: RollButtonProps) {
    return (
        <HudButton className="quiz-cta" onClick={onRoll}>
            <Dices aria-hidden />
            {label}
        </HudButton>
    );
}

/** A section that stays empty until the dice are thrown */
export function AskRoll({ text, ...button }: RollButtonProps & { text: string }) {
    return (
        <div className="wfrp-ask">
            <p>{text}</p>
            <RollButton {...button} />
        </div>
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
