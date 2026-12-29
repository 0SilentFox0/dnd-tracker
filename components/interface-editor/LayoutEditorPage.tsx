'use client';

import { type ReactNode, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Redo2, Undo2, X } from 'lucide-react';

import { EditorFooter, PlayerEyesSwitch } from './shell/EditorFooter';
import { EditorTopBar } from './shell/EditorTopBar';
import { HudStage } from './stage/HudStage';
import type { BlockPreviewOf } from './stage/StageBlocks';
import { BlockList } from './BlockList';
import { BlockPanel } from './BlockPanel';
import { StageNotes } from './StageNotes';

import '@/components/hud/hud.css';
import '@/components/hud/tool/hud-tool.css';
import './editor.css';
import { HUD_FRAME_PANEL, HUD_SURFACE, HudIconButton } from '@/components/hud';
import { HudChipTabs, HudPage, HudPageHeader } from '@/components/hud/page';
import { Button, buttonVariants } from '@/components/ui/button';
import { HudPortalClassProvider } from '@/components/ui/portal-class';
import { SaveButton } from '@/components/ui/save-button';
import {
    type LayoutEditorOf,
    useStageBackdrop,
    useStageView,
} from '@/lib/hooks/battle-interface';
import { useIsCompact } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import type { HudViewer } from '@/lib/utils/common/hud-layout';
import type { UiScreen } from '@/types/battle/interface';

const TABS: Record<UiScreen, string> = {
    battle: 'dm/interface',
    world: 'dm/world/interface',
};

const PANEL = cn(HUD_FRAME_PANEL, 'p-4');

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
        /** more panels in the right column */
        aside?: ReactNode;
        /** what stays editable on a small screen */
        compact?: ReactNode;
    };
}) {
    const { title, warnOff, nameOf } = text;

    const t = useTranslations('battleInterface');

    const compact = useIsCompact();

    const { edit, save, draft, def, view } = editor;

    /** who was looking before «through the player's eyes» */
    const [eyesFrom, setEyesFrom] = useState<HudViewer | null>(null);

    const stage = useStageView(() => {
        if (!eyesFrom) return;

        view.setViewer(eyesFrom);
        setEyesFrom(null);
    });

    const backdrop = useStageBackdrop(campaignId);

    const eyes = {
        checked: !!eyesFrom,
        onCheckedChange: (on: boolean) => {
            if (on) {
                setEyesFrom(view.viewer);
                view.setViewer('player');
            }

            stage.setPreview(on);
        },
    };

    if (compact) {
        return (
            <HudPage width="narrow">
                <Link
                    href={`/campaigns/${campaignId}/dm/rules`}
                    className={buttonVariants({ variant: 'ghost', size: 'sm' })}
                >
                    <ArrowLeft aria-hidden />
                    {t('editor.exit')}
                </Link>
                <HudPageHeader
                    title={title}
                    subtitle={t('editor.desktopOnly')}
                    actions={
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
                    }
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
                {extras.compact}
            </HudPage>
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
                        stage={stage}
                    />
                )}
                {editing && (
                    <div className="ie-notes space-y-1">
                        {draft.standard && (
                            <p className="text-sm text-hud-muted">
                                {t('editor.gridNote')}
                            </p>
                        )}
                        {extras.notice}
                    </div>
                )}
                {editing && (
                    <aside
                        aria-label={t('editor.blockList')}
                        className={cn('ie-left', PANEL)}
                    >
                        <BlockList
                            editor={editor}
                            nameOf={nameOf}
                            warnOffText={warnOff}
                        />
                        {/* the background card goes to the bottom of this column */}
                    </aside>
                )}
                <div className="ie-center">
                    <HudStage
                        editor={editor}
                        nameOf={nameOf}
                        preview={preview}
                        show={stage}
                        backdrop={backdrop.url}
                    />
                </div>
                {editing && (
                    <aside className={cn('ie-right', PANEL)}>
                        <BlockPanel editor={editor} nameOf={nameOf} />
                        <StageNotes editor={editor} nameOf={nameOf} />
                        {extras.aside}
                    </aside>
                )}
                {editing ? (
                    <EditorFooter
                        reset={{
                            disabled: draft.standard,
                            run: () => edit.preset('standard'),
                        }}
                        eyes={eyes}
                    />
                ) : (
                    <div className="ie-exit">
                        {eyesFrom ? (
                            <PlayerEyesSwitch {...eyes} />
                        ) : (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={() => stage.setPreview(false)}
                            >
                                <X aria-hidden />
                                {t('editor.exitPreview')}
                            </Button>
                        )}
                    </div>
                )}
            </HudPortalClassProvider>
        </div>
    );
}
