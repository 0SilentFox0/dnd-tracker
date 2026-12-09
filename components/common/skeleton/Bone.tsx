import { cn } from '@/lib/utils';

export function Bone({ className }: { className?: string }) {
    return <div aria-hidden className={cn('ds-skeleton rounded-lg', className)} />;
}
