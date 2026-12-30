'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { RuleCardView } from './RuleCardView';

import { OptimizedImage } from '@/components/common/entity/images/OptimizedImage';
import { ScenarioRichText } from '@/components/scenario/page/ScenarioRichText';
import { Button } from '@/components/ui/button';
import { sliceRich } from '@/lib/utils/common/book/rich-slice';
import type { RuleBlock } from '@/lib/utils/rule-book/blocks';
import type { RichNode } from '@/types/campaign/scenario';
import type { BookSectionId } from '@/types/rule-book';

/** One per book section at most */
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

const ART: Record<BookSectionId, string> = {
    lore: 'world',
    system: 'heroes',
    mechanics: 'combat',
    scales: 'survival',
    conditions: 'checks',
    magic: 'magic',
    settings: 'advanced',
};

// a lazy picture out of sight never loads and is measured with the wrong ratio
const loadNow = (figure: HTMLElement | null) =>
    figure?.querySelector('img')?.setAttribute('loading', 'eager');

function Picture({ node }: { node: RichNode }) {
    const src = String(node.attrs?.src ?? '');

    const caption = String(node.attrs?.caption ?? '');

    if (!src) return null;

    return (
        <figure className="rb-figure" ref={loadNow}>
            <OptimizedImage
                src={src}
                alt={String(node.attrs?.alt ?? '')}
                width={800}
                height={600}
                className="rb-image"
            />
            {caption && <figcaption>{caption}</figcaption>}
        </figure>
    );
}

const scrollingTable = (rows: ReactNode) => (
    <div className="rb-table">
        <table>
            <tbody>{rows}</tbody>
        </table>
    </div>
);

export function BookBlockView({
    block,
    from,
    to,
    section,
    campaignId,
    onOpen,
}: {
    block: RuleBlock;
    from: number;
    to: number;
    section: { id: BookSectionId; number: number };
    campaignId: string;
    onOpen: (block: number) => void;
}) {
    const t = useTranslations('ruleBook.screen');

    switch (block.kind) {
        case 'ribbon':
            return (
                <div className="rb-opening">
                    <header className="book-ribbon">
                        <p className="book-ribbon-kicker">
                            {t('chapter', { number: ROMAN[section.number - 1] })}
                        </p>
                        <p className="book-ribbon-title">{block.title}</p>
                    </header>
                    <span
                        className="rb-art"
                        style={{
                            backgroundImage: `url(/rules/groups/${ART[section.id]}.webp)`,
                        }}
                        aria-hidden
                    />
                </div>
            );
        case 'contents':
            return (
                <div
                    className="rb-section-list"
                    style={{ '--rb-columns': block.columns } as CSSProperties}
                >
                    <p className="rb-section-list-title">{t('inSection')}</p>
                    <ul>
                        {block.entries
                            .slice(from * block.columns, to * block.columns)
                            .map((entry) => (
                                <li key={entry.block}>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="rb-entry"
                                        onClick={() => onOpen(entry.block)}
                                    >
                                        {entry.title}
                                    </Button>
                                </li>
                            ))}
                    </ul>
                </div>
            );
        case 'chapter':
            return <h2 className="rb-heading rb-chapter">{block.title}</h2>;
        case 'card':
            return <RuleCardView card={block.card} from={from} to={to} />;
        case 'note':
            return <p className="rb-note">{block.text}</p>;
        case 'node':
            if (block.node.type === 'image')
                return <Picture node={block.node} />;

            return (
                <div className="rb-rich">
                    <ScenarioRichText
                        doc={{
                            type: 'doc',
                            content: [sliceRich(block.node, from, to)],
                        }}
                        campaignId={campaignId}
                        renderTable={scrollingTable}
                    />
                </div>
            );
    }
}
