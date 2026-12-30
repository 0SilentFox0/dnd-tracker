'use client';

import { useTranslations } from 'next-intl';

import { BookSearch } from './BookSearch';
import { SECTION_ICONS, SECTION_SILK } from './section-icons';

import { BookBookmarks } from '@/components/common/book/BookBookmarks';
import type { BookSectionId, BookSectionView } from '@/types/rule-book';

function SectionMark({ id }: { id: BookSectionId }) {
    const Icon = SECTION_ICONS[id];

    return <Icon aria-hidden />;
}

/** The bookmarks and the search above the book */
export function BookBar({
    top,
    sections,
    active,
    onOpen,
    onFound,
}: {
    top: number;
    sections: BookSectionView[];
    active: BookSectionId;
    onOpen: (id: BookSectionId, block?: number, atom?: number) => void;
    onFound: (word: string) => void;
}) {
    const t = useTranslations('ruleBook.screen');

    const bookmarks = sections.map(({ id, title }) => ({
        id,
        label: title,
        mark: <SectionMark id={id} />,
        color: SECTION_SILK[id],
    }));

    return (
        <div className="rb-bar" style={{ top }}>
            <BookBookmarks
                items={bookmarks}
                active={active}
                onOpen={(id) => onOpen(id as BookSectionId)}
                label={t('sections')}
            />
            <BookSearch
                sections={sections}
                onPick={(hit, word) => {
                    onOpen(hit.section, hit.block, hit.atom);
                    onFound(word);
                }}
            />
        </div>
    );
}
