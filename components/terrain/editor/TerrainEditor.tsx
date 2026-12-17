'use client';

import {
    type PointerEvent,
    type ReactNode,
    useCallback,
    useEffect,
    useRef,
    useState,
} from 'react';
import { useTranslations } from 'next-intl';

import { BrushOptions } from './BrushOptions';
import { MaterialPalette } from './MaterialPalette';
import { NoWebgl } from './NoWebgl';
import { CORE_TOOL_ICONS, TerrainToolbar, type ToolbarTool } from './TerrainToolbar';

import { Button } from '@/components/ui/button';
import { FullscreenOverlay } from '@/components/ui/fullscreen-overlay';
import { getMaterial } from '@/lib/constants/terrain';
import { stampVariants } from '@/lib/constants/terrain/stamps';
import {
    type TerrainToolDef,
    useTerrainBake,
    useTerrainEditor,
    useTerrainSave,
} from '@/lib/hooks/terrain';
import { useTranslator } from '@/lib/i18n/use-translator';
import type { BattleMapSaveInput } from '@/lib/schemas/battle-maps';
import { createTerrainRenderer, type TerrainRenderer } from '@/lib/utils/canvas/terrain/renderer';
import { loadImage } from '@/lib/utils/common/image-decode';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import { createMaskSet, type MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { TerrainMode, TerrainOwnerRef, TerrainScene } from '@/types/terrain';

const MASK_LONGEST_EDGE = 1024;

const MAX_CANVAS_PX = 2048;

const SIZE_STEP = 1.2;

const CORE_TOOLS = ['material', 'stamp', 'eraser'] as const;

const HOTKEYS = { material: 'B', stamp: 'S', eraser: 'E' } as const;

interface TerrainEditorProps {
    owner: TerrainOwnerRef;
    mode: TerrainMode;
    initialScene: TerrainScene;
    initialMasks?: MaskSet;
    mount?: {
        toolbarExtras?: ReactNode;
        panels?: ReactNode;
        extraTools?: TerrainToolDef[];
        battleSave?: () => BattleMapSaveInput | undefined;
    };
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

    const sentTextures = useRef(false);

    const stampImages = useRef(new Map<string, TexImageSource>());

    const [webgl, setWebgl] = useState<'pending' | 'ok' | 'none'>('pending');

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

    const { save, saving, conflict } = useTerrainSave(owner);

    const { bake, phase, retry } = useTerrainBake(owner);

    const attachCanvas = useCallback((canvas: HTMLCanvasElement | null) => {
        canvasRef.current = canvas;

        rendererRef.current?.dispose();

        const renderer = canvas && createTerrainRenderer(canvas);

        rendererRef.current = renderer;

        if (canvas) setWebgl(renderer ? 'ok' : 'none');
    }, []);

    useEffect(() => {
        const renderer = rendererRef.current;

        if (webgl !== 'ok' || !renderer) return;

        let cancelled = false;

        void (async () => {
            if (!sentTextures.current) {
                const keys = new Set(
                    [sceneDraft.base, ...sceneDraft.materials].map(
                        (id) => getMaterial(id).look[sceneDraft.style].texture
                    )
                );

                const loaded = new Map<string, TexImageSource>();

                await Promise.all(
                    [...keys].map(async (key) => {
                        try {
                            loaded.set(key, await loadImage(key));
                        } catch {
                            // a missing texture keeps the flat fallback
                        }
                    })
                );

                if (cancelled) return;

                renderer.setScene(sceneDraft, loaded);
                sentTextures.current = true;
            }

            const names = new Set(
                sceneDraft.stamps.flatMap((s) => stampVariants(sceneDraft.style, s.t)[s.v] ?? [])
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

            redraw(sceneDraft);
            renderer.setStamps(sceneDraft.stamps, stampImages.current);
            renderer.draw({
                x: 0,
                y: 0,
                zoom: (canvasRef.current?.width ?? 1) / sceneDraft.size.w,
            });
        })();

        return () => {
            cancelled = true;
        };
    }, [sceneDraft, webgl, redraw]);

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

    const handleSave = async () => {
        const renderer = rendererRef.current;

        setSaveError(false);

        try {
            const record = await save({
                scene: sceneDraft,
                masks: editor.maskSet,
                dirtyMasks: editor.dirtyMasks,
                battleSave: mount?.battleSave?.(),
            });

            if (renderer && (await bake(record, renderer, editor.maskSet))) onClose();
        } catch {
            setSaveError(true);
        }
    };

    if (webgl === 'none') return <NoWebgl onClose={onClose} />;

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

    return (
        <FullscreenOverlay label={t('editor.title')} modal className="z-50 flex flex-col bg-hud-bg">
            <header className="flex flex-wrap items-center gap-3 border-b border-hud-faint-deco px-3 py-2">
                <TerrainToolbar
                    tools={tools}
                    tool={tool}
                    onTool={setTool}
                    history={editor}
                    extras={mount?.toolbarExtras}
                />
                <div className="ml-auto flex items-center gap-2">
                    {status && <span className="text-sm text-hud-muted">{status}</span>}
                    <Button variant="ghost" onClick={onClose} disabled={busy}>
                        {t('editor.cancel')}
                    </Button>
                    <Button onClick={handleSave} disabled={busy || !editor.dirty}>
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
                    {tool !== 'eraser' && tool !== 'stamp' && !mount?.extraTools?.some((d) => d.id === tool) && (
                        <MaterialPalette
                            mode={mode}
                            style={sceneDraft.style}
                            value={editor.material}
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
                    <canvas
                        ref={attachCanvas}
                        width={canvasW}
                        height={Math.round((canvasW * size.h) / size.w)}
                        className="max-h-full max-w-full cursor-crosshair touch-none"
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
                </div>
                {mount?.panels && <aside className="w-72 shrink-0 overflow-y-auto p-3">{mount.panels}</aside>}
            </div>
        </FullscreenOverlay>
    );
}
