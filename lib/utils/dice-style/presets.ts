import { DICE_PRESETS } from '@/lib/constants/dice-style';
import type { DiceFaceKey, DicePresetId, DiceStyle } from '@/types/dice-style';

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

export function isStandardDiceStyle(style: DiceStyle): boolean {
    if (style.preset === null || style.imageUrl !== null) return false;

    const preset = DICE_PRESETS[style.preset];

    return (
        style.ink === preset.ink &&
        style.material === preset.material &&
        Object.entries(preset.faces).every(
            ([key, color]) => style.faces[key as DiceFaceKey] === color
        )
    );
}
