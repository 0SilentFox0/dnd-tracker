'use client';

import { useTranslations } from 'next-intl';

import type { ActiveCell, SectionEditOps } from './ScenarioEditorRow';
import { ScenarioEditorSection } from './ScenarioEditorSection';

import { HudButton } from '@/components/hud';
import { sectionNumber } from '@/lib/utils/scenario/numbering';
import type { ScenarioSection } from '@/types/campaign/scenario';

export function EditorSections({
    campaignId,
    sections,
    order,
    cell: { active, ops },
    on,
}: {
    campaignId: string;
    sections: ScenarioSection[];
    /** The scene's number, `null` for pages outside the story line. */
    order: number | null;
    cell: { active: ActiveCell | null; ops: SectionEditOps };
    on: { pick: (sectionId: string) => void; add: () => void };
}) {
    const t = useTranslations('scenario.editor');

    return (
        <main
            onFocusCapture={(e) => {
                const id = (e.target as HTMLElement)
                    .closest('section')
                    ?.id.replace(/^sec-/, '');

                if (id) on.pick(id);
            }}
        >
            {sections.map((s, i) => (
                <ScenarioEditorSection
                    key={s.id}
                    campaignId={campaignId}
                    section={s}
                    number={order ? sectionNumber(order, i) : null}
                    active={active?.sectionId === s.id ? active : null}
                    ops={ops}
                />
            ))}
            <HudButton
                type="button"
                className="toggle sans sb-add"
                style={{ marginTop: 40 }}
                onClick={on.add}
            >
                {t('addSection')}
            </HudButton>
        </main>
    );
}
