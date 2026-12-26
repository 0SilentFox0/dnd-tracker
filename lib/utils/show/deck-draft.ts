import { clamp } from '@/lib/utils/common/clamp';
import {
    applyLayerAction,
    type LayerAction,
} from '@/lib/utils/show/layers/draft-layers';
import { reidLayers } from '@/lib/utils/show/layers/ids';
import { sameSlideContent } from '@/lib/utils/show/same-slide';
import { normalizeLook } from '@/lib/utils/show/slide-look';
import type { Slide } from '@/types/media/show';

export interface DeckDraft {
    title: string;
    slides: Slide[];
}

export type SlidePatch = Partial<
    Pick<
        Slide,
        | 'title'
        | 'caption'
        | 'text'
        | 'trackId'
        | 'puzzle'
        | 'audience'
        | 'imageUrl'
        | 'notes'
        | 'focus'
        | 'captionStyle'
    >
> & {
    hidden?: boolean;
    fit?: 'cover' | 'contain';
    kenBurns?: Slide['kenBurns'] | null;
};

export type { LayerAction };

export type DeckDraftAction =
    | { type: 'reset'; draft: DeckDraft }
    | { type: 'saved'; sent: DeckDraft; saved: DeckDraft }
    | { type: 'rename'; title: string }
    | { type: 'add'; slides: Slide[] }
    | { type: 'remove'; id: string }
    | { type: 'move'; id: string; dir: -1 | 1 }
    | { type: 'moveTo'; id: string; index: number }
    | { type: 'duplicate'; id: string }
    | { type: 'update'; id: string; patch: SlidePatch }
    | { type: 'replace'; slide: Slide }
    | {
          type: 'swapImage';
          id: string;
          imageUrl: string;
          size?: { imageWidth: number; imageHeight: number };
      }
    | LayerAction;

export const newSlideId = () => `slide-${crypto.randomUUID()}`;

export const cloneSlide = (slide: Slide): Slide => ({
    ...structuredClone(slide),
    id: newSlideId(),
    ...(slide.layers && { layers: reidLayers(structuredClone(slide.layers)) }),
});

export const sameDraft = (a: DeckDraft, b: DeckDraft) =>
    a === b ||
    (a.title === b.title &&
        a.slides.length === b.slides.length &&
        a.slides.every((s, i) => sameSlideContent(s, b.slides[i])));

function rebaseOnSaved(
    state: DeckDraft,
    sent: DeckDraft,
    saved: DeckDraft
): DeckDraft {
    if (sameDraft(state, sent)) return saved;

    const sentUrls = new Map(sent.slides.map((s) => [s.id, s.imageUrl]));

    const savedUrls = new Map(saved.slides.map((s) => [s.id, s.imageUrl]));

    let changed = false;

    const slides = state.slides.map((s) => {
        const url = savedUrls.get(s.id);

        if (!url || url === s.imageUrl || sentUrls.get(s.id) !== s.imageUrl)
            return s;

        changed = true;

        return { ...s, imageUrl: url };
    });

    return changed ? { ...state, slides } : state;
}

export function patchSlide(slide: Slide, patch: SlidePatch): Slide {
    const next = { ...slide, ...patch } as Slide & Record<string, unknown>;

    for (const key of Object.keys(patch))
        if (next[key] === undefined || next[key] === '') delete next[key];

    if ('hidden' in patch) {
        if (patch.hidden) next.hidden = true;
        else delete next.hidden;
    }

    if ((next.fit as string) === 'contain') delete next.fit;

    if (next.kenBurns === null) delete next.kenBurns;

    return normalizeLook(next);
}

export function deckDraftReducer(
    state: DeckDraft,
    action: DeckDraftAction
): DeckDraft {
    switch (action.type) {
        case 'reset':
            return action.draft;
        case 'saved':
            return rebaseOnSaved(state, action.sent, action.saved);
        case 'rename':
            return { ...state, title: action.title };
        case 'add':
            return { ...state, slides: [...state.slides, ...action.slides] };
        case 'remove':
            return {
                ...state,
                slides: state.slides.filter((s) => s.id !== action.id),
            };
        case 'duplicate': {
            const at = state.slides.findIndex((s) => s.id === action.id);

            if (at === -1) return state;

            const slides = [...state.slides];

            slides.splice(at + 1, 0, cloneSlide(slides[at]));

            return { ...state, slides };
        }
        case 'update':
            return {
                ...state,
                slides: state.slides.map((s) =>
                    s.id === action.id ? patchSlide(s, action.patch) : s
                ),
            };
        // merged here: the puzzle may have been changed while the picture was uploading
        case 'swapImage':
            return {
                ...state,
                slides: state.slides.map((s) =>
                    s.id === action.id
                        ? patchSlide(s, {
                              imageUrl: action.imageUrl,
                              ...(s.puzzle &&
                                  action.size && {
                                      puzzle: { ...s.puzzle, ...action.size },
                                  }),
                          })
                        : s
                ),
            };
        case 'replace':
            return state.slides.some((s) => s.id === action.slide.id)
                ? {
                      ...state,
                      slides: state.slides.map((s) =>
                          s.id === action.slide.id ? action.slide : s
                      ),
                  }
                : state;
        case 'layerAdd':
        case 'layerUpdate':
        case 'layerRemove':
        case 'layerMove':
        case 'shapeAdd':
        case 'shapeUpdate':
        case 'shapeRemove':
            return {
                ...state,
                slides: state.slides.map((s) =>
                    s.id === action.slideId ? applyLayerAction(s, action) : s
                ),
            };
        case 'move': {
            const at = state.slides.findIndex((s) => s.id === action.id);

            const to = at + action.dir;

            if (at === -1 || to < 0 || to >= state.slides.length) return state;

            const slides = [...state.slides];

            [slides[at], slides[to]] = [slides[to], slides[at]];

            return { ...state, slides };
        }

        case 'moveTo': {
            const at = state.slides.findIndex((s) => s.id === action.id);

            const to = clamp(action.index, 0, state.slides.length - 1);

            if (at === -1 || at === to) return state;

            const slides = [...state.slides];

            const [moved] = slides.splice(at, 1);

            slides.splice(to, 0, moved);

            return { ...state, slides };
        }
    }
}
