import { FLOOR_MATERIALS } from '@/lib/constants/map-art/materials';

// families are plain [a-z-] literals, safe to embed in a RegExp
export function floorCodes(family: string): number[] {
    const numbered = new RegExp(`^${family}-\\d+$`);

    return FLOOR_MATERIALS.filter(
        (m) => m.key === family || numbered.test(m.key)
    )
        .map((m) => m.code)
        .sort((a, b) => a - b);
}
