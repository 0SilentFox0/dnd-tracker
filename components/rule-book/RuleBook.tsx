import { BookSection } from './BookSection';

import { HudPage } from '@/components/hud/page/HudPage';
import { HudPageHeader } from '@/components/hud/page/HudPageHeader';
import type { BookSectionView } from '@/types/rules-share';

/** Fewer sections are seen at a glance */
const TOC_FROM = 5;

export function RuleBook({
    sections,
    labels,
}: {
    sections: BookSectionView[];
    labels: { title: string; toc: string; empty: string; footnote: string };
}) {
    return (
        <HudPage width="narrow">
            <HudPageHeader title={labels.title}>
                {sections.length >= TOC_FROM && (
                    <nav aria-label={labels.toc}>
                        <ul className="flex flex-wrap gap-x-4 gap-y-1">
                            {sections.map(({ id, title }) => (
                                <li key={id}>
                                    <a
                                        href={`#book-${id}`}
                                        className="text-hud-accent-fg underline-offset-4 hover:underline"
                                    >
                                        {title}
                                    </a>
                                </li>
                            ))}
                        </ul>
                    </nav>
                )}
            </HudPageHeader>
            {sections.every(({ id }) => id === 'system') && (
                <p className="text-hud-muted">{labels.empty}</p>
            )}
            {sections.map((section) => (
                <BookSection key={section.id} section={section} />
            ))}
            <p className="text-sm text-hud-muted">{labels.footnote}</p>
        </HudPage>
    );
}
