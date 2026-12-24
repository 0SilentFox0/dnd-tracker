import { d20RowData } from '@/scripts/shared/d20-row-data';
import { HEROES_PACK, packLibrary } from '@/scripts/shared/pack-library';

export const HEROES = packLibrary(HEROES_PACK, 'uk');

/** Unit columns without the keys of the pack; the caller gives the race of its campaign. */
export function packUnit(slug: string) {
    const {
        id: _id,
        slug: _slug,
        raceId: _raceId,
        ...columns
    } = HEROES.bySlug('units', slug);

    return d20RowData(columns);
}
