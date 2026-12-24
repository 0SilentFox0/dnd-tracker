'use client';

import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { CoreToolOptions } from './CoreToolOptions';
import { EditorActions } from './EditorActions';
import { EditorAlert } from './EditorAlert';
import { MapEditorShell } from './MapEditorShell';
import type { TerrainEditorMount, WithEditorApi } from './mount';
import { NoWebgl } from './NoWebgl';
import { TerrainCanvas } from './TerrainCanvas';
import { TerrainToolbar } from './TerrainToolbar';
import { useToolList } from './useToolList';

import { FullscreenOverlay } from '@/components/ui/fullscreen-overlay';
import { CORE_TOOLS, useMapEditorUi, useTerrainHotkeys, useTerrainWorkbench } from '@/lib/hooks/terrain';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainMode, TerrainOwnerRef, TerrainScene } from '@/types/terrain';

export type { TerrainEditorMount } from './mount';

interface TerrainEditorProps {
    owner?: TerrainOwnerRef;
    mode: TerrainMode;
    initialScene: TerrainScene;
    initialMasks?: MaskSet;
    mount?: TerrainEditorMount;
    onClose(): void;
}

export function TerrainEditor({ mount, ...props }: TerrainEditorProps) {
    const t = useTranslations('terrain.editor');

    const rootRef = useRef<HTMLDivElement>(null);

    const [hotkeysOpen, setHotkeysOpen] = useState(false);

    const ui = useMapEditorUi();

    const tools = useToolList(mount);

    const workbench = useTerrainWorkbench({ ...props, mount });

    const { editor, viewport, session, history, noWebgl, contextLost, requestClose } = workbench;

    useTerrainHotkeys({
        rootRef,
        workbench,
        tools,
        onKey: mount?.onKey,
        on: {
            help: () => setHotkeysOpen((v) => !v),
            style: mount?.stylePanel ? ui.toggleStyle : undefined,
        },
    });

    if (noWebgl) return <NoWebgl onClose={props.onClose} />;

    const { busy, conflict, saveError } = session;

    const { tool, brush } = editor;

    const { size } = editor.sceneDraft;

    const withApi = (node: WithEditorApi) => (typeof node === 'function' ? node(editor.api) : node);

    const close = () => void requestClose();

    const activeTool = tools.find((entry) => entry.id === tool);

    const coreActive = (mount?.coreTools ?? CORE_TOOLS).some((id) => id === tool);

    const bakeFailed = session.phase === 'error';

    const cursor = coreActive
        ? { size: brush.size, dashed: tool === 'eraser' || (tool === 'material' && editor.materialErase) }
        : (mount?.extraTools?.find((def) => def.id === tool)?.cursor?.(editor.api) ?? null);

    return createPortal(
        <FullscreenOverlay rootRef={rootRef} label={t('title')} modal className="z-50 flex flex-col bg-hud-page">
            <MapEditorShell
                layout={ui.layout}
                tools={{
                    open: ui.toolsOpen,
                    locked: busy,
                    onOpenChange: ui.setToolsOpen,
                    labels: {
                        open: t('toolsPanel.open'),
                        close: t('close'),
                        expand: t('toolsPanel.expand'),
                        collapse: t('toolsPanel.collapse'),
                    },
                }}
                header={{
                    title: mount?.mapName ?? t('title'),
                    modeLabel: t(`modes.${props.mode}`),
                    closeLabel: t('close'),
                    onClose: close,
                    ribbon: (
                        <TerrainToolbar
                            tools={tools}
                            tool={tool}
                            onTool={editor.setTool}
                            history={history}
                            extras={withApi(mount?.toolbarExtras)}
                        />
                    ),
                    actions: (
                        <EditorActions
                            session={session}
                            compact={ui.layout === 'phone'}
                            hotkeys={{ tools, open: hotkeysOpen, onOpenChange: setHotkeysOpen }}
                            style={mount?.stylePanel ? { open: ui.styleOpen, onToggle: ui.toggleStyle } : undefined}
                            onCancel={close}
                        />
                    ),
                }}
                alert={
                    !busy && (conflict || saveError || bakeFailed) && (
                        <EditorAlert
                            conflict={conflict}
                            bakeFailed={bakeFailed && !saveError}
                            onOverwrite={session.overwrite}
                            onRetryBake={session.retryBake}
                        />
                    )
                }
                toolPanel={{
                    header: activeTool ?? null,
                    body: (
                        <CoreToolOptions
                            editor={editor}
                            mode={props.mode}
                            core={coreActive}
                            stampTypes={mount?.stampTypes}
                        >
                            {withApi(mount?.toolPanel)}
                        </CoreToolOptions>
                    ),
                }}
                style={
                    mount?.stylePanel
                        ? {
                              title: t('style.button'),
                              subtitle: t('style.subtitle'),
                              closeLabel: t('close'),
                              open: ui.styleOpen,
                              inFlow: ui.wide,
                              onOpenChange: ui.setStyleOpen,
                              body: withApi(mount.stylePanel),
                          }
                        : undefined
                }
            >
                <TerrainCanvas
                    canvasRef={workbench.canvasRef}
                    size={size}
                    pointer={workbench.pointer}
                    viewport={viewport}
                    cover={contextLost ? 'contextLost' : workbench.loading ? 'loading' : undefined}
                    cursor={busy ? null : cursor}
                    overlay={mount?.overlay?.(editor.api, { size, scale: viewport.cssScale })}
                />
            </MapEditorShell>
        </FullscreenOverlay>,
        document.body
    );
}
