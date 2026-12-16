import type {
    APPEARS,
    INK_COLORS,
    INK_WIDTHS,
    OVERLAY_REF_TYPES,
} from '@/lib/constants/show';

export type LayerStart = 'auto' | 'manual';

export type Box = { x: number; y: number; w: number; h: number };

export type Zone =
    | { shape: 'rect' | 'ellipse'; box: Box }
    | { shape: 'poly'; pts: number[] };

export type InkColor = (typeof INK_COLORS)[number];

export type InkWidth = (typeof INK_WIDTHS)[number];

export type Appear = (typeof APPEARS)[number];

export type OverlayRefType = (typeof OVERLAY_REF_TYPES)[number];

export type DrawShape = { id: string; color: InkColor; width: InkWidth } & (
    | { kind: 'stroke'; pts: number[] }
    | { kind: 'line' | 'arrow'; pts: [number, number, number, number] }
    | { kind: 'rect' | 'ellipse'; box: Box }
    | { kind: 'text'; at: [number, number]; text: string; size: InkWidth }
);

export type ShapeKind = DrawShape['kind'];

export type OverlaySource =
    | { kind: 'upload'; url: string }
    | {
          kind: 'content';
          url: string;
          ref: { type: OverlayRefType; id: string };
      };

export type EffectKind =
    | 'fog'
    | 'rain'
    | 'snow'
    | 'embers'
    | 'smoke'
    | 'darkness'
    | 'lightning';

interface LayerBase {
    id: string;
    name?: string;
    start: LayerStart;
}

export type SlideLayer = LayerBase &
    (
        | { type: 'drawing'; shapes: DrawShape[] }
        | { type: 'image'; src: OverlaySource; box: Box; appear: Appear }
        | {
              type: 'effect';
              kind: EffectKind;
              zone?: Zone;
              intensity: 1 | 2 | 3;
          }
        | { type: 'reveal'; zone: Zone; cover: 'dark' | 'fog' }
    );

export type ShowMediaOption = {
    type: OverlayRefType;
    id: string;
    label: string;
    imageUrl: string;
};

export type LayerPatch = Partial<{
    name: string | null;
    start: LayerStart;
    box: Box;
    appear: Appear;
    src: OverlaySource;
    zone: Zone;
    intensity: 1 | 2 | 3;
    cover: 'dark' | 'fog';
}>;

export type ShapePatch = Partial<{
    pts: number[];
    box: Box;
    at: [number, number];
    text: string;
    size: InkWidth;
    color: InkColor;
    width: InkWidth;
}>;
