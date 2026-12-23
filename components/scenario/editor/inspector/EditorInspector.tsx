'use client';

import type { ScenarioContent, ScenarioSection } from '@/types/scenario';

export type InspectorProps = {
    campaignId: string;
    /** The inspected section, `null` on a page without sections. */
    section: ScenarioSection | null;
    /** The focused row, only while it belongs to the inspected section. */
    rowId: string | null;
    draft: {
        content: ScenarioContent;
        setContent: (fn: (c: ScenarioContent) => ScenarioContent) => void;
    };
};

// placeholder until the inspector panels land
export function EditorInspector({ section, rowId }: InspectorProps) {
    return (
        <div
            className="sd-panel"
            data-testid="scenario-inspector"
            data-section={section?.id}
            data-row={rowId ?? undefined}
        >
            {section && (
                <div className="sd-ph">
                    <h2>{section.title}</h2>
                </div>
            )}
        </div>
    );
}
