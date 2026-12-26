'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';

import {
    type MentionSources,
    RichTextEditor,
} from '../rich-text/RichTextEditor';

import { ScenarioRichText } from '@/components/scenario/page/ScenarioRichText';
import { isDocEmpty } from '@/lib/utils/scenario/doc';
import type { RichDoc } from '@/types/campaign/scenario';

export type CellColumn = 'story' | 'notes';

export type CellHandlers = {
    onActivate: (column: CellColumn) => void;
    onChange: (column: CellColumn, doc: RichDoc) => void;
    onReady: (editor: Editor | null) => void;
};

/** Memoized: every prop but the edited `doc` keeps its identity while the DM types. */
export const ScenarioCell = memo(function ScenarioCell({
    campaignId,
    column,
    doc,
    active,
    mentions,
    handlers,
}: {
    campaignId: string;
    column: CellColumn;
    doc: RichDoc;
    active: boolean;
    mentions: MentionSources;
    handlers: CellHandlers;
}) {
    const t = useTranslations('scenario.cell');

    const tImage = useTranslations('scenario.image');

    const activate = () => handlers.onActivate(column);

    if (active) {
        return (
            <div className="sb-cell is-active">
                <RichTextEditor
                    doc={doc}
                    label={column === 'story' ? t('story') : t('notes')}
                    mentions={mentions}
                    onReady={handlers.onReady}
                    onChange={(next) => handlers.onChange(column, next)}
                />
            </div>
        );
    }

    return (
        <div
            className="sb-cell"
            role="button"
            tabIndex={0}
            onClick={activate}
            onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return;

                e.preventDefault();

                activate();
            }}
        >
            {isDocEmpty(doc) ? (
                <p className="sb-empty">
                    {column === 'story' ? t('storyEmpty') : t('notes')}
                </p>
            ) : (
                <ScenarioRichText
                    doc={doc}
                    campaignId={campaignId}
                    missingMediaLabel={tImage('missing')}
                />
            )}
        </div>
    );
});
