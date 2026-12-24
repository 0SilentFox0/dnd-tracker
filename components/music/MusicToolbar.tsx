'use client';

import { useTranslations } from 'next-intl';

import { SearchInput } from '@/components/common/fields/SearchInput';
import { SelectField } from '@/components/ui/select-field';
import type { useMusicPage } from '@/lib/hooks/music';
import type { TrackSort } from '@/lib/utils/audio/track-view';

const SORTS: TrackSort[] = ['order', 'name', 'duration'];

export function MusicToolbar({
    view: { filter, sort },
}: {
    view: ReturnType<typeof useMusicPage>['view'];
}) {
    const t = useTranslations('music');

    return (
        <div className="flex flex-wrap items-center gap-2">
            <SearchInput
                value={filter.data.query}
                onChange={(query) => filter.set({ query })}
                label={t('search.label')}
                placeholder={t('search.placeholder')}
                className="min-w-48 flex-1"
            />
            <SelectField
                aria-label={t('page.sortLabel')}
                value={sort.value}
                onValueChange={(v) => sort.set(v as TrackSort)}
                options={SORTS.map((value) => ({
                    value,
                    label: t(`sort.${value}`),
                }))}
                className="w-48"
            />
        </div>
    );
}
