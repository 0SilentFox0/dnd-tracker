export const LOCATION_TEMPLATE_KEYS = [
    'city',
    'village',
    'castle',
    'dungeon',
    'portal',
    'camp',
    'landmark',
    'region',
    'tavern',
    'wilds',
] as const;

export type LocationTemplateKey = (typeof LOCATION_TEMPLATE_KEYS)[number];

export const isLocationTemplateKey = (
    v: string | null | undefined
): v is LocationTemplateKey =>
    !!v && (LOCATION_TEMPLATE_KEYS as readonly string[]).includes(v);

/** Leaf ids under `worldLocation.templates.<key>.fields.<id>`. */
export const LOCATION_TEMPLATES: Record<
    LocationTemplateKey,
    { fields: readonly string[] }
> = {
    city: {
        fields: ['population', 'ruler', 'faction', 'trade', 'danger'],
    },
    village: {
        fields: ['population', 'elder', 'trade', 'danger'],
    },
    castle: {
        fields: ['lord', 'garrison', 'faction', 'danger'],
    },
    dungeon: {
        fields: ['inhabitants', 'danger', 'treasure', 'entrance'],
    },
    portal: {
        fields: ['destination', 'guardian', 'activation', 'danger'],
    },
    camp: {
        fields: ['occupants', 'faction', 'supplies', 'danger'],
    },
    landmark: {
        fields: ['origin', 'legend', 'danger'],
    },
    region: {
        fields: ['climate', 'ruler', 'faction', 'danger', 'travelTime'],
    },
    tavern: {
        fields: ['owner', 'specialty', 'rumors', 'rooms'],
    },
    wilds: {
        fields: ['terrain', 'creatures', 'danger', 'resources'],
    },
};
