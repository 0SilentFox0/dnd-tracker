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

/** Leaf ids under `world.location.templates.<key>.{fields,tags}.<id>`. */
export const LOCATION_TEMPLATES: Record<
    LocationTemplateKey,
    { fields: readonly string[]; tags: readonly string[] }
> = {
    city: {
        fields: ['population', 'ruler', 'faction', 'trade', 'danger'],
        tags: ['walls', 'market', 'guild'],
    },
    village: {
        fields: ['population', 'elder', 'trade', 'danger'],
        tags: ['farms', 'quiet'],
    },
    castle: {
        fields: ['lord', 'garrison', 'faction', 'danger'],
        tags: ['fortified', 'noble'],
    },
    dungeon: {
        fields: ['inhabitants', 'danger', 'treasure', 'entrance'],
        tags: ['underground', 'trapped'],
    },
    portal: {
        fields: ['destination', 'guardian', 'activation', 'danger'],
        tags: ['arcane', 'unstable'],
    },
    camp: {
        fields: ['occupants', 'faction', 'supplies', 'danger'],
        tags: ['temporary', 'hidden'],
    },
    landmark: {
        fields: ['origin', 'legend', 'danger'],
        tags: ['ancient', 'sacred'],
    },
    region: {
        fields: ['climate', 'ruler', 'faction', 'danger', 'travelTime'],
        tags: ['borderland', 'trade-route'],
    },
    tavern: {
        fields: ['owner', 'specialty', 'rumors', 'rooms'],
        tags: ['inn', 'gossip'],
    },
    wilds: {
        fields: ['terrain', 'creatures', 'danger', 'resources'],
        tags: ['untamed', 'hunting'],
    },
};
