'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { CompactEditor } from './shell/CompactEditor';
import { EditorBottom } from './shell/EditorBottom';
import { EditorMiddle } from './shell/EditorMiddle';
import { EditorLeft, EditorRight } from './shell/EditorSides';
import { EditorTopBar } from './shell/EditorTopBar';
import { RefusalSaid } from './shell/RefusalSaid';
import type { BlockPreviewOf } from './stage/StageBlocks';
import { refusalText } from './refusal-text';

import '@/components/hud/hud.css';
import '@/components/hud/tool/hud-tool.css';
import './editor.css';
import './editor-panels.css';
import { HUD_SURFACE } from '@/components/hud';
import { HudPortalClassProvider } from '@/components/ui/portal-class';
import {
    type LayoutEditorOf,
    useEditorShortcuts,
    useStageBackdrop,
    useStageView,
} from '@/lib/hooks/battle-interface';
import { useIsCompact } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import {
    baseOf,
    type HudKey,
    keyName,
} from '@/lib/utils/common/hud-layout';

export function LayoutEditorPage<Id extends string>({
    campaignId,
    editor,
    text,
    preview,
    extras = {},
}: {
    campaignId: string;
    editor: LayoutEditorOf<Id>;
    text: {
        title: string;
        warnOff: string;
        nameOf(id: Id): string;
        describe(id: Id): string;
    };
    preview: BlockPreviewOf<Id>;
    extras?: {
        notice?: ReactNode;
        /** more controls of one block in its properties */
        blocks?: Partial<Record<Id, ReactNode>>;
        /** what stays editable on a small screen */
        compact?: ReactNode;
    };
}) {
    const { title, warnOff } = text;

    const t = useTranslations('battleInterface');

    const te = useTranslations('interfaceEditor');

    const compact = useIsCompact();

    const { def, notice } = editor;

    /** copies are named after their originals */
    const nameOf = (key: HudKey<Id>) =>
        keyName<Id>(key, text.nameOf, (name) => t('copyName', { name }));

    const refusal = notice && refusalText(te, notice.refusal, nameOf);

    const stage = useStageView();

    const backdrop = useStageBackdrop(campaignId, def.backdrop);

    useEditorShortcuts(editor, !compact && !stage.preview);

    if (compact) {
        return (
            <CompactEditor
                campaignId={campaignId}
                editor={editor}
                title={title}
            >
                {extras.notice}
                {extras.compact}
            </CompactEditor>
        );
    }

    const editing = !stage.preview;

    return (
        <div
            className={cn(HUD_SURFACE, 'hud-page ie-shell')}
            data-preview={editing ? undefined : ''}
        >
            <HudPortalClassProvider value={HUD_SURFACE}>
                {editing && (
                    <EditorTopBar
                        campaignId={campaignId}
                        title={title}
                        editor={editor}
                        onPreview={() => stage.setPreview(true)}
                    />
                )}
                {editing && (
                    <EditorLeft
                        editor={editor}
                        nameOf={nameOf}
                        warnOffText={warnOff}
                        backdrop={backdrop}
                    />
                )}
                <EditorMiddle
                    campaignId={campaignId}
                    editor={editor}
                    stage={stage}
                    backdrop={backdrop.url}
                    preview={preview}
                    text={{ nameOf, refusal }}
                    notice={extras.notice}
                />
                {editing && (
                    <EditorRight
                        editor={editor}
                        text={{
                            nameOf,
                            describe: (key) => text.describe(baseOf<Id>(key)),
                        }}
                        refusal={refusal}
                        extra={extras.blocks}
                    />
                )}
                <EditorBottom
                    editor={editor}
                    nameOf={nameOf}
                    stage={stage}
                />
                <RefusalSaid text={refusal} at={notice?.at} />
            </HudPortalClassProvider>
        </div>
    );
}
