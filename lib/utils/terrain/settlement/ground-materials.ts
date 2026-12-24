import { getMaterial } from '@/lib/constants/terrain';
import type { TerrainMaterial } from '@/lib/constants/terrain/types';

/** Waters cut out of the finished ground, so nothing painted later covers them. */
const CUT_OUT: readonly string[] = ['river', 'harbor-water'];

export const isCutOut = (id: string): boolean => CUT_OUT.includes(id);

/** The material as a settlement draws it; null = it is not drawn there. */
export function groundMaterial(id: string): TerrainMaterial | null {
    try {
        const m = getMaterial(id);

        return m.modes.includes('location') ? m : null;
    } catch {
        return null;
    }
}
