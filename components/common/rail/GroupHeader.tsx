import type { HTMLAttributes, ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

import { HudButton } from '@/components/hud/HudButton';
import { cn } from '@/lib/utils';

interface GroupHeaderProps {
    icon: ReactNode;
    title: string;
    subtitle: string;
    open: boolean;
    onToggle?: () => void;
    trailing?: ReactNode;
    surface?: HTMLAttributes<HTMLDivElement>;
}

export function GroupHeader({
    icon,
    title,
    subtitle,
    open,
    onToggle,
    trailing,
    surface,
}: GroupHeaderProps) {
    const { className, ...rest } = surface ?? {};

    const heading = (
        <>
            {icon}
            <span className="min-w-0 flex-1">
                <span className="hud-sc block truncate text-lg text-hud-ink">
                    {title}
                </span>
                <span className="text-sm text-hud-muted">{subtitle}</span>
            </span>
        </>
    );

    return (
        <div
            {...rest}
            className={cn(
                'ds-panel flex items-center gap-2 rounded-xl px-3 py-2',
                className
            )}
        >
            {onToggle ? (
                <HudButton
                    aria-expanded={open}
                    onClick={onToggle}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                    {heading}
                    <ChevronDown
                        aria-hidden
                        className={cn(
                            'size-4 text-hud-muted transition-transform',
                            open && 'rotate-180'
                        )}
                    />
                </HudButton>
            ) : (
                <div className="flex min-w-0 flex-1 items-center gap-3">
                    {heading}
                </div>
            )}
            {trailing}
        </div>
    );
}
