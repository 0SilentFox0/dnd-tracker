import {
    LOCATION_FIELDS_MAX,
    WORLD_MARKER_ICON_KEYS,
} from '@/lib/constants/campaign/world';
import {
    isLocationTemplateKey,
    type LocationTemplateKey,
} from '@/lib/constants/campaign/world-location-templates';
import type { WorldMarker } from '@/types/campaign/world';
import type { LocationFacts } from '@/types/campaign/world-location';

const ICON_TEMPLATE: Record<
    (typeof WORLD_MARKER_ICON_KEYS)[number],
    LocationTemplateKey
> = {
    castle: 'castle',
    city: 'city',
    village: 'village',
    dungeon: 'dungeon',
    portal: 'portal',
    camp: 'camp',
    landmark: 'landmark',
    battle: 'wilds',
};

export function suggestTemplate(
    m: Pick<WorldMarker, 'kind' | 'icon'>
): LocationTemplateKey | null {
    if (m.kind === 'zone') return 'region';

    if (!m.icon) return null;

    if (m.icon in ICON_TEMPLATE)
        return ICON_TEMPLATE[m.icon as keyof typeof ICON_TEMPLATE];

    return isLocationTemplateKey(m.icon) ? m.icon : null;
}

const norm = (s: string) => s.trim().toLowerCase();

export function applyTemplate(
    facts: LocationFacts,
    labels: string[]
): LocationFacts {
    const seen = new Set(facts.fields.map((f) => norm(f.key)));

    const fields = [...facts.fields];

    for (const label of labels) {
        const key = label.trim();

        if (!key || seen.has(norm(key)) || fields.length >= LOCATION_FIELDS_MAX)
            continue;

        seen.add(norm(key));
        fields.push({ key, value: '' });
    }

    return { ...facts, fields };
}
