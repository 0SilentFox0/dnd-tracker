import type { SpellZone } from '@/lib/utils/spells/model/schema';
import type { SpellZoneRuntime } from '@/types/battle-grid';

const FLAG_KEYS = [
    'hidden',
    'sustainable',
    'consumeOnFire',
    'suppress',
    'gas',
    'burnsOn',
    'illusion',
    'revealOnTrigger',
] as const satisfies ReadonlyArray<keyof SpellZone & keyof SpellZoneRuntime>;

export function zoneFlagsOf(zone: SpellZone): Partial<SpellZoneRuntime> {
    const out: Record<string, unknown> = {};

    for (const key of FLAG_KEYS) if (zone[key]) out[key] = zone[key];

    return out;
}
