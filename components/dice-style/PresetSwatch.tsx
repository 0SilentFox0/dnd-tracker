import { DICE_PRESETS } from '@/lib/constants/dice-style';
import type { DicePresetId } from '@/types/dice-style';

const FACETS: { points: string; face: '4' | '8' | '20' }[] = [
    { points: '50,26 76,68 24,68', face: '20' },
    { points: '50,6 12,28 50,26', face: '8' },
    { points: '12,28 24,68 50,26', face: '8' },
    { points: '12,28 12,72 24,68', face: '8' },
    { points: '50,6 88,28 50,26', face: '4' },
    { points: '88,28 76,68 50,26', face: '4' },
    { points: '88,28 88,72 76,68', face: '4' },
    { points: '12,72 50,94 24,68', face: '20' },
    { points: '88,72 50,94 76,68', face: '20' },
    { points: '24,68 50,94 76,68', face: '8' },
];

export function PresetSwatch({ preset }: { preset: DicePresetId }) {
    const { faces, ink } = DICE_PRESETS[preset];

    return (
        <svg viewBox="0 0 100 100" className="size-16" aria-hidden="true">
            {FACETS.map((f) => (
                <polygon
                    key={f.points}
                    points={f.points}
                    fill={faces[f.face]}
                    stroke="currentColor"
                    strokeOpacity={0.35}
                    strokeWidth={1.5}
                    strokeLinejoin="round"
                />
            ))}
            <text
                x="50"
                y="56"
                textAnchor="middle"
                fontSize="18"
                fontWeight="700"
                fill={ink}
            >
                20
            </text>
        </svg>
    );
}
