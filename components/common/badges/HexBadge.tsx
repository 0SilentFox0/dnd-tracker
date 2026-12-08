import { BadgeFrame } from './BadgeFrame';

import { cn } from '@/lib/utils';

const HEX = 'M30 3 54 16.5v27L30 57 6 43.5v-27z';

export function HexBadge({
    value,
    label,
    tone = 'neutral',
}: {
    value: number | string;
    label?: string;
    tone?: 'accent' | 'neutral';
}) {
    const accent = tone === 'accent';

    return (
        <BadgeFrame
            value={value}
            label={label}
            shape={{ viewBox: "0 0 60 60", path: HEX }}
            className={cn('size-11', accent && 'text-hud-accent-fg')}
            shapeClassName={accent ? 'stroke-hud-accent' : undefined}
            valueClassName={cn('text-base', accent && 'text-hud-accent-fg')}
        />
    );
}
