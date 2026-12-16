import { cn } from '@/lib/utils';

export function UnreadDot({ className }: { className?: string }) {
    return (
        <span
            aria-hidden
            data-unread
            className={cn(
                'pointer-events-none absolute size-2.5 rounded-full bg-hud-accent shadow-[0_0_0_2px_var(--color-hud-page)]',
                className
            )}
        />
    );
}
