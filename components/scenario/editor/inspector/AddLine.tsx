'use client';

import type { LucideIcon } from 'lucide-react';

import { HudButton } from '@/components/hud';

export function AddLine({
    icon: Icon,
    label,
    onClick,
}: {
    icon: LucideIcon;
    label: string;
    onClick: () => void;
}) {
    return (
        <HudButton
            type="button"
            className="sd-addline sd-field-add"
            onClick={onClick}
        >
            <Icon className="size-4" aria-hidden />
            {label}
        </HudButton>
    );
}
