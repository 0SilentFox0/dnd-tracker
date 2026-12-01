'use client';

import type { ReactNode } from 'react';

import { PanelButton } from './PanelButton';

interface Props {
    label: string;
    open: boolean;
    disabled: boolean;
    onToggle(): void;
    choices?: { key: string; label: string; onPick(): void }[];
    children?: ReactNode;
}

export function ChoiceSection({
    label,
    open,
    disabled,
    onToggle,
    choices = [],
    children,
}: Props) {
    return (
        <>
            <PanelButton
                disabled={disabled}
                aria-expanded={open}
                onClick={onToggle}
            >
                {label}
            </PanelButton>
            {open &&
                choices.map((c) => (
                    <PanelButton
                        key={c.key}
                        disabled={disabled}
                        onClick={c.onPick}
                    >
                        {c.label}
                    </PanelButton>
                ))}
            {open && children}
        </>
    );
}
