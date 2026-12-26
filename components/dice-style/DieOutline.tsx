import type { DiceFaceKey } from '@/types/media/dice-style';

const SHAPES: Record<DiceFaceKey, string> = {
    '4': 'M12 4 L21 20 L3 20 Z',
    '6': 'M5.5 5.5 H18.5 V18.5 H5.5 Z',
    '8': 'M12 3 L20 12 L12 21 L4 12 Z M12 7.5 L16.5 12 L12 16.5 L7.5 12 Z',
    '10': 'M12 3 L19.5 10.5 L12 21 L4.5 10.5 Z M4.5 10.5 L12 13 L19.5 10.5 M12 3 V13 M12 13 V21',
    '12': 'M12 3 L20.5 9.2 L17.2 19.5 H6.8 L3.5 9.2 Z M12 8 L16 11 L14.5 15.5 H9.5 L8 11 Z',
    '20': 'M12 3 L19.5 7.5 V16.5 L12 21 L4.5 16.5 V7.5 Z M12 8 L16.5 15.5 H7.5 Z M12 3 V8 M19.5 16.5 L16.5 15.5 M4.5 16.5 L7.5 15.5',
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
            strokeWidth={1.25}
            strokeLinejoin="round"
            aria-hidden="true"
            className={className}
        >
            <path d={SHAPES[sides]} />
        </svg>
    );
}
