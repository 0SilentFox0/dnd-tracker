import type { CSSProperties, ReactNode } from 'react';

import { GROUP_ICONS } from './group-icons';

import { cn } from '@/lib/utils';
import { RULE_GROUPS, type RulesGroup } from '@/lib/utils/rules/groups';

/** Gradient placeholder until `public/rules/groups/<group>.webp` exists */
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

    const Icon = GROUP_ICONS[group];

    return (
        <div
            data-slot="rule-group-art"
            data-group={group}
            style={{ '--group-accent': accent } as CSSProperties}
            className={cn(
                'relative isolate overflow-hidden bg-[radial-gradient(120%_120%_at_85%_0%,color-mix(in_srgb,var(--group-accent)_45%,transparent),transparent_65%),linear-gradient(160deg,color-mix(in_srgb,var(--group-accent)_14%,transparent),transparent)]',
                variant === 'banner' ? 'min-h-28 sm:min-h-36' : 'aspect-[4/3]',
                className
            )}
        >
            <Icon
                aria-hidden
                className="absolute -right-4 -bottom-4 -z-10 size-28 text-[color-mix(in_srgb,var(--group-accent)_55%,transparent)] opacity-60 sm:size-36"
                strokeWidth={1}
            />
            {children}
        </div>
    );
}
