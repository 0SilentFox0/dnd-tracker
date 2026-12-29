'use client';

import { useTranslations } from 'next-intl';
import {
    BookOpen,
    Dices,
    Gauge,
    HeartPulse,
    type LucideIcon,
    Sparkles,
    Swords,
    Telescope,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { sectionEntries } from '@/lib/utils/rule-book/blocks';
import type { BookSectionId, BookSectionView } from '@/types/rule-book';

const ICONS: Record<BookSectionId, LucideIcon> = {
    lore: Telescope,
    system: BookOpen,
    mechanics: Swords,
    scales: Gauge,
    conditions: HeartPulse,
    magic: Sparkles,
    settings: Dices,
};

export function BookContents({
    sections,
    current,
    onOpen,
}: {
    sections: BookSectionView[];
    current: { section: BookSectionId; blocks: number[] };
    onOpen: (section: BookSectionId, block?: number) => void;
}) {
    const t = useTranslations('ruleBook');

    return (
        <nav aria-label={t('toc')} className="rb-contents">
            <p className="rb-contents-title">{t('toc')}</p>
            <ul className="rb-contents-list">
                {sections.map((section) => {
                    const Icon = ICONS[section.id];

                    const active = section.id === current.section;

                    const entries = active ? sectionEntries(section) : [];

                    const here = entries.find(({ block }) =>
                        current.blocks.includes(block)
                    );

                    return (
                        <li key={section.id}>
                            <Button
                                type="button"
                                variant="ghost"
                                className="rb-contents-section"
                                aria-current={active ? 'true' : undefined}
                                onClick={() => onOpen(section.id)}
                            >
                                <Icon aria-hidden />
                                <span>{section.title}</span>
                            </Button>
                            {entries.length > 1 && (
                                <ul className="rb-contents-entries">
                                    {entries.map((entry) => (
                                        <li key={entry.block}>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                className="rb-contents-entry"
                                                aria-current={
                                                    entry === here
                                                        ? 'location'
                                                        : undefined
                                                }
                                                onClick={() =>
                                                    onOpen(
                                                        section.id,
                                                        entry.block
                                                    )
                                                }
                                            >
                                                {entry.title}
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
}
