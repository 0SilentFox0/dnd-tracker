import { battleBinding } from '@/lib/server/terrain/battle';
import type { TerrainBinding } from '@/lib/server/terrain/binding';
import { worldBinding } from '@/lib/server/terrain/world';

export type TerrainOwner = { worldMapId: string } | { battleMapId: string };

export const isWorld = (o: TerrainOwner): o is { worldMapId: string } =>
    'worldMapId' in o;

export const bindingOf = (o: TerrainOwner): TerrainBinding =>
    isWorld(o) ? worldBinding : battleBinding;

export const mapIdOf = (o: TerrainOwner) =>
    isWorld(o) ? o.worldMapId : o.battleMapId;

export const keyOf = (o: TerrainOwner) =>
    isWorld(o)
        ? { worldMapId: o.worldMapId }
        : { battleMapId: o.battleMapId };
