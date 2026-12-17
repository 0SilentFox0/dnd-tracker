export const SCENE_SLIDES_BUCKET = 'scene-slides';

export const MAX_SLIDE_MB = 8;

export const MAX_SLIDE_BYTES = MAX_SLIDE_MB * 1024 * 1024;

export const MAX_SLIDES_PER_DECK = 100;

export const MAX_DECKS_PER_CAMPAIGN = 100;

export const SLIDE_AUDIENCE_MAX = 50;

export const SHOW_TRAIL_MAX = 30;

export const DECK_TITLE_MAX = 80;

export const SLIDE_TITLE_MAX = 80;

export const SLIDE_CAPTION_MAX = 200;

export const SLIDE_TEXT_MAX = 1500;

export const SLIDE_NOTES_MAX = 2000;

export const DECK_BYTES_MAX = 3 * 1024 * 1024;

export const SLIDE_MAX_EDGE_PX = 1920;

export const SLIDE_UPLOAD_QUALITY = 0.8;

/** The bucket also accepts what is mirrored by URL (resolveImageForPersistence). */
export const SLIDE_FORMATS = {
    'image/webp': 'webp',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
} as const;

export const SLIDE_UPLOAD_TYPES = [
    'image/webp',
    'image/jpeg',
] as const satisfies readonly (keyof typeof SLIDE_FORMATS)[];

export type SlideUploadType = (typeof SLIDE_UPLOAD_TYPES)[number];

export const SLIDE_BUCKET_TYPES = Object.keys(SLIDE_FORMATS);

export const SLIDE_FILE_ACCEPT = SLIDE_BUCKET_TYPES.join(',');

export const SLIDE_CROSSFADE_MS = 600;

export const PUZZLE_MIN_PIECES = 4;

export const PUZZLE_MAX_PIECES = 60;

export const PUZZLE_HOLD_MS = 30_000;

export const PUZZLE_SNAP = 0.25;

export const PUZZLE_KEEPALIVE_MS = 10_000;

export const INK_COLORS = [
    'gold',
    'ember',
    'ivory',
    'shadow',
    'azure',
] as const;

export const INK_WIDTHS = ['s', 'm', 'l'] as const;

export const APPEARS = [
    'none',
    'fade',
    'slide-left',
    'slide-right',
    'slide-up',
    'zoom',
] as const;

export const OVERLAY_REF_TYPES = [
    'character',
    'unit',
    'artifact',
    'acquaintance',
] as const;

export const INK_WIDTH_FRACTION = { s: 0.003, m: 0.006, l: 0.012 } as const;

export const TEXT_SIZE_FRACTION = { s: 0.025, m: 0.04, l: 0.06 } as const;

export const SLIDE_LAYERS_MAX = 24;

export const DRAW_SHAPES_MAX = 200;

export const STROKE_POINTS_MAX = 512;

export const SLIDE_POINTS_MAX = 4000;

export const SLIDE_LAYERS_BYTES = 48 * 1024;

export const LAYER_NAME_MAX = 40;

export const LAYER_TEXT_MAX = 80;

export const POLY_POINTS_MAX = 32;

export const INK_SIMPLIFY_EPS = 0.0015;

export const SLIDE_UNDO_LIMIT = 50;

export const SHOW_EVENT_INLINE_MAX = 8000;

export const SHOW_MEDIA_TAKE = 12;

export const EFFECT_KINDS = [
    'fog',
    'rain',
    'snow',
    'embers',
    'smoke',
    'darkness',
    'lightning',
] as const;

export const REVEAL_COVERS = ['dark', 'fog'] as const;

export const EFFECT_INTENSITIES = [1, 2, 3] as const;

export const ZONE_SHAPES = ['rect', 'ellipse', 'poly'] as const;

export const ZONE_MIN_SPAN = 0.01;

export const LIVE_STROKES_MAX = 40;

export const LIVE_STROKE_POINTS_MAX = 256;

export const EPHEMERAL_POINTS_MAX = 64;

export const INK_CHUNK_MS = 160;

export const LASER_FADE_MS = 1500;

export const MARKER_PENDING_MS = 10_000;

export const LAYER_EXIT_MS = { image: 300, reveal: 600 } as const;

export const LIVE_INK_COLORS = ['gold', 'ember', 'azure'] as const;

export const LASER_COLOR = 'ember';
