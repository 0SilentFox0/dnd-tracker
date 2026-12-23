import type { ReactNode } from 'react';

import { scenarioFontClassName } from './fonts';

import './scenario-book.css';
import { useReaderPrefs } from '@/lib/hooks/scenario/useReaderPrefs';
import { cn } from '@/lib/utils';

export function ScenarioBook({
    children,
    hideNotes = false,
    theme = null,
    variant = 'page',
    editing = false,
    readerPrefs = variant === 'page',
}: {
    children: ReactNode;
    hideNotes?: boolean;
    theme?: 'light' | 'dark' | null;
    variant?: 'page' | 'inline';
    editing?: boolean;
    readerPrefs?: boolean;
}) {
    const { size } = useReaderPrefs();

    return (
        <div
            className={cn(
                'scenario-book',
                scenarioFontClassName,
                variant === 'page' && 'scenario-book--page',
                hideNotes && 'hide-notes',
                variant === 'inline' && 'scenario-book--inline',
                editing && 'is-editing'
            )}
            data-theme={theme ?? undefined}
            data-size={readerPrefs ? size : undefined}
        >
            {children}
        </div>
    );
}
