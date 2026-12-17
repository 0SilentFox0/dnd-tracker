import Image from 'next/image';

import { cn } from '@/lib/utils';

export function BrandMark({ className }: { className?: string }) {
    return (
        <Image
            src="/brand/email-logo.png"
            alt=""
            width={32}
            height={32}
            className={cn('size-8 rounded-lg', className)}
        />
    );
}
