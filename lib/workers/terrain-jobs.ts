import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { AutoStamp } from '@/lib/utils/terrain/world/auto-stamp-types';
import type { AtlasTone, GenerateRequest, StampLook, TerrainScene, TerrainStyle } from '@/types/terrain';

export type TerrainJob =
    | { kind: 'generate'; req: GenerateRequest }
    | {
          kind: 'scatter';
          masks: MaskSet;
          size: { w: number; h: number };
          seed: number;
          style: TerrainStyle;
          worldScale: number;
          look: StampLook;
          tone: AtlasTone;
      };

export type TerrainJobResult = { scene: TerrainScene; masks: MaskSet } | AutoStamp[];
