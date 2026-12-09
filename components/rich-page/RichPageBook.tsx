'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import type { RichPageLore } from './types';

import './rich-page.css';
import { ScenarioBook } from '@/components/scenario/book/ScenarioBook';
import { cn } from '@/lib/utils';

export function RichPageBook({
    lore = false,
    children,
}: {
    lore?: RichPageLore;
    children: ReactNode;
}) {
    const t = useTranslations('richPage.book');

    const te = useTranslations('richPage.editor');

    const labels: CSSProperties & Record<`--${string}`, string> = {
        '--loc-read-label': JSON.stringify(te('readAloud')),
        '--loc-secret-label': JSON.stringify(t('secret')),
    };

    return (
        <div
            className={cn(
                'loc-book',
                lore && 'loc-book--lore',
                lore === 'bestiary' && 'loc-book--bestiary'
            )}
            style={labels}
        >
            <ScenarioBook variant="inline" theme="dark">
                {children}
            </ScenarioBook>
        </div>
    );
}
