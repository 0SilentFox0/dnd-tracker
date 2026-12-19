'use client';

import {
    useEffect,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Palette, Save } from 'lucide-react';

import { BrushOptions } from './BrushOptions';
import { HotkeyPopover } from './HotkeyPopover';
import { MapEditorShell } from './MapEditorShell';
import { MaterialPalette } from './MaterialPalette';
import type { TerrainEditorMount, WithEditorApi } from './mount';
import { NoWebgl } from './NoWebgl';
import { PaintEraseSwitch } from './PaintEraseSwitch';
import { TerrainCanvas } from './TerrainCanvas';
import { CORE_TOOL_GROUPS, CORE_TOOL_ICONS, TerrainToolbar, type ToolbarTool } from './TerrainToolbar';

import { Button } from '@/components/ui/button';
import { FullscreenOverlay } from '@/components/ui/fullscreen-overlay';
import { useConfirm } from '@/lib/hooks/common';
import {
    type CoreTerrainTool,
    MAX_TERRAIN_MATERIALS,
    type TerrainPoint,
    useEditorKeys,
    useMapEditorUi,
    useTerrainBake,
    useTerrainEditor,
    useTerrainRender,
    useTerrainSave,
    useTerrainViewport,
} from '@/lib/hooks/terrain';
import { useTranslator } from '@/lib/i18n/use-translator';
import { cellCoverage } from '@/lib/utils/terrain/mask/coverage';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import type {
    TerrainMode,
    TerrainOwnerRef,
    TerrainScene,
} from '@/types/terrain';

export type { TerrainEditorMount, TerrainSaveContext } from './mount';

const MASK_LONGEST_EDGE = 1024;

const SIZE_STEP = 1.2;

const CORE_TOOLS: readonly CoreTerrainTool[] = ['material', 'stamp', 'eraser'];

const HOTKEYS: Record<CoreTerrainTool, string> = { material: 'B', stamp: 'S', eraser: 'E' };

interface TerrainEditorProps {
    owner?: TerrainOwnerRef;
    mode: TerrainMode;
    initialScene: TerrainScene;
    initialMasks?: MaskSet;
    mount?: TerrainEditorMount;
    onClose(): void;
}

export function defaultMaskSize(mode: TerrainMode, size: { w: number; h: number }) {
    if (mode === 'battle') return { w: size.w, h: size.h };

    const k = Math.min(1, MASK_LONGEST_EDGE / Math.max(size.w, size.h));

    return { w: Math.max(1, Math.round(size.w * k)), h: Math.max(1, Math.round(size.h * k)) };
}

