import { BadgeFrame } from './BadgeFrame';

const HEART =
    'M30 60C12 46 4 36 4 24 4 14 11 8 19 8c5 0 9 2.5 11 7 2-4.5 6-7 11-7 8 0 15 6 15 16 0 12-8 22-26 36z';

export function HeartBadge({
    value,
    label,
    size = 'md',
}: {
    value: number | string;
    label?: string;
    size?: 'md' | 'lg';
}) {
    return (
        <BadgeFrame
            value={value}
            label={label}
            shape={{ viewBox: "0 0 60 68", path: HEART }}
            className={size === 'lg' ? 'h-25 w-22' : 'h-[51px] w-[45px]'}
            shapeClassName="stroke-hud-hp"
            valueClassName={size === 'lg' ? 'hud-stat -mt-2 text-3xl' : '-mt-1'}
        />
    );
}
