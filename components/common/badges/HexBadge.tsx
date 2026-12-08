import { BadgeFrame } from './BadgeFrame';

import { cn } from '@/lib/utils';

const HEX = 'M30 3 54 16.5v27L30 57 6 43.5v-27z';

const HEX_INNER = 'M30 9 49 19.5v21L30 51 11 40.5v-21z';

export function HexBadge({
    value,
    label,
    tone = 'neutral',
    caption,
    className,
}: {
    value: number | string;
    label?: string;
    tone?: 'accent' | 'neutral';
    caption?: { text: string; below?: boolean };
    className?: string;
}) {
    const accent = tone === 'accent';

    return (
        <BadgeFrame
            value={value}
            label={label}
            shape={{ viewBox: "0 0 60 60", path: HEX, inner: HEX_INNER }}
            caption={caption}
            className={cn('size-11', accent && 'text-hud-accent-fg', className)}
            shapeClassName={accent ? 'stroke-hud-accent' : undefined}
            valueClassName={cn('text-base', accent && 'text-hud-accent-fg')}
        />
    );
}
