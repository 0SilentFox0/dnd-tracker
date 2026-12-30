import { useTranslations } from 'next-intl';
import { Layers } from 'lucide-react';

import { BookBookmarks } from '@/components/common/book/BookBookmarks';
import { spellSchoolColor } from '@/lib/constants/spells/spells';
import { ALL_SCHOOLS } from '@/lib/hooks/spells';
import { NO_SCHOOL } from '@/lib/utils/spells/group-by-school';

/** Burgundy leather */
const ALL_SCHOOLS_SILK = '#6e1f24';

export function SchoolBookmarks({
    schools,
    active,
    countOf,
    onPick,
    narrow,
}: {
    schools: { name: string; color?: string | null }[];
    active: string;
    countOf: (name: string) => number;
    onPick: (name: string) => void;
    /** No room for the names: the colour mark and the count only */
    narrow: boolean;
}) {
    const t = useTranslations('spells.book');

    const items = [
        {
            id: ALL_SCHOOLS,
            label: t('allSchools'),
            mark: <Layers aria-hidden />,
            color: ALL_SCHOOLS_SILK,
        },
        ...schools.map((school) => {
            const label =
                school.name === NO_SCHOOL ? t('noSchool') : school.name;

            const count = countOf(school.name);

            return {
                id: school.name,
                label,
                color: spellSchoolColor(school),
                count,
                ariaLabel: `${label} ${count}`,
            };
        }),
    ];

    return (
        <BookBookmarks
            side="left"
            names={narrow ? 'none' : 'all'}
            className="sb-schools"
            items={items}
            active={active}
            onOpen={onPick}
            label={t('schoolsAria')}
        />
    );
}
