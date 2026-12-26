'use client';

import { memo, useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';

import { OrderButtons } from '../chrome/OrderButtons';
import type { MentionSources } from '../rich-text/RichTextEditor';
import { RowBindings } from './RowBindings';
import {
    type CellColumn,
    type CellHandlers,
    ScenarioCell,
} from './ScenarioCell';

import {
    moveRow,
    removeRow,
    setRowBattle,
    setRowMarker,
    setRowSlide,
    updateRow,
} from '@/lib/utils/scenario/structure';
import type { ScenarioContent, ScenarioRow } from '@/types/campaign/scenario';

export type ActiveCell = {
    sectionId: string;
    rowId: string;
    column: CellColumn;
};

/** Must keep its identity while the DM types, or every row renders again. */
export interface SectionEditOps {
    setContent: (fn: (c: ScenarioContent) => ScenarioContent) => void;
    confirmRemove: (title: string, apply: () => void) => Promise<void>;
    onActivate: (cell: ActiveCell) => void;
    onReady: (editor: Editor | null) => void;
    mentions: MentionSources;
}

export const ScenarioEditorRow = memo(function ScenarioEditorRow({
    campaignId,
    sectionId,
    row,
    active,
    ops,
}: {
    campaignId: string;
    sectionId: string;
    row: ScenarioRow;
    active: CellColumn | null;
    ops: SectionEditOps;
}) {
    const t = useTranslations('scenario.editor');

    const { setContent, confirmRemove, onActivate, onReady, mentions } = ops;

    const rowId = row.id;

    const handlers = useMemo<CellHandlers>(
        () => ({
            onActivate: (column) => onActivate({ sectionId, rowId, column }),
            onChange: (column, doc) =>
                setContent((c) =>
                    updateRow(c, sectionId, rowId, { [column]: doc })
                ),
            onReady,
        }),
        [sectionId, rowId, setContent, onActivate, onReady]
    );

    const cell = (column: CellColumn) => (
        <ScenarioCell
            campaignId={campaignId}
            column={column}
            doc={row[column]}
            active={active === column}
            mentions={mentions}
            handlers={handlers}
        />
    );

    return (
        <div id={`row-${rowId}`} className="row">
            <div className="story">{cell('story')}</div>
            <div className="notes" style={{ display: 'block' }}>
                {cell('notes')}
                <div className="sb-row-foot sans">
                    <RowBindings
                        campaignId={campaignId}
                        row={row}
                        onUnbind={{
                            slide: () =>
                                setContent((c) =>
                                    setRowSlide(c, sectionId, rowId, undefined)
                                ),
                            battle: () =>
                                setContent((c) =>
                                    setRowBattle(c, sectionId, rowId, undefined)
                                ),
                            marker: () =>
                                setContent((c) =>
                                    setRowMarker(c, sectionId, rowId, undefined)
                                ),
                        }}
                    />
                    <div className="sb-row-order">
                        <OrderButtons
                            labels={{
                                up: t('rowUp'),
                                down: t('rowDown'),
                                remove: t('rowRemove'),
                            }}
                            onMove={(dir) =>
                                setContent((c) =>
                                    moveRow(c, sectionId, rowId, dir)
                                )
                            }
                            onRemove={() =>
                                void confirmRemove(t('removeRow'), () =>
                                    setContent((c) =>
                                        removeRow(c, sectionId, rowId)
                                    )
                                )
                            }
                        />
                    </div>
                </div>
            </div>
        </div>
    );
});
