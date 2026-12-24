'use client';

import type { MouseEvent } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';
import { Redo2, Undo2 } from 'lucide-react';

import { CalloutTools } from './toolbar/CalloutTools';
import { InsertTools } from './toolbar/InsertTools';
import { SpeechTools, TextTools } from './toolbar/TextTools';
import { ToolSeparator } from './toolbar/ToolSeparator';
import { useToolbar } from './toolbar/useToolbar';

import { HudToolTile } from '@/components/hud';

// keeps the caret and the selection in the cell, disabled tiles included
const keepSelection = (e: MouseEvent) => {
    if ((e.target as Element).closest('.hud-tool-cell, span[tabindex]'))
        e.preventDefault();
};

export function ScenarioToolbar({
    editor,
    onAcquaintance,
}: {
    editor: Editor | null;
    onAcquaintance?: () => void;
}) {
    const t = useTranslations('scenario.toolbar');

    const toolbar = useToolbar(editor);

    const { state, off, run, hotkey } = toolbar;

    return (
        <div
            className="sb-toolbar sb-etool"
            role="toolbar"
            aria-label={t('formatting')}
            onMouseDown={keepSelection}
        >
            <TextTools toolbar={toolbar} />
            <ToolSeparator />
            <SpeechTools toolbar={toolbar} />
            <CalloutTools editor={editor} toolbar={toolbar} />
            <ToolSeparator />
            <InsertTools toolbar={toolbar} onAcquaintance={onAcquaintance} />
            <ToolSeparator />
            <HudToolTile
                variant="compact"
                label={{ name: t('undo'), hotkey: hotkey('Mod-z') }}
                icon={Undo2}
                state={{ disabled: off || !state?.canUndo }}
                onClick={() => run((e) => e.chain().focus().undo().run())}
            />
            <HudToolTile
                variant="compact"
                label={{ name: t('redo'), hotkey: hotkey('Mod-Shift-z') }}
                icon={Redo2}
                state={{ disabled: off || !state?.canRedo }}
                onClick={() => run((e) => e.chain().focus().redo().run())}
            />
        </div>
    );
}
