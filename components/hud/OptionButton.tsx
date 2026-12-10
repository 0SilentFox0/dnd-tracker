import type { ReactNode } from 'react';

import { DISABLED_CLASS } from '@/components/ui/disabled';
import { cn } from '@/lib/utils';

interface OptionButtonProps {
    role: 'radio' | 'checkbox';
    checked: boolean;
    disabled?: boolean;
    text: {
        title: ReactNode;
        meta?: ReactNode;
        note?: ReactNode;
        icon?: ReactNode;
    };
    onClick: () => void;
    variant?: 'battle' | 'form';
    className?: string;
}

const BATTLE =
    'ds-interactive border border-white/15 px-2 py-1.5 text-left text-sm text-[var(--ink)] hover:border-hud-accent focus-visible:border-hud-accent focus-visible:not-aria-checked:shadow-none focus-visible:outline-none aria-checked:bg-hud-panel-2 aria-checked:text-hud-ink aria-checked:shadow-[inset_0_-2px_0_var(--hud-accent)]';

const VARIANTS = {
    battle: BATTLE,
    form: 'ds-interactive w-full rounded-lg border border-hud-line p-2 text-left text-sm text-hud-muted hover:border-hud-muted hover:text-hud-ink aria-checked:bg-hud-panel-2 aria-checked:text-hud-ink aria-checked:shadow-[inset_0_-2px_0_var(--hud-accent)]',
} as const;

export function OptionButton({
    role,
    checked,
    disabled,
    text: { title, meta, note, icon },
    onClick,
    variant = 'battle',
    className,
}: OptionButtonProps) {
    return (
        <button
            type="button"
            role={role}
            aria-checked={checked}
            disabled={disabled}
            onClick={onClick}
            className={cn(VARIANTS[variant], DISABLED_CLASS, className)}
        >
            <span className="flex items-baseline justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5 font-medium">
                    {icon}
                    {title}
                </span>
                {meta !== undefined && (
                    <span className="text-xs text-[var(--hud-muted)]">
                        {meta}
                    </span>
                )}
            </span>
            {note && (
                <span className="block pt-0.5 text-xs text-[var(--hud-muted)]">
                    {note}
                </span>
            )}
        </button>
    );
}
