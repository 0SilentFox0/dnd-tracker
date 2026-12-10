import type { CSSProperties, ReactNode } from 'react';
import Image from 'next/image';

import { cn } from '@/lib/utils';
import { RULE_GROUPS, type RulesGroup } from '@/lib/utils/rules/groups';

export function RuleGroupArt({
    group,
    variant,
    className,
    children,
}: {
    group: RulesGroup;
    variant: 'card' | 'banner';
    className?: string;
    children?: ReactNode;
}) {
    const accent = RULE_GROUPS.find((meta) => meta.id === group)?.accent;

    const banner = variant === 'banner';

    return (
        <div
            data-slot="rule-group-art"
            data-group={group}
            style={{ '--group-accent': accent } as CSSProperties}
            className={cn(
                'relative isolate overflow-hidden bg-[radial-gradient(120%_120%_at_85%_0%,color-mix(in_srgb,var(--group-accent)_45%,transparent),transparent_65%)]',
                banner ? 'min-h-28 sm:min-h-36' : 'aspect-[4/3]',
                className
            )}
        >
            <Image
                src={`/rules/groups/${group}${banner ? '-banner' : ''}.webp`}
                alt=""
                fill
                sizes={
                    banner
                        ? '(min-width: 1200px) 1200px, 100vw'
                        : '(min-width: 1280px) 380px, (min-width: 640px) 50vw, 100vw'
                }
                className="-z-10 object-cover"
            />
            <div
                aria-hidden
                className="absolute inset-0 -z-10 bg-gradient-to-t from-black/30 via-transparent to-transparent"
            />
            {children}
        </div>
    );
}
