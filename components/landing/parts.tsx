import Image from 'next/image';
import Link from 'next/link';

import { BRAND, LANDING_PATH } from '@/lib/constants/site';
import type { Locale } from '@/lib/i18n/config';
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

export function Brand({ locale }: { locale: Locale }) {
    return (
        <Link
            prefetch={false}
            href={LANDING_PATH[locale]}
            className="hud-sc flex items-center gap-2 text-lg text-hud-ink"
        >
            <BrandMark />
            {BRAND.name}
        </Link>
    );
}
