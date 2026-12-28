import generated from './shots.generated.json';

import type { ShotMeta } from '@/lib/onboarding/help/shots';

const META: Record<string, ShotMeta> = generated;

export const shotMetaOf = (id: string): ShotMeta | undefined =>
    Object.hasOwn(META, id) ? META[id] : undefined;

export const shotSrc = (id: string) => `/help-shots/${id}.webp`;
