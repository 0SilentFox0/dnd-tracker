import type { MouseEvent } from 'react';
import { Eye, EyeOff } from 'lucide-react';

import { HudIconButton } from '@/components/hud';

export const ROW_BUTTON =
    'ie-row-action shrink-0 text-hud-muted aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

/** The eye of a row; a reason why it cannot be closed stands in for its tooltip */
export function EyeToggle({
    shown,
    pressed = shown,
    label,
    reason,
    onClick,
}: {
    shown: boolean;
    pressed?: boolean;
    label: string;
    reason?: string | false;
    onClick(e: MouseEvent): void;
}) {
    const Icon = shown ? Eye : EyeOff;

    return (
        <HudIconButton
            aria-label={label}
            aria-pressed={pressed}
            aria-disabled={!!reason || undefined}
            title={reason || label}
            className={ROW_BUTTON}
            onClick={onClick}
        >
            <Icon className="size-5" aria-hidden />
        </HudIconButton>
    );
}
