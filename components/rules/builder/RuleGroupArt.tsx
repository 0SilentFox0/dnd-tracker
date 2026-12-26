import type { CSSProperties } from 'react';
import Image from 'next/image';

import { cn } from '@/lib/utils';
import { RULE_GROUPS, type RulesGroup } from '@/lib/utils/rules/builder/groups';

/** Group art bleeding from the card's left edge and dissolving into the card to the right */
export function RuleGroupArt({
    group,
    className,
}: {
    group: RulesGroup;
    className?: string;
}) {
    const accent = RULE_GROUPS.find((meta) => meta.id === group)?.accent;

    return (
        <div
            aria-hidden
            data-slot="rule-group-art"
            data-group={group}
            style={{ '--group-accent': accent } as CSSProperties}
            className={cn(
                'pointer-events-none absolute inset-y-0 left-0 -z-10 overflow-hidden rounded-l-xl bg-[radial-gradient(120%_120%_at_30%_40%,color-mix(in_srgb,var(--group-accent)_40%,transparent),transparent_70%)] [mask-image:linear-gradient(to_right,#000_55%,transparent)]',
                className
            )}
        >
            <Image
                src={`/rules/groups/${group}.webp`}
                alt=""
                fill
                sizes="(min-width: 1280px) 260px, 45vw"
                className="object-cover"
            />
        </div>
    );
}
