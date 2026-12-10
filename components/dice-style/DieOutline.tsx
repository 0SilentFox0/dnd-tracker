import type { DiceFaceKey } from '@/types/dice-style';

const SHAPES: Record<DiceFaceKey, string> = {
    '4': 'M12 4 L21 20 L3 20 Z',
    '6': 'M5 5 H19 V19 H5 Z',
    '8': 'M12 3 L19 12 L12 21 L5 12 Z M12 3 L12 21 M5 12 H19',
    '10': 'M12 3 L19 11 L12 21 L5 11 Z M5 11 H19',
    '12': 'M12 3 L20 9 L17 19 H7 L4 9 Z',
    '20': 'M12 3 L20 7.5 V16.5 L12 21 L4 16.5 V7.5 Z M12 8 L16 15 H8 Z',
};

export function DieOutline({
    sides,
    className,
}: {
    sides: DiceFaceKey;
    className?: string;
}) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.5}
            strokeLinejoin="round"
            aria-hidden="true"
            className={className}
        >
            <path d={SHAPES[sides]} />
        </svg>
    );
}
