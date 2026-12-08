import { BadgeFrame } from './BadgeFrame';

const SHIELD = 'M30 2 56 11v20c0 17.5-11 30-26 35C15 61 4 48.5 4 31V11z';

export function ShieldBadge({
    value,
    label,
}: {
    value: number | string;
    label?: string;
}) {
    return (
        <BadgeFrame
            value={value}
            label={label}
            shape={{ viewBox: "0 0 60 68", path: SHIELD }}
            className="h-[51px] w-[45px]"
            valueClassName="-mt-1"
        />
    );
}
