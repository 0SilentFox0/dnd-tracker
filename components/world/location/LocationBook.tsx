'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import './location-page.css';
import { ScenarioBook } from '@/components/scenario/book/ScenarioBook';
import { cn } from '@/lib/utils';

export function LocationBook({
    lore = false,
    children,
}: {
    lore?: boolean;
    children: ReactNode;
}) {
    const t = useTranslations('worldLocation.book');

    const te = useTranslations('world.location.editor');

    const labels: CSSProperties & Record<`--${string}`, string> = {
        '--loc-read-label': JSON.stringify(te('readAloud')),
        '--loc-secret-label': JSON.stringify(t('secret')),
    };

    return (
        <div
            className={cn('loc-book', lore && 'loc-book--lore')}
            style={labels}
        >
            <ScenarioBook variant="inline" theme="dark">
                {children}
            </ScenarioBook>
        </div>
    );
}
