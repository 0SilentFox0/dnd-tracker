'use client';

import { type ReactNode, useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { ArrowLeft, Redo2, Undo2, X } from 'lucide-react';

import { PropertiesPanel } from './properties/PropertiesPanel';
import { BackdropCard } from './shell/BackdropCard';
import { EditorFooter, PlayerEyesSwitch } from './shell/EditorFooter';
import { EditorTopBar } from './shell/EditorTopBar';
import { LayersPanel } from './shell/LayersPanel';
import { HudStage } from './stage/HudStage';
import type { BlockPreviewOf } from './stage/StageBlocks';
import { refusalText } from './refusal-text';
import { RefusalBubble } from './RefusalBubble';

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
    useEditorShortcuts,
    useShortcutLabels,
    useStageBackdrop,
    useStageView,
} from '@/lib/hooks/battle-interface';
import { useIsCompact } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import {
    baseOf,
    type HudKey,
    type HudViewer,
    keyName,
} from '@/lib/utils/common/hud-layout';
import type { UiScreen } from '@/types/battle/interface';

const TABS: Record<UiScreen, string> = {
    battle: 'dm/interface',
    world: 'dm/world/interface',
};

const PANEL = cn(
    HUD_FRAME_PANEL,
    'p-4 max-[1599px]:p-3 [@media(max-height:800px)]:p-3'
);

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

    const compact = useIsCompact();

    const { edit, save, draft, def, view, notice } = editor;

    /** copies are named after their originals */
    const nameOf = (key: HudKey<Id>) =>
        keyName<Id>(key, text.nameOf, (name) => t('copyName', { name }));

    const refusal = notice && refusalText(t, notice.refusal, nameOf);

    const at = notice?.at;

    const keys = useShortcutLabels();

    /** the message after a full reset, while there is still a reset to take back */
    const [resetSaid, setResetSaid] = useState(false);

    const resetShown = resetSaid && draft.standard && edit.canUndo;

    /** who was looking before «through the player's eyes» */
    const [eyesFrom, setEyesFrom] = useState<HudViewer | null>(null);

    const stage = useStageView(() => {
        if (!eyesFrom) return;

        view.setViewer(eyesFrom);
        setEyesFrom(null);
    });

    const backdrop = useStageBackdrop(campaignId, def.backdrop);

    useEditorShortcuts(editor, !compact && !stage.preview);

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
                                aria-label={t('editor.undo')}
                                title={`${t('editor.undo')} (${keys.undo})`}
                                disabled={!edit.canUndo}
                                onClick={edit.undo}
                            >
                                <Undo2 className="size-4" aria-hidden />
                            </HudIconButton>
                            <HudIconButton
                                aria-label={t('editor.redo')}
                                title={`${t('editor.redo')} (${keys.redo})`}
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
                    <div className="ie-head">
                        <EditorTopBar
                            campaignId={campaignId}
                            title={title}
                            editor={editor}
                            stage={stage}
                        />
                        {extras.notice && (
                            <div className="ie-notes">{extras.notice}</div>
                        )}
                    </div>
                )}
                {editing && (
                    <aside
                        aria-label={t('editor.layers')}
                        className={cn('ie-left', PANEL)}
                    >
                        <LayersPanel
                            editor={editor}
                            nameOf={nameOf}
                            warnOffText={warnOff}
                        />
                        <BackdropCard backdrop={backdrop} />
                    </aside>
                )}
                <div className="ie-center">
                    <HudStage
                        editor={editor}
                        nameOf={nameOf}
                        preview={preview}
                        show={stage}
                        backdrop={backdrop.url}
                        refusal={at === 'block' ? refusal : null}
                    />
                </div>
                {editing && (
                    <aside className={cn('ie-right', PANEL)}>
                        <PropertiesPanel
                            editor={editor}
                            text={{
                                nameOf,
                                describe: (key) =>
                                    text.describe(baseOf<Id>(key)),
                            }}
                            error={
                                refusal && (at === 'w' || at === 'h')
                                    ? { side: at, text: refusal }
                                    : null
                            }
                            extra={extras.blocks}
                        />
                    </aside>
                )}
                {editing ? (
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
                ) : (
                    <div className="ie-exit">
                        {eyesFrom ? (
                            <PlayerEyesSwitch {...eyes} thin />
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
                {resetShown && (
                    <div
                        role="status"
                        className="ds-panel fixed bottom-24 left-1/2 z-40 flex -translate-x-1/2 items-center gap-3 border border-hud-accent px-3 py-2 text-sm text-hud-ink"
                    >
                        {t('editor.resetDone')}
                        <Button
                            size="sm"
                            onClick={() => {
                                edit.undo();
                                setResetSaid(false);
                            }}
                        >
                            {t('editor.undoReset')}
                        </Button>
                        <HudIconButton
                            title={t('editor.dismiss')}
                            onClick={() => setResetSaid(false)}
                        >
                            <X className="size-4" aria-hidden />
                        </HudIconButton>
                    </div>
                )}
                {/* the one place a refusal is announced; the bubbles are only seen */}
                <p
                    data-testid="said"
                    role="status"
                    aria-live="polite"
                    className="sr-only"
                >
                    {refusal}
                </p>
                {refusal && typeof at === 'object' && (
                    <RefusalBubble
                        text={refusal}
                        className="fixed"
                        style={{ left: at.x + 14, top: at.y + 18 }}
                    />
                )}
            </HudPortalClassProvider>
        </div>
    );
}
