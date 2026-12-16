import type {
    APPEARS,
    EFFECT_INTENSITIES,
    EFFECT_KINDS,
    INK_COLORS,
    INK_WIDTHS,
    OVERLAY_REF_TYPES,
    REVEAL_COVERS,
    ZONE_SHAPES,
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

export type EffectKind = (typeof EFFECT_KINDS)[number];

export type RevealCover = (typeof REVEAL_COVERS)[number];

export type EffectIntensity = (typeof EFFECT_INTENSITIES)[number];

export type ZoneShape = (typeof ZONE_SHAPES)[number];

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
              intensity: EffectIntensity;
          }
        | { type: 'reveal'; zone: Zone; cover: RevealCover }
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
    intensity: EffectIntensity;
    cover: RevealCover;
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

export interface LiveStroke {
    id: string;
    color: InkColor;
    width: InkWidth;
    pts: number[];
}

export interface ShowLive {
    ink: LiveStroke[];
    flipped?: string[];
}

export type ShowLiveCommand =
    | { action: 'layer'; layerId: string; on: boolean }
    | { action: 'ink'; slideId: string; stroke: LiveStroke }
    | { action: 'inkClear' };

export type ShowLiveDelta =
    | { type: 'layers'; layers: SlideLayer[] }
    | { type: 'ink'; stroke: LiveStroke }
    | { type: 'inkClear' };

export type ShowEphemeral =
    | {
          type: 'ink';
          slideId: string;
          strokeId: string;
          i: number;
          mode: 'laser' | 'marker';
          color: InkColor;
          width: InkWidth;
          pts: number[];
      }
    | { type: 'strike'; slideId: string; layerId: string };
