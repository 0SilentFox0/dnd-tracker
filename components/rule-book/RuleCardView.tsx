'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import './rule-book.css';
import '@/components/common/book/book.css';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { type CardPart, cardParts } from '@/lib/utils/rule-book/blocks';
import type { RuleCard } from '@/types/rule-book';

function Label({ children }: { children: ReactNode }) {
    return <span className="rb-label">{children}</span>;
}

function Exact({ lines, formula }: { lines: string[]; formula?: true }) {
    const t = useTranslations('ruleBook.card');

    return (
        <Popover>
            <PopoverTrigger asChild>
                <Button type="button" variant="ghost" className="rb-exact">
                    {t(formula ? 'formula' : 'exact')}{' '}
                    <span aria-hidden>→</span>
                </Button>
            </PopoverTrigger>
            <PopoverContent className="rb-exact-list" collisionPadding={12}>
                <ul>
                    {lines.map((line, i) => (
                        <li key={i}>{line}</li>
                    ))}
                </ul>
            </PopoverContent>
        </Popover>
    );
}

/** `from`/`to` show a piece of a card divided between pages: parts of `cardParts` */
export function RuleCardView({
    card,
    from = 0,
    to,
}: {
    card: RuleCard;
    from?: number;
    to?: number;
}) {
    const t = useTranslations('ruleBook.card');

    const all = cardParts(card);

    const end = to ?? all.length;

    const parts = all.slice(from, end);

    const has = (field: CardPart['field']) =>
        parts.find((p) => p.field === field);

    const indexes = (field: 'steps' | 'results') =>
        parts.flatMap((p) =>
            p.field === field && 'index' in p ? [p.index] : []
        );

    const steps = indexes('steps');

    const results = indexes('results');

    return (
        <article className="rb-card">
            <header className="rb-card-head">
                <h2 className="rb-heading">{card.title}</h2>
                {from > 0 ? (
                    <p className="rb-who">{t('continued')}</p>
                ) : (
                    card.who && <p className="rb-who">{card.who}</p>
                )}
            </header>
            {has('gist') && (
                <p>
                    {!card.secret && <Label>{t('gist')}</Label>}
                    {card.gist}
                </p>
            )}
            {has('when') && (
                <p>
                    <Label>{t('when')}</Label>
                    {card.when}
                </p>
            )}
            {steps.length > 0 && (
                <div>
                    <p>
                        <Label>{t(card.facts ? 'how' : 'steps')}</Label>
                    </p>
                    <ul className="rb-list">
                        {steps.map((i) => (
                            <li key={i}>{card.steps![i]}</li>
                        ))}
                    </ul>
                </div>
            )}
            {results.length > 0 && (
                <div>
                    <p>
                        <Label>{t('results')}</Label>
                    </p>
                    <ul className="rb-list">
                        {results.map((i) => (
                            <li key={i}>
                                <strong>{card.results![i].label}:</strong>{' '}
                                {card.results![i].text}
                            </li>
                        ))}
                    </ul>
                </div>
            )}
            {has('example') && (
                <aside className="book-inset">
                    <h3 className="book-inset-title">{t('example')}</h3>
                    <p>{card.example}</p>
                </aside>
            )}
            {end === all.length && !!card.exact?.length && (
                <Exact lines={card.exact} formula={card.formula} />
            )}
        </article>
    );
}
