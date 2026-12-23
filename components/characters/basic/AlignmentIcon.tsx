import {
    Bird,
    Crown,
    HandHeart,
    type LucideIcon,
    Scale,
    ShieldPlus,
    Skull,
    Tornado,
    VenetianMask,
} from 'lucide-react';

import type { AlignmentKey } from '@/lib/utils/characters/alignment';

const ICONS: Record<Exclude<AlignmentKey, 'trueNeutral'>, LucideIcon> = {
    lawfulGood: ShieldPlus,
    neutralGood: HandHeart,
    chaoticGood: Bird,
    lawfulNeutral: Scale,
    chaoticNeutral: Tornado,
    lawfulEvil: Crown,
    neutralEvil: VenetianMask,
    chaoticEvil: Skull,
};

interface AlignmentIconProps {
    alignment: AlignmentKey;
    className?: string;
}

export function AlignmentIcon({ alignment, className }: AlignmentIconProps) {
    if (alignment !== 'trueNeutral') {
        const Icon = ICONS[alignment];

        return <Icon aria-hidden className={className} />;
    }

    // lucide has no yin-yang
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            aria-hidden
            className={className}
        >
            <circle cx="12" cy="12" r="10" />
            <path
                d="M12 2a5 5 0 0 1 0 10 5 5 0 0 0 0 10 10 10 0 0 1 0-20z"
                fill="currentColor"
                stroke="none"
            />
            <circle cx="12" cy="7" r="1" />
            <circle cx="12" cy="17" r="1" fill="currentColor" />
        </svg>
    );
}
