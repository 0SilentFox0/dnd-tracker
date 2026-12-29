'use client';

import { useState } from 'react';

import { EditorFooter } from './EditorFooter';
import { PreviewExit } from './PreviewExit';
import { ResetToast } from './ResetToast';

import type {
    LayoutEditorOf,
    useStageView,
} from '@/lib/hooks/battle-interface';
import type { HudKey } from '@/lib/utils/common/hud-layout';

/** The footer, or the exit row of preview, and the way back from a full reset */
export function EditorBottom<Id extends string>({
    editor,
    nameOf,
    stage,
}: {
    editor: LayoutEditorOf<Id>;
    nameOf(id: HudKey<Id>): string;
    stage: ReturnType<typeof useStageView>;
}) {
    const { edit, draft, view } = editor;

    /** the message after a full reset, while there is still a reset to take back */
    const [resetSaid, setResetSaid] = useState(false);

    const resetShown = resetSaid && draft.standard && edit.canUndo;

    /** the one control of who the editor shows the screen to */
    const eyes = {
        checked: view.viewer === 'player',
        onCheckedChange: (on: boolean) =>
            view.setViewer(on ? 'player' : 'dm'),
    };

    return (
        <>
            {stage.preview ? (
                <PreviewExit
                    eyes={eyes}
                    onExit={() => stage.setPreview(false)}
                />
            ) : (
                <EditorFooter
                    editor={editor}
                    nameOf={nameOf}
                    reset={{
                        disabled: draft.standard,
                        run: () => {
                            edit.preset('standard');
                            setResetSaid(true);
                        },
                    }}
                    eyes={eyes}
                />
            )}
            {resetShown && (
                <ResetToast
                    onUndo={edit.undo}
                    onDismiss={() => setResetSaid(false)}
                />
            )}
        </>
    );
}
