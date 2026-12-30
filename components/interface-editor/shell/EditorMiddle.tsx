'use client';

import type { ReactNode } from 'react';

import { HudStage } from '../stage/HudStage';
import type { BlockPreviewOf } from '../stage/StageBlocks';
import { ToolPanel } from './ToolPanel';

import type { LayoutEditorOf, useStageView } from '@/lib/hooks/battle-interface';
import type { HudKey } from '@/lib/utils/common/hud-layout';

/** The tool panel, the notes and the stage */
export function EditorMiddle<Id extends string>({
    campaignId,
    editor,
    stage,
    backdrop,
    preview,
    text: { nameOf, refusal },
    notice,
}: {
    campaignId: string;
    editor: LayoutEditorOf<Id>;
    stage: ReturnType<typeof useStageView>;
    backdrop: string;
    preview: BlockPreviewOf<Id>;
    text: { nameOf(id: HudKey<Id>): string; refusal?: string | null };
    notice?: ReactNode;
}) {
    const editing = !stage.preview;

    return (
        <div className="ie-mid">
            {editing && (
                <ToolPanel
                    campaignId={campaignId}
                    editor={editor}
                    stage={stage}
                />
            )}
            {editing && notice && <div className="ie-notes">{notice}</div>}
            <div className="ie-center">
                <HudStage
                    editor={editor}
                    nameOf={nameOf}
                    preview={preview}
                    show={stage}
                    backdrop={backdrop}
                    refusal={editor.notice?.at === 'block' ? refusal : null}
                />
            </div>
        </div>
    );
}
