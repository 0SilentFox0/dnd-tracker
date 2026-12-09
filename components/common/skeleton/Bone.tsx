import { cn } from '@/lib/utils';

export function Bone({ className, slot }: { className?: string; slot?: string }) {
    return <div aria-hidden data-slot={slot} className={cn('ds-skeleton rounded-lg', className)} />;
}
