'use client';

import {
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { Brush, Layers, Palette, Save } from 'lucide-react';

import { BrushOptions } from './BrushOptions';
import { MaterialPalette } from './MaterialPalette';
import type { TerrainEditorMount, WithEditorApi } from './mount';
import { NoWebgl } from './NoWebgl';
import { PanelSection } from './PanelSection';
import { TerrainCanvas } from './TerrainCanvas';
import { CORE_TOOL_ICONS, TerrainToolbar, type ToolbarTool } from './TerrainToolbar';

import { Button } from '@/components/ui/button';
import { FullscreenOverlay } from '@/components/ui/fullscreen-overlay';
import { useConfirm } from '@/lib/hooks/common';
import {
    MAX_TERRAIN_MATERIALS,
    type TerrainPoint,
    useEditorKeys,
    useTerrainBake,
    useTerrainEditor,
    useTerrainSave,
    useTerrainViewport,
} from '@/lib/hooks/terrain';
import { useTranslator } from '@/lib/i18n/use-translator';
import { createTerrainAssetCache, loadTerrainAssets } from '@/lib/utils/canvas/terrain/assets';
import { createTerrainRenderer, type TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import { cellCoverage } from '@/lib/utils/terrain/mask/coverage';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { Viewport } from '@/lib/utils/terrain/viewport';
import type {
    TerrainMode,
    TerrainOwnerRef,
    TerrainScene,
} from '@/types/terrain';

export type { TerrainEditorMount, TerrainSaveContext } from './mount';

const MASK_LONGEST_EDGE = 1024;

const SIZE_STEP = 1.2;

const CORE_TOOLS = ['material', 'stamp', 'eraser'] as const;

const HOTKEYS = { material: 'B', stamp: 'S', eraser: 'E' } as const;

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

    const rendererRef = useRef<TerrainRenderer | null>(null);

    const assets = useRef(createTerrainAssetCache());

    const ownerRef = useRef(owner ?? null);

    const viewRef = useRef<Viewport | null>(null);

    const drawing = useRef(false);

    const [renderer, setRenderer] = useState<TerrainRenderer | null>(null);

    const [noWebgl, setNoWebgl] = useState(false);

    const [saveError, setSaveError] = useState(false);

    const [masks] = useState(() => {
        if (initialMasks) return initialMasks;

        const { w, h } = defaultMaskSize(mode, initialScene.size);

        return createMaskSet(w, h, Math.max(1, Math.ceil(initialScene.materials.length / 4)));
    });

    const drawView = useCallback((view: Viewport) => {
        viewRef.current = view;
        rendererRef.current?.draw(view);
    }, []);

    const redraw = useCallback(
        (scene: TerrainScene, dirty?: DirtyRect | null, full = true) => {
            const renderer = rendererRef.current;

            if (!renderer) return;

            if (full) renderer.setScene(scene, new Map());

            renderer.uploadMasks(masks, dirty);
            renderer.draw(viewRef.current ?? { x: 0, y: 0, zoom: 1 });
        },
        [masks]
    );

    const editor = useTerrainEditor({
        scene: initialScene,
        masks,
        mode,
        extraTools: mount?.extraTools,
        onMasksChanged: (dirty) => redraw(initialScene, dirty, false),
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
        },
    };

    const { save, saving, conflict } = useTerrainSave(owner ?? null);

    const { bake, phase, retry } = useTerrainBake(owner ?? null);

    // Created in an effect so StrictMode's mount/unmount/mount re-creates it on the same canvas.
    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas) return;

        const cache = assets.current;

        const created = createTerrainRenderer(canvas);

        rendererRef.current = created;
        setRenderer(created);
        setNoWebgl(!created);

        return () => {
            created?.dispose();
            rendererRef.current = null;
            cache.textures.clear();
        };
    }, []);

    useEffect(() => {
        if (!renderer) return;

        let cancelled = false;

        void loadTerrainAssets(renderer, sceneDraft, assets.current, () => cancelled).then((done) => {
            if (done) redraw(sceneDraft);
        });

        return () => {
            cancelled = true;
        };
    }, [sceneDraft, renderer, redraw]);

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
            const key = e.key.toLowerCase();

            if (key === 'escape') {
                void requestClose();

                return true;
            }

            if ((e.metaKey || e.ctrlKey) && key === 'z') {
                e.preventDefault();

                if (e.shiftKey) editor.redo();
                else editor.undo();

                return true;
            }

            if (e.metaKey || e.ctrlKey || e.altKey) return false;

            const core = CORE_TOOLS.find((id) => HOTKEYS[id].toLowerCase() === key);

            const custom = mount?.extraTools?.find((def) => def.hotkey.toLowerCase() === key);

            const next = core ?? custom?.id;

            if (next) {
                setTool(next);

                return true;
            }

            if (key === '0') viewport.fit();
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
        ...CORE_TOOLS.map((id) => ({
            id,
            icon: CORE_TOOL_ICONS[id],
            hotkey: HOTKEYS[id],
            name: t(`tools.${id}.name`),
            hint: t(`tools.${id}.hint`),
        })),
        ...(mount?.extraTools ?? []).map((def) => ({
            id: def.id,
            icon: def.icon,
            hotkey: def.hotkey,
            name: tDynamic(def.labelKey),
        })),
    ];

    const status = saving
        ? t('editor.saving')
        : phase === 'baking'
          ? t('editor.baking')
          : phase === 'uploading'
            ? t('editor.uploading')
            : null;

    const { size } = sceneDraft;

    return createPortal(
        <FullscreenOverlay rootRef={rootRef} label={t('editor.title')} modal className="z-50 flex flex-col bg-hud-page">
            <header className="flex flex-wrap items-center gap-3 border-b border-hud-faint-deco bg-hud-panel px-3 py-2">
                <TerrainToolbar
                    tools={tools}
                    tool={tool}
                    onTool={setTool}
                    history={editor}
                    extras={withApi(mount?.toolbarExtras)}
                />
                <div className="ml-auto flex items-center gap-2">
                    {status && <span className="text-sm text-hud-muted">{status}</span>}
                    <Button variant="outline" onClick={() => void requestClose()} disabled={busy}>
                        {t('editor.cancel')}
                    </Button>
                    <Button onClick={handleSave} disabled={busy || !(editor.dirty || mount?.startDirty)}>
                        <Save aria-hidden />
                        {t('editor.save')}
                    </Button>
                </div>
            </header>
            {(conflict || saveError || phase === 'error') && (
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
            )}
            <div className="flex min-h-0 flex-1 gap-2 p-2">
                <aside className="flex w-72 shrink-0 flex-col gap-2 overflow-y-auto bg-hud-panel p-3">
                    {tool === 'material' && (
                        <PanelSection title={t('palette.materials')} icon={<Palette className="size-5" />} defaultOpen>
                            <MaterialPalette
                                mode={mode}
                                style={sceneDraft.style}
                                value={editor.material}
                                used={sceneDraft.materials}
                                limit={MAX_TERRAIN_MATERIALS - sceneDraft.fx.length}
                                onChange={editor.setMaterial}
                            />
                        </PanelSection>
                    )}
                    {mount?.panels && (
                        <PanelSection title={t('editor.panels')} icon={<Layers className="size-5" />} defaultOpen>
                            {withApi(mount.panels)}
                        </PanelSection>
                    )}
                    {CORE_TOOLS.some((id) => id === tool) && (
                        <PanelSection title={t('brush.title')} icon={<Brush className="size-5" />} defaultOpen>
                            <BrushOptions
                                brush={brush}
                                maxSize={size.w}
                                onChange={setBrush}
                                stamp={
                                    tool === 'stamp'
                                        ? {
                                              style: sceneDraft.style,
                                              type: editor.stampType,
                                              onType: editor.setStampType,
                                          }
                                        : undefined
                                }
                            />
                        </PanelSection>
                    )}
                </aside>
                <TerrainCanvas
                    canvasRef={canvasRef}
                    size={size}
                    pointer={pointer}
                    viewport={viewport}
                    cursor={
                        CORE_TOOLS.some((id) => id === tool)
                            ? { size: brush.size, dashed: tool === 'eraser' }
                            : null
                    }
                    overlay={mount?.overlay?.(editor.api, { size })}
                />
            </div>
        </FullscreenOverlay>,
        document.body
    );
}
