import type { SettlementBake } from '@/lib/utils/canvas/terrain/settlement/render/pass';
import type { AutoColumns } from '@/lib/utils/canvas/terrain/stamps/auto-columns';
import type { DirtyRect } from '@/lib/utils/terrain/mask/brush';
import type { MaskSet } from '@/lib/utils/terrain/mask/layers';
import type { MaterialId, TerrainScene, TerrainStamp } from '@/types/maps/terrain';

export interface TerrainView {
    x: number;
    y: number;
    zoom: number;
}

/** One frame: what every layer of the renderer is drawn from. */
export interface TerrainFrame {
    w: number;
    h: number;
    view: TerrainView;
    scene: TerrainScene;
    maskTex: WebGLTexture[];
    maskSize: { w: number; h: number };
    time: number;
    anim: boolean;
}

export interface ReadOptions {
    anim?: boolean;
    time?: number;
    /** Without it the one of `settlementBake` stays empty: it costs a wait for the GPU. */
    topAlpha?: boolean;
    /** A battle map only: instead of the picture the alpha of this material where it is seen and may move, see `BODY_FS`. */
    body?: MaterialId;
}

export interface TerrainRenderer {
    /** Prepares the programs `scene` needs without blocking the page; `setScene` works without it, only slower. */
    warm(scene: TerrainScene): Promise<void>;
    setScene(scene: TerrainScene, textures: Map<string, TexImageSource>): void;
    setSettlementLabels(labels: { north: string }): void;
    /** Reaches the GPU with the next frame. Every edit has to be reported: the auto stamps follow the masks through it. */
    uploadMasks(set: MaskSet, dirty?: DirtyRect | null, only?: readonly number[] | null): void;
    hasMasks(set: MaskSet): boolean;
    setStamps(
        stamps: TerrainStamp[],
        images: Map<string, TexImageSource>,
        auto?: AutoColumns,
    ): void;
    draw(view: TerrainView, time?: number): void;
    settle(): void;
    /** Settles with the auto-stamp scatter in a worker; `onReady` fires right away and again once the stamps are queued; resolves then. */
    settleAsync(onReady: () => void): Promise<void>;
    /** Resolves when the view drawn last is complete: a settlement is painted in parts, over several frames. */
    painted(): Promise<void>;
    /** Uploads the stamps of a world in parts, ahead of `readPixels`. Not while the canvas is on screen: a frame in between would show some of them. */
    prepareStamps(): Promise<void>;
    /** Derives everything from the masks anew for `readPixels`; the scatter runs in the worker, or is reused while no edit came since. */
    prepareBake(set: MaskSet): Promise<void>;
    readonly animated: boolean;
    /** The WebGL context is gone (true even before its event fires): calls draw nothing and may throw. */
    readonly lost: boolean;
    /** Throws when the context was lost since the renderer was created, instead of returning a blank picture. */
    readPixels(w: number, h: number, opts?: ReadOptions): ImageData;
    /** What the last `readPixels` of a settlement found out for its animation mask. */
    settlementBake(): SettlementBake;
    groundPoint(p: { x: number; y: number }): { x: number; y: number };
    dispose(): void;
}