export function TerrainEditor({
    owner,
    mode,
    initialScene,
    initialMasks,
    mount,
    onClose,
}: TerrainEditorProps) {
    const t = useTranslations('terrain');

    const tDynamic = useTranslator('terrain');

    const confirm = useConfirm();

    const rootRef = useRef<HTMLDivElement>(null);

    const canvasRef = useRef<HTMLCanvasElement>(null);

    const ownerRef = useRef(owner ?? null);

    const drawing = useRef(false);

    const coreTools = mount?.coreTools ?? CORE_TOOLS;

    const hotkeys = { ...HOTKEYS, ...mount?.coreHotkeys };

    const [saveError, setSaveError] = useState(false);

    const [hotkeysOpen, setHotkeysOpen] = useState(false);

    const ui = useMapEditorUi();

    const [masks] = useState(() => {
        if (initialMasks) return initialMasks;

        const { w, h } = defaultMaskSize(mode, initialScene.size);

        return createMaskSet(w, h, Math.max(1, Math.ceil(initialScene.materials.length / 4)));
    });

    const { renderer, noWebgl, drawView, redraw, settle, syncScene } = useTerrainRender(
        canvasRef,
        masks
    );

    const editor = useTerrainEditor({
        scene: initialScene,
        masks,
        mode,
        extraTools: mount?.extraTools,
        initialTool:
            mount?.initialTool ??
            (coreTools.includes('material') ? 'material' : (coreTools[0] ?? mount?.extraTools?.[0]?.id)),
        stampTypes: mount?.stampTypes,
        onMasksChanged: (dirty) => redraw(initialScene, dirty, false),
        groundOf: (p) => renderer?.groundPoint(p) ?? p,
    });

    const { sceneDraft } = editor;

    const viewport = useTerrainViewport({
        canvasRef,
        scene: sceneDraft.size,
        onChange: drawView,
        strokeActive: () => drawing.current,
    });

    const pointer = {
        ...editor.pointer,
        down: (p: TerrainPoint) => {
            drawing.current = true;
            editor.pointer.down(p);
        },
        up: (p: TerrainPoint) => {
            drawing.current = false;
            editor.pointer.up(p);
            settle();
        },
    };

    const history = {
        canUndo: editor.canUndo,
        canRedo: editor.canRedo,
        undo: () => {
            editor.undo();
            settle();
        },
        redo: () => {
            editor.redo();
            settle();
        },
    };

    const { save, saving, conflict } = useTerrainSave(owner ?? null);

    const { bake, phase, retry } = useTerrainBake(owner ?? null);

    useEffect(() => syncScene(sceneDraft), [sceneDraft, syncScene]);

    const { tool, setTool, brush, setBrush } = editor;

    const busy = saving || phase === 'baking' || phase === 'uploading';

    const requestClose = async () => {
        if (busy) return;

        if (editor.dirty) {
            const ok = await confirm({
                title: t('editor.discard.title'),
                description: t('editor.discard.body'),
                confirmLabel: t('editor.discard.confirm'),
                destructive: true,
            });

            if (!ok) return;
        }

        onClose();
    };

    useEditorKeys({
        rootRef,
        handle: (e) => {
            if (mount?.onKey?.(e, editor.api)) return true;

            const key = e.key.toLowerCase();

            if (key === 'escape') {
                void requestClose();

                return true;
            }

            if ((e.metaKey || e.ctrlKey) && key === 'z') {
                e.preventDefault();

                if (e.shiftKey) history.redo();
                else history.undo();

                return true;
            }

            if (e.metaKey || e.ctrlKey || e.altKey) return false;

            const core = coreTools.find((id) => hotkeys[id].toLowerCase() === key);

            const custom = mount?.extraTools?.find((def) => def.hotkey.toLowerCase() === key);

            const next = core ?? custom?.id;

            if (next) {
                setTool(next);

                return true;
            }

            if (key === 'y' && mount?.stylePanel) ui.toggleStyle();
            else if (key === '?') setHotkeysOpen((v) => !v);
            else if (key === '0') viewport.fit();
            else if (key === '1') viewport.actual();
            else if (key === '[') setBrush({ size: brush.size / SIZE_STEP });
            else if (key === ']') setBrush({ size: brush.size * SIZE_STEP });
            else return false;

            return true;
        },
    });

    const resolveOwner = async () => {
        if (ownerRef.current) return ownerRef.current;

        const created = await mount?.ensureOwner?.();

        if (!created) throw new Error('terrain: editor has no owner to save to');

        ownerRef.current = created;

        return created;
    };

    const handleSave = async () => {
        setSaveError(false);

        try {
            const resolved = await resolveOwner();

            const { battle } = sceneDraft;

            const coverage = battle
                ? cellCoverage(
                      editor.maskSet,
                      sceneDraft.materials.length,
                      battle.cols,
                      battle.rows,
                      Math.max(1, Math.round(editor.maskSet.w / battle.cols))
                  )
                : null;

            const record = await save(
                {
                    scene: sceneDraft,
                    masks: editor.maskSet,
                    dirtyMasks: editor.dirtyMasks,
                    battleSave: await mount?.battleSave?.({
                        scene: sceneDraft,
                        masks: editor.maskSet,
                        coverage,
                    }),
                },
                resolved
            );

            mount?.onSaved?.(record);

            const baked = !!renderer && (await bake(record, renderer, editor.maskSet, resolved));

            viewport.refresh();

            if (baked) onClose();
        } catch {
            setSaveError(true);
        }
    };

    if (noWebgl) return <NoWebgl onClose={onClose} />;

    const withApi = (node: WithEditorApi) =>
        typeof node === 'function' ? node(editor.api) : node;

    const tools: ToolbarTool[] = [
        ...coreTools.map((id) => ({
            id,
            icon: CORE_TOOL_ICONS[id],
            hotkey: hotkeys[id],
            name: t(`tools.${id}.name`),
            hint: t(`tools.${id}.hint`),
            group: CORE_TOOL_GROUPS[id],
        })),
        ...(mount?.extraTools ?? []).map((def) => ({
            id: def.id,
            icon: def.icon,
            hotkey: def.hotkey,
            name: tDynamic(def.labelKey),
            hint: def.hintKey ? tDynamic(def.hintKey) : undefined,
            group: def.group,
        })),
    ];

    const activeTool = tools.find((entry) => entry.id === tool);

    const status = saving
        ? t('editor.saving')
        : phase === 'baking'
          ? t('editor.baking')
          : phase === 'uploading'
            ? t('editor.uploading')
            : null;

    const { size } = sceneDraft;

    const coreActive = coreTools.some((id) => id === tool);

    const hotkeyEntries = {
        tools: tools.map(({ hotkey, name }) => ({ keys: hotkey, label: name })),
        core: [
            { keys: 'Ctrl+Z', label: t('editor.undo') },
            { keys: 'Shift+Ctrl+Z', label: t('editor.redo') },
            ...(mount?.stylePanel ? [{ keys: 'Y', label: t('editor.style.button') }] : []),
            { keys: '[ ]', label: t('editor.hotkeys.size') },
            { keys: '0', label: t('editor.zoom.fit') },
            { keys: '1', label: t('editor.zoom.actual') },
            { keys: 'Esc', label: t('editor.cancel') },
        ],
    };

    return createPortal(
        <FullscreenOverlay rootRef={rootRef} label={t('editor.title')} modal className="z-50 flex flex-col bg-hud-page">
            <MapEditorShell
                layout={ui.layout}
                tools={{
                    open: ui.toolsOpen,
                    onOpenChange: ui.setToolsOpen,
                    labels: {
                        open: t('editor.toolsPanel.open'),
                        close: t('editor.close'),
                        expand: t('editor.toolsPanel.expand'),
                        collapse: t('editor.toolsPanel.collapse'),
                    },
                }}
                header={{
                    title: mount?.mapName ?? t('editor.title'),
                    modeLabel: t(`editor.modes.${mode}`),
                    closeLabel: t('editor.close'),
                    onClose: () => void requestClose(),
                    ribbon: (
                        <TerrainToolbar
                            tools={tools}
                            tool={tool}
                            onTool={setTool}
                            history={history}
                            extras={withApi(mount?.toolbarExtras)}
                        />
                    ),
                    actions: (
                        <>
                            {status && <span className="text-sm text-hud-muted">{status}</span>}
                            <HotkeyPopover
                                title={t('editor.hotkeys.title')}
                                open={hotkeysOpen}
                                onOpenChange={setHotkeysOpen}
                                {...hotkeyEntries}
                            />
                            {mount?.stylePanel && (
                                <Button
                                    variant="outline"
                                    aria-expanded={ui.styleOpen}
                                    onClick={ui.toggleStyle}
                                >
                                    <Palette aria-hidden />
                                    {t('editor.style.button')}
                                    <kbd className="rounded-sm border border-hud-faint-deco px-1 text-xs">Y</kbd>
                                </Button>
                            )}
                            <Button variant="outline" onClick={() => void requestClose()} disabled={busy}>
                                {t('editor.cancel')}
                            </Button>
                            <Button onClick={handleSave} disabled={busy || !(editor.dirty || mount?.startDirty)}>
                                <Save aria-hidden />
                                {t('editor.save')}
                            </Button>
                        </>
                    ),
                }}
                alert={
                    (conflict || saveError || phase === 'error') && (
                        <div role="alert" className="flex items-center gap-3 bg-hud-panel px-3 py-2 text-sm text-hud-crimson-fg">
                            <span>
                                {conflict
                                    ? t('errors.conflict')
                                    : phase === 'error'
                                      ? t('errors.bakeFailed')
                                      : t('errors.saveFailed')}
                            </span>
                            {conflict && (
                                <Button size="sm" variant="outline" onClick={() => window.location.reload()}>
                                    {t('editor.reload')}
                                </Button>
                            )}
                            {phase === 'error' && !conflict && (
                                <Button size="sm" variant="outline" onClick={() =>
                                        void retry().then((ok) => {
                                            viewport.refresh();

                                            if (ok) onClose();
                                        })
                                    }>
                                    {t('editor.retryBake')}
                                </Button>
                            )}
                        </div>
                    )
                }
                toolPanel={{
                    header: activeTool
                        ? { icon: activeTool.icon, name: activeTool.name, hotkey: activeTool.hotkey, hint: activeTool.hint }
                        : null,
                    body: (
                        <>
                            {tool === 'material' && coreTools.includes('material') && (
                                <PaintEraseSwitch erasing={editor.materialErase} onChange={editor.setMaterialErase} />
                            )}
                            {tool === 'material' && coreTools.includes('material') && (
                                <MaterialPalette
                                    mode={mode}
                                    style={sceneDraft.style}
                                    value={editor.material}
                                    used={sceneDraft.materials}
                                    limit={MAX_TERRAIN_MATERIALS - sceneDraft.fx.length}
                                    onChange={editor.setMaterial}
                                />
                            )}
                            {withApi(mount?.toolPanel)}
                            {coreActive && (
                                <BrushOptions
                                    brush={brush}
                                    maxSize={size.w}
                                    onChange={setBrush}
                                    stamp={
                                        tool === 'stamp'
                                            ? {
                                                  style: sceneDraft.style,
                                                  type: editor.stampType,
                                                  types: mount?.stampTypes,
                                                  onType: editor.setStampType,
                                              }
                                            : undefined
                                    }
                                />
                            )}
                        </>
                    ),
                }}
                style={
                    mount?.stylePanel
                        ? {
                              title: t('editor.style.button'),
                              subtitle: t('editor.style.subtitle'),
                              closeLabel: t('editor.close'),
                              open: ui.styleOpen,
                              inFlow: ui.wide,
                              onOpenChange: ui.setStyleOpen,
                              body: withApi(mount.stylePanel),
                          }
                        : undefined
                }
            >
                <TerrainCanvas
                    canvasRef={canvasRef}
                    size={size}
                    pointer={pointer}
                    viewport={viewport}
                    cursor={
                        coreActive
                            ? { size: brush.size, dashed: tool === 'eraser' || (tool === 'material' && editor.materialErase) }
                            : (mount?.extraTools?.find((def) => def.id === tool)?.cursor?.(editor.api) ?? null)
                    }
                    overlay={mount?.overlay?.(editor.api, { size, scale: viewport.cssScale })}
                />
            </MapEditorShell>
        </FullscreenOverlay>,
        document.body
    );
}
