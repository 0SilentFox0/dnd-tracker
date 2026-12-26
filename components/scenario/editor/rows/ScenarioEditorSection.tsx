'use client';

import { memo } from 'react';
import { useTranslations } from 'next-intl';

import { SectionHeaderEditor } from '../chrome/SectionHeaderEditor';
import {
    type ActiveCell,
    ScenarioEditorRow,
    type SectionEditOps,
} from './ScenarioEditorRow';

import { HudButton } from '@/components/hud';
import {
    addRow,
    moveSection,
    removeSection,
    updateSection,
} from '@/lib/utils/scenario/structure';
import type { ScenarioSection } from '@/types/campaign/scenario';

export const ScenarioEditorSection = memo(function ScenarioEditorSection({
    campaignId,
    section: s,
    number,
    active,
    ops,
}: {
    campaignId: string;
    section: ScenarioSection;
    number: string | null;
    /** `null` while the open cell is in another section. */
    active: ActiveCell | null;
    ops: SectionEditOps;
}) {
    const t = useTranslations('scenario.editor');

    const { setContent, confirmRemove } = ops;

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
                <ScenarioEditorRow
                    key={r.id}
                    campaignId={campaignId}
                    sectionId={s.id}
                    row={r}
                    active={active?.rowId === r.id ? active.column : null}
                    ops={ops}
                />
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
});
