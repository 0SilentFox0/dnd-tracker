import { BadgeFrame } from './BadgeFrame';

const SHIELD = 'M30 2 56 11v20c0 17.5-11 30-26 35C15 61 4 48.5 4 31V11z';

export function ShieldBadge({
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
            shape={{ viewBox: "0 0 60 68", path: SHIELD }}
            className={size === 'lg' ? 'h-25 w-22' : 'h-[51px] w-[45px]'}
            valueClassName={size === 'lg' ? 'hud-stat -mt-2 text-3xl' : '-mt-1'}
        />
    );
}
