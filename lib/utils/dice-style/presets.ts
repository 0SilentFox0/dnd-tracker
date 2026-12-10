import { DICE_PRESETS } from '@/lib/constants/dice-style';
import type { DicePresetId, DiceStyle } from '@/types/dice-style';

export function applyPreset(id: DicePresetId, current: DiceStyle): DiceStyle {
    const { faces, ink, material } = DICE_PRESETS[id];

    return {
        preset: id,
        faces: { ...faces },
        ink,
        material,
        imageUrl: current.imageUrl,
        imageOpacity: current.imageOpacity,
    };
}
