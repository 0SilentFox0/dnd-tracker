import generated from './shots.generated.json';

import type { ShotMeta } from '@/lib/onboarding/help/shots';

const META: Record<string, ShotMeta> = generated;

export const shotMetaOf = (id: string): ShotMeta | undefined =>
    Object.hasOwn(META, id) ? META[id] : undefined;

export const shotSrc = (id: string) => `/help-shots/${id}.webp`;

export const isPortrait = (meta: ShotMeta) => meta.height > meta.width;

/** The widest the figure is shown, CSS px: never past its own pixels, a phone screen stays narrow */
export const shownWidth = (meta: ShotMeta) =>
    isPortrait(meta) ? Math.min(meta.width, 320) : meta.width;
