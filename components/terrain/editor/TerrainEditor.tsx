'use client';

import {
    type PointerEvent,
    type ReactNode,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';

import { BrushOptions } from './BrushOptions';
import { MaterialPalette } from './MaterialPalette';
import { NoWebgl } from './NoWebgl';
import { CORE_TOOL_ICONS, TerrainToolbar, type ToolbarTool } from './TerrainToolbar';

import { Button } from '@/components/ui/button';
import { FullscreenOverlay } from '@/components/ui/fullscreen-overlay';
import { getMaterial } from '@/lib/constants/terrain';
import { stampImage } from '@/lib/constants/terrain/stamps';
import {
    MAX_TERRAIN_MATERIALS,
    type TerrainEditorApi,
    type TerrainToolDef,
    useTerrainBake,
    useTerrainEditor,
    useTerrainSave,
} from '@/lib/hooks/terrain';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { createTerrainRenderer, type TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { loadRoofImages } from '@/lib/utils/canvas/terrain/roof-images';
import { loadImage } from '@/lib/utils/common/image-decode';
import { createRetryingLoader } from '@/lib/utils/common/retrying-loader';
import { buildingInstances } from '@/lib/utils/terrain/buildings/render-data';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import { cellCoverage } from '@/lib/utils/terrain/mask/coverage';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import type {
    TerrainArtRecord,
    TerrainMode,
    TerrainOwnerRef,
    TerrainScene,
} from '@/types/terrain';

const MASK_LONGEST_EDGE = 1024;

const MAX_CANVAS_PX = 2048;

const SIZE_STEP = 1.2;

const CORE_TOOLS = ['material', 'stamp', 'eraser'] as const;

const HOTKEYS = { material: 'B', stamp: 'S', eraser: 'E' } as const;

export interface TerrainSaveContext {
    scene: TerrainScene;
    masks: MaskSet;
    /** Per-cell material coverage for battle scenes, otherwise null. */
    coverage: Float32Array | null;
}

type WithEditorApi = ReactNode | ((api: TerrainEditorApi) => ReactNode);

/**
 * Extension surface for modes (world, location, battle, buildings); modes never patch the core.
 * - `extraTools[].onPointer(phase, point, api)`, `panels` and `toolbarExtras` (node or render
 *   function) get the editor API: fresh `scene`, `maskSet`, active `tool`, and `updateScene`
 *   (records an undo step unless `undoable: false`).
 * - `battleSave` runs at save time with the current scene, masks and coverage; it must build its
 *   input from a fresh map version (the bake bumps `mapVersion`; query refetch is automatic).
 * - `overlay(api, view)` draws over the canvas (absolutely positioned, same box, `pointer-events: none`,
 *   re-rendered with the editor); `view.size` is the scene size, so an `<svg viewBox>` in scene units lines up.
 * - `startDirty` enables Save before any edit (a generated scene that was never saved).
 * - `ensureOwner` creates the map on first save when the editor opens without `owner`.
 * - `onSaved` fires after each successful save, before the bake; `onClose` only after the bake.
 */
export interface TerrainEditorMount {
    toolbarExtras?: WithEditorApi;
    panels?: WithEditorApi;
    overlay?: (api: TerrainEditorApi, view: { size: { w: number; h: number } }) => ReactNode;
    extraTools?: TerrainToolDef[];
    battleSave?: (input: TerrainSaveContext) => BattleMapSaveInput | undefined | Promise<BattleMapSaveInput | undefined>;
    ensureOwner?: () => Promise<TerrainOwnerRef>;
    startDirty?: boolean;
    onSaved?: (record: TerrainArtRecord) => void;
}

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

const isTyping = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));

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

    const canvasRef = useRef<HTMLCanvasElement>(null);

    const rendererRef = useRef<TerrainRenderer | null>(null);

    const textureLoader = useRef(createRetryingLoader<TexImageSource>(loadImage));

    const uploadedTextures = useRef(new Set<string>());

    const stampImages = useRef(new Map<string, TexImageSource>());

    const roofImages = useRef(new Map<string, TexImageSource>());

    const ownerRef = useRef(owner ?? null);

    const [renderer, setRenderer] = useState<TerrainRenderer | null>(null);

    const [noWebgl, setNoWebgl] = useState(false);

    const [saveError, setSaveError] = useState(false);

    const [masks] = useState(() => {
        if (initialMasks) return initialMasks;

        const { w, h } = defaultMaskSize(mode, initialScene.size);

        return createMaskSet(w, h, Math.max(1, Math.ceil(initialScene.materials.length / 4)));
    });

    const redraw = useCallback(
        (scene: TerrainScene, dirty?: DirtyRect | null, full = true) => {
            const renderer = rendererRef.current;

            if (!renderer) return;

            if (full) renderer.setScene(scene, new Map());

            renderer.uploadMasks(masks, dirty);
            renderer.draw({ x: 0, y: 0, zoom: (canvasRef.current?.width ?? 1) / scene.size.w });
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

    const { save, saving, conflict } = useTerrainSave(owner ?? null);

    const { bake, phase, retry } = useTerrainBake(owner ?? null);

    // Created in an effect so StrictMode's mount/unmount/mount re-creates it on the same canvas.
    useEffect(() => {
        const canvas = canvasRef.current;

        if (!canvas) return;

        const uploaded = uploadedTextures.current;

        const created = createTerrainRenderer(canvas);

        rendererRef.current = created;
        setRenderer(created);
        setNoWebgl(!created);

        return () => {
            created?.dispose();
            rendererRef.current = null;
            uploaded.clear();
        };
    }, []);

    useEffect(() => {
        if (!renderer) return;

        let cancelled = false;

        void (async () => {
            const keys = new Set(
                [sceneDraft.base, ...sceneDraft.materials].map(
                    (id) => getMaterial(id).look[sceneDraft.style].texture
                )
            );

            const fresh = [...keys].filter((key) => !uploadedTextures.current.has(key));

            const loaded = new Map<string, TexImageSource>();

            await Promise.all(
                fresh.map(async (key) => {
                    // a missing texture keeps the flat fallback and is retried with backoff
                    const image = await textureLoader.current.get(key);

                    if (image) loaded.set(key, image);
                })
            );

            if (cancelled) return;

            renderer.setScene(sceneDraft, loaded);

            for (const key of loaded.keys()) uploadedTextures.current.add(key);

            const names = new Set(
                sceneDraft.stamps.flatMap((s) => stampImage(sceneDraft.style, s)?.file ?? [])
            );

            await Promise.all(
                [...names]
                    .filter((name) => !stampImages.current.has(name))
                    .map(async (name) => {
                        try {
                            stampImages.current.set(name, await loadImage(name));
                        } catch {
                            // skipped stamps simply do not render
                        }
                    })
            );

            if (cancelled) return;

            await loadRoofImages(sceneDraft, roofImages.current, (key) => textureLoader.current.get(key));

            if (cancelled) return;

            renderer.setStamps(sceneDraft.stamps, stampImages.current);
            renderer.setBuildings(
                buildingInstances(sceneDraft.buildings ?? [], sceneDraft.style),
                roofImages.current
            );
            redraw(sceneDraft);
        })();

        return () => {
            cancelled = true;
        };
    }, [sceneDraft, renderer, redraw]);

    const { tool, setTool, brush, setBrush } = editor;

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (isTyping(e.target)) return;

            const key = e.key.toLowerCase();

            if ((e.metaKey || e.ctrlKey) && key === 'z') {
                e.preventDefault();

                if (e.shiftKey) editor.redo();
                else editor.undo();

                return;
            }

            if (e.metaKey || e.ctrlKey || e.altKey) return;

            const core = CORE_TOOLS.find((id) => HOTKEYS[id].toLowerCase() === key);

            const custom = mount?.extraTools?.find((def) => def.hotkey.toLowerCase() === key);

            const next = core ?? custom?.id;

            if (next) {
                setTool(next);

                return;
            }

            if (key === '[') setBrush({ size: brush.size / SIZE_STEP });

            if (key === ']') setBrush({ size: brush.size * SIZE_STEP });
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    });

    const pointAt = (e: PointerEvent<HTMLCanvasElement>) => {
        const rect = e.currentTarget.getBoundingClientRect();

        return {
            x: ((e.clientX - rect.left) / (rect.width || 1)) * sceneDraft.size.w,
            y: ((e.clientY - rect.top) / (rect.height || 1)) * sceneDraft.size.h,
        };
    };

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

            if (renderer && (await bake(record, renderer, editor.maskSet, resolved))) onClose();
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

    const busy = saving || phase === 'baking' || phase === 'uploading';

    const status = saving
        ? t('editor.saving')
        : phase === 'baking'
          ? t('editor.baking')
          : phase === 'uploading'
            ? t('editor.uploading')
            : null;

    const { size } = sceneDraft;

    const canvasW = Math.min(size.w, MAX_CANVAS_PX);

    return createPortal(
        <FullscreenOverlay label={t('editor.title')} modal className="z-50 flex flex-col bg-hud-bg">
            <header className="flex flex-wrap items-center gap-3 border-b border-hud-faint-deco px-3 py-2">
                <TerrainToolbar
                    tools={tools}
                    tool={tool}
                    onTool={setTool}
                    history={editor}
                    extras={withApi(mount?.toolbarExtras)}
                />
                <div className="ml-auto flex items-center gap-2">
                    {status && <span className="text-sm text-hud-muted">{status}</span>}
                    <Button variant="ghost" onClick={onClose} disabled={busy}>
                        {t('editor.cancel')}
                    </Button>
                    <Button onClick={handleSave} disabled={busy || !(editor.dirty || mount?.startDirty)}>
                        {t('editor.save')}
                    </Button>
                </div>
            </header>
            {(conflict || saveError || phase === 'error') && (
                <div role="alert" className="flex items-center gap-3 px-3 py-2 text-sm text-hud-crimson-fg">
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
                        <Button size="sm" variant="outline" onClick={() => void retry().then((ok) => ok && onClose())}>
                            {t('editor.retryBake')}
                        </Button>
                    )}
                </div>
            )}
            <div className="flex min-h-0 flex-1">
                <aside className="flex w-56 shrink-0 flex-col gap-4 overflow-y-auto p-3">
                    {tool === 'material' && (
                        <MaterialPalette
                            mode={mode}
                            style={sceneDraft.style}
                            value={editor.material}
                            used={sceneDraft.materials}
                            limit={MAX_TERRAIN_MATERIALS - sceneDraft.fx.length}
                            onChange={editor.setMaterial}
                        />
                    )}
                    {CORE_TOOLS.some((id) => id === tool) && (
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
                    )}
                </aside>
                <div className="flex min-w-0 flex-1 items-center justify-center overflow-hidden p-3">
                    <div
                        className="relative max-h-full max-w-full"
                        style={{ aspectRatio: `${size.w} / ${size.h}` }}
                    >
                        <canvas
                            ref={canvasRef}
                            width={canvasW}
                            height={Math.round((canvasW * size.h) / size.w)}
                            className="block h-full w-full cursor-crosshair touch-none"
                            style={{ aspectRatio: `${size.w} / ${size.h}` }}
                            onPointerDown={(e) => {
                                e.currentTarget.setPointerCapture?.(e.pointerId);
                                editor.pointer.down(pointAt(e));
                            }}
                            onPointerMove={(e) => {
                                if (e.buttons) editor.pointer.move(pointAt(e));
                            }}
                            onPointerUp={(e) => editor.pointer.up(pointAt(e))}
                            onPointerCancel={(e) => editor.pointer.up(pointAt(e))}
                        />
                        {mount?.overlay && (
                            <div data-terrain-overlay className="pointer-events-none absolute inset-0">
                                {mount.overlay(editor.api, { size })}
                            </div>
                        )}
                    </div>
                </div>
                {mount?.panels && (
                    <aside className="w-72 shrink-0 overflow-y-auto p-3">{withApi(mount.panels)}</aside>
                )}
            </div>
        </FullscreenOverlay>,
        document.body
    );
}
