'use client';

import { useTranslations } from 'next-intl';

import { OrderButtons } from '../chrome/OrderButtons';
import { SectionHeaderEditor } from '../chrome/SectionHeaderEditor';
import { RowBindings } from './RowBindings';
import type { CellColumn } from './ScenarioCell';

import { HudButton } from '@/components/hud';
import {
    addRow,
    moveRow,
    moveSection,
    removeRow,
    removeSection,
    setRowBattle,
    setRowMarker,
    setRowSlide,
    updateSection,
} from '@/lib/utils/scenario/structure';
import type {
    RichDoc,
    ScenarioContent,
    ScenarioSection,
} from '@/types/scenario';

export interface SectionEditOps {
    setContent: (fn: (c: ScenarioContent) => ScenarioContent) => void;
    confirmRemove: (title: string, apply: () => void) => Promise<void>;
    renderCell: (
        sectionId: string,
        rowId: string,
        column: CellColumn,
        doc: RichDoc
    ) => React.ReactNode;
}

export function ScenarioEditorSection({
    campaignId,
    section: s,
    number,
    ops,
}: {
    campaignId: string;
    section: ScenarioSection;
    number: string | null;
    ops: SectionEditOps;
}) {
    const t = useTranslations('scenario.editor');

    const { setContent, confirmRemove, renderCell } = ops;

    return (
        <section id={`sec-${s.id}`}>
            <SectionHeaderEditor
                section={s}
                number={number}
                actions={{
                    onTitle: (title) =>
                        setContent((c) => updateSection(c, s.id, { title })),
                    onMove: (dir) =>
                        setContent((c) => moveSection(c, s.id, dir)),
                    onRemove: () =>
                        void confirmRemove(
                            t('removeSection', {
                                title: s.title,
                            }),
                            () => setContent((c) => removeSection(c, s.id))
                        ),
                }}
            />
            {s.rows.map((r) => (
                <div key={r.id} id={`row-${r.id}`} className="row">
                    <div className="story">
                        {renderCell(s.id, r.id, 'story', r.story)}
                    </div>
                    <div className="notes" style={{ display: 'block' }}>
                        {renderCell(s.id, r.id, 'notes', r.notes)}
                        <div className="sb-row-foot sans">
                            <RowBindings
                                campaignId={campaignId}
                                row={r}
                                onUnbind={{
                                    slide: () =>
                                        setContent((c) =>
                                            setRowSlide(c, s.id, r.id, undefined)
                                        ),
                                    battle: () =>
                                        setContent((c) =>
                                            setRowBattle(
                                                c,
                                                s.id,
                                                r.id,
                                                undefined
                                            )
                                        ),
                                    marker: () =>
                                        setContent((c) =>
                                            setRowMarker(
                                                c,
                                                s.id,
                                                r.id,
                                                undefined
                                            )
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
                                            moveRow(c, s.id, r.id, dir)
                                        )
                                    }
                                    onRemove={() =>
                                        void confirmRemove(t('removeRow'), () =>
                                            setContent((c) =>
                                                removeRow(c, s.id, r.id)
                                            )
                                        )
                                    }
                                />
                            </div>
                        </div>
                    </div>
                </div>
            ))}
            <HudButton
                type="button"
                className="toggle sans sb-add"
                style={{ marginTop: 12 }}
                onClick={() => setContent((c) => addRow(c, s.id))}
            >
                {t('addRow')}
            </HudButton>
        </section>
    );
}
