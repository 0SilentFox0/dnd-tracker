import type { CSSProperties, ReactNode } from 'react';

import { scenarioFontClassName } from './fonts';

import './scenario-book.css';
import { useAiPanelWidth } from '@/lib/hooks/ai';
import { useReaderPrefs } from '@/lib/hooks/scenario/useReaderPrefs';
import { cn } from '@/lib/utils';

export function ScenarioBook({
    children,
    hideNotes = false,
    theme = null,
    variant = 'page',
    withAi = false,
    editing = false,
    readerPrefs = variant === 'page',
}: {
    children: ReactNode;
    hideNotes?: boolean;
    theme?: 'light' | 'dark' | null;
    variant?: 'page' | 'inline';
    withAi?: boolean;
    editing?: boolean;
    readerPrefs?: boolean;
}) {
    const { width } = useAiPanelWidth();

    const { size } = useReaderPrefs();

    return (
        <div
            style={
                withAi
                    ? ({ '--ai-panel-w': `${width}px` } as CSSProperties)
                    : undefined
            }
            className={cn(
                'scenario-book',
                scenarioFontClassName,
                variant === 'page' && 'scenario-book--page',
                hideNotes && 'hide-notes',
                variant === 'inline' && 'scenario-book--inline',
                withAi && 'sb-with-ai',
                editing && 'is-editing'
            )}
            data-theme={theme ?? undefined}
            data-size={readerPrefs ? size : undefined}
        >
            {children}
        </div>
    );
}
