'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Redo2, Undo2 } from 'lucide-react';

import { BlockList } from './BlockList';
import { BlockPanel } from './BlockPanel';
import { HudStage } from './HudStage';
import type { BlockPreviewOf } from './StageBlocks';
import { StageControls } from './StageControls';
import { StageNotes } from './StageNotes';

import { HudIconButton } from '@/components/hud';
import {
    HudChipTabs,
    HudPage,
    HudPageHeader,
    HudSplit,
} from '@/components/hud/page';
import { SaveButton } from '@/components/ui/save-button';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { useIsCompact } from '@/lib/hooks/common';
import type { UiScreen } from '@/types/battle/interface';

const TABS: Record<UiScreen, string> = {
    battle: 'dm/interface',
    world: 'dm/world/interface',
};

export function LayoutEditorPage<Id extends string>({
    campaignId,
    editor,
    text,
    preview,
    extras = {},
}: {
    campaignId: string;
    editor: LayoutEditorOf<Id>;
    text: { title: string; warnOff: string; nameOf(id: Id): string };
    preview: BlockPreviewOf<Id>;
    extras?: {
        notice?: ReactNode;
        /** more panels under the block list */
        aside?: ReactNode;
        /** what stays editable on a small screen */
        compact?: ReactNode;
    };
}) {
    const { title, warnOff, nameOf } = text;

    const t = useTranslations('battleInterface');

    const compact = useIsCompact();

    const { edit, save, draft, def } = editor;

    const actions = (
        <>
            <HudIconButton
                title={t('editor.undo')}
                disabled={!edit.canUndo}
                onClick={edit.undo}
            >
                <Undo2 className="size-4" aria-hidden />
            </HudIconButton>
            <HudIconButton
                title={t('editor.redo')}
                disabled={!edit.canRedo}
                onClick={edit.redo}
            >
                <Redo2 className="size-4" aria-hidden />
            </HudIconButton>
            <SaveButton
                status={save.pending ? 'saving' : 'idle'}
                dirty={save.dirty}
                label={t('editor.save')}
                onClick={() => void save.run()}
            />
        </>
    );

    return (
        <HudPage width={compact ? 'narrow' : 'wide'}>
            <HudPageHeader
                title={title}
                subtitle={
                    compact
                        ? t('editor.desktopOnly')
                        : draft.standard && t('editor.gridNote')
                }
                actions={actions}
            />
            <HudChipTabs
                ariaLabel={t('tabs.label')}
                items={(Object.keys(TABS) as UiScreen[]).map((key) => ({
                    key,
                    label: t(`tabs.${key}`),
                    href: `/campaigns/${campaignId}/${TABS[key]}`,
                    active: key === def.key,
                }))}
            />
            {extras.notice}
            {compact ? (
                extras.compact
            ) : (
                <HudSplit
                    aside={{
                        title: t('editor.blockList'),
                        width: 'md',
                        mobile: 'stack',
                        content: (
                            <div className="space-y-3">
                                <BlockPanel editor={editor} nameOf={nameOf} />
                                <BlockList
                                    editor={editor}
                                    nameOf={nameOf}
                                    warnOffText={warnOff}
                                />
                                {extras.aside}
                            </div>
                        ),
                    }}
                >
                    <div className="space-y-3">
                        <StageControls editor={editor} />
                        <HudStage
                            editor={editor}
                            nameOf={nameOf}
                            preview={preview}
                        />
                        <StageNotes editor={editor} nameOf={nameOf} />
                    </div>
                </HudSplit>
            )}
        </HudPage>
    );
}
