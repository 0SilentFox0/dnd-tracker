'use client';

import { useTranslations } from 'next-intl';

import { LibraryMapTile } from './LibraryMapTile';

import { QueryState } from '@/components/common/states';
import { SearchEmptyState } from '@/components/common/states/SearchEmptyState';
import type { BattleLibraryMap } from '@/lib/hooks/battles';

interface LibraryMapListProps {
    library: BattleLibraryMap;
    search: { value: string; set(value: string): void };
    onPick(id: string): void;
}

/** The maps of the library that match the search, or why there are none */
export function LibraryMapList({
    library,
    search,
    onPick,
}: LibraryMapListProps) {
    const t = useTranslations('battleSetup.library');

    const needle = search.value.trim().toLowerCase();

    const maps = library.maps.filter((m) =>
        m.name.toLowerCase().includes(needle)
    );

    if (library.mapsQuery && !library.mapsQuery.data)
        return <QueryState query={library.mapsQuery}>{() => null}</QueryState>;

    if (!library.maps.length)
        return <p className="text-sm text-hud-muted">{t('empty')}</p>;

    if (!maps.length)
        return (
            <SearchEmptyState
                query={search.value}
                onClear={() => search.set('')}
            />
        );

    return (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(11rem,1fr))] gap-3">
            {maps.map((m) => (
                <li key={m.id}>
                    <LibraryMapTile library={library} map={m} onPick={onPick} />
                </li>
            ))}
        </ul>
    );
}
