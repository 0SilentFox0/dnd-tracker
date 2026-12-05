import {
    LOCATION_FIELDS_MAX,
    WORLD_MARKER_ICON_KEYS,
} from '@/lib/constants/world';
import {
    LOCATION_TEMPLATE_KEYS,
    type LocationTemplateKey,
} from '@/lib/constants/world-location-templates';
import type { WorldMarker } from '@/types/world';
import type { LocationFacts } from '@/types/world-location';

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

const isTemplateKey = (v: string): v is LocationTemplateKey =>
    (LOCATION_TEMPLATE_KEYS as readonly string[]).includes(v);

export function suggestTemplate(
    m: Pick<WorldMarker, 'kind' | 'icon'>
): LocationTemplateKey | null {
    if (m.kind === 'zone') return 'region';

    if (!m.icon) return null;

    if (m.icon in ICON_TEMPLATE)
        return ICON_TEMPLATE[m.icon as keyof typeof ICON_TEMPLATE];

    return isTemplateKey(m.icon) ? m.icon : null;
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
