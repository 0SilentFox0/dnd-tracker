import { describe, expect, it } from 'vitest';

import {
    cloneSlide,
    type DeckDraft,
    deckDraftReducer,
    sameDraft,
} from '../deck-draft';

const s = (id: string) => ({ id, imageUrl: `https://x/${id}.webp` });

const draft: DeckDraft = { title: 'Т', slides: [s('a'), s('b'), s('c')] };

describe('deckDraftReducer', () => {
    it('move: вліво/вправо з обмеженням краями', () => {
        expect(
            deckDraftReducer(draft, {
                type: 'move',
                id: 'b',
                dir: -1,
            }).slides.map((x) => x.id)
        ).toEqual(['b', 'a', 'c']);
        expect(deckDraftReducer(draft, { type: 'move', id: 'c', dir: 1 })).toBe(
            draft
        );
        expect(
            deckDraftReducer(draft, { type: 'move', id: 'a', dir: -1 })
        ).toBe(draft);
    });

    it('add/remove/update/rename/reset', () => {
        expect(
            deckDraftReducer(draft, { type: 'add', slides: [s('d')] }).slides
        ).toHaveLength(4);
        expect(
            deckDraftReducer(draft, { type: 'remove', id: 'a' }).slides.map(
                (x) => x.id
            )
        ).toEqual(['b', 'c']);
        expect(
            deckDraftReducer(draft, {
                type: 'update',
                id: 'b',
                patch: { caption: 'Ніч' },
            }).slides[1]
        ).toEqual({ ...s('b'), caption: 'Ніч' });
        expect(
            deckDraftReducer(draft, { type: 'rename', title: 'Нова' }).title
        ).toBe('Нова');
        expect(
            deckDraftReducer(draft, {
                type: 'reset',
                draft: { title: 'X', slides: [] },
            })
        ).toEqual({ title: 'X', slides: [] });
    });

    it("update з trackId undefined прибирає прив'язку", () => {
        const withTrack = deckDraftReducer(draft, {
            type: 'update',
            id: 'a',
            patch: { trackId: 't1' },
        });

        expect(
            deckDraftReducer(withTrack, {
                type: 'update',
                id: 'a',
                patch: { trackId: undefined },
            }).slides[0]
        ).toEqual(s('a'));
    });
});

describe('sameDraft', () => {
    it('порівнює за значенням: повернута вручну правка — та сама чернетка', () => {
        const renamed = deckDraftReducer(draft, {
            type: 'rename',
            title: 'Нова',
        });

        expect(sameDraft(draft, renamed)).toBe(false);
        expect(
            sameDraft(
                draft,
                deckDraftReducer(renamed, { type: 'rename', title: 'Т' })
            )
        ).toBe(true);
        expect(
            sameDraft(draft, {
                title: 'Т',
                slides: draft.slides.map((x) => ({ ...x })),
            })
        ).toBe(true);
    });

    it('порядок, підпис, трек і картинка слайда мають значення', () => {
        expect(
            sameDraft(
                draft,
                deckDraftReducer(draft, { type: 'move', id: 'a', dir: 1 })
            )
        ).toBe(false);
        expect(
            sameDraft(
                draft,
                deckDraftReducer(draft, {
                    type: 'update',
                    id: 'a',
                    patch: { caption: 'x' },
                })
            )
        ).toBe(false);
        expect(
            sameDraft(
                draft,
                deckDraftReducer(draft, {
                    type: 'update',
                    id: 'a',
                    patch: { trackId: 't' },
                })
            )
        ).toBe(false);
        expect(
            sameDraft(draft, {
                ...draft,
                slides: [{ ...s('a'), imageUrl: 'https://y' }, s('b'), s('c')],
            })
        ).toBe(false);
        expect(
            sameDraft(
                draft,
                deckDraftReducer(draft, { type: 'remove', id: 'c' })
            )
        ).toBe(false);
    });
});

describe('deckDraftReducer: saved', () => {
    const mirrored = (id: string) => ({
        id,
        imageUrl: `https://store/${id}.webp`,
    });

    const sent: DeckDraft = { title: 'Т', slides: [s('a'), s('b')] };

    const saved: DeckDraft = {
        title: 'Т',
        slides: [mirrored('a'), mirrored('b')],
    };

    it('чернетка не змінилась під час збереження — береться відповідь сервера', () => {
        expect(
            deckDraftReducer(
                { ...sent, slides: [...sent.slides] },
                { type: 'saved', sent, saved }
            )
        ).toBe(saved);
    });

    it('правки під час збереження лишаються, дзеркальні URL переносяться лише в незмінені картинки', () => {
        const current: DeckDraft = {
            title: 'Нова',
            slides: [
                { ...s('a'), caption: 'Ніч' },
                { id: 'b', imageUrl: 'https://other' },
                s('c'),
            ],
        };

        expect(
            deckDraftReducer(current, { type: 'saved', sent, saved })
        ).toEqual({
            title: 'Нова',
            slides: [
                { ...mirrored('a'), caption: 'Ніч' },
                { id: 'b', imageUrl: 'https://other' },
                s('c'),
            ],
        });
    });

    it('без дзеркалювання — та сама чернетка', () => {
        const current: DeckDraft = { ...sent, title: 'Нова' };

        expect(
            deckDraftReducer(current, { type: 'saved', sent, saved: sent })
        ).toBe(current);
    });
});

describe('puzzle-слайд', () => {
    const spec = {
        cut: 'classic' as const,
        count: 24,
        seed: 1,
        imageWidth: 800,
        imageHeight: 600,
    };

    const pz = { ...s('a'), kind: 'puzzle' as const, puzzle: spec };

    it('update з puzzle змінює параметри, sameDraft їх помічає', () => {
        const base: DeckDraft = { title: 'Т', slides: [pz] };

        const next = deckDraftReducer(base, {
            type: 'update',
            id: 'a',
            patch: { puzzle: { ...spec, seed: 2 } },
        });

        expect(next.slides[0].puzzle?.seed).toBe(2);
        expect(next.slides[0].kind).toBe('puzzle');
        expect(sameDraft(base, next)).toBe(false);
        expect(
            sameDraft(base, {
                title: 'Т',
                slides: [{ ...pz, puzzle: { ...spec } }],
            })
        ).toBe(true);
    });

    it('kind розрізняє слайди', () => {
        expect(
            sameDraft(
                { title: 'Т', slides: [s('a')] },
                { title: 'Т', slides: [pz] }
            )
        ).toBe(false);
    });

    describe('moveTo', () => {
        const ids = (d: DeckDraft) => d.slides.map((x) => x.id);

        it('moves forward and backward', () => {
            expect(
                ids(
                    deckDraftReducer(draft, {
                        type: 'moveTo',
                        id: 'a',
                        index: 2,
                    })
                )
            ).toEqual(['b', 'c', 'a']);
            expect(
                ids(
                    deckDraftReducer(draft, {
                        type: 'moveTo',
                        id: 'c',
                        index: 0,
                    })
                )
            ).toEqual(['c', 'a', 'b']);
        });

        it('clamps the index', () => {
            expect(
                ids(
                    deckDraftReducer(draft, {
                        type: 'moveTo',
                        id: 'c',
                        index: -5,
                    })
                )
            ).toEqual(['c', 'a', 'b']);
            expect(
                ids(
                    deckDraftReducer(draft, {
                        type: 'moveTo',
                        id: 'a',
                        index: 99,
                    })
                )
            ).toEqual(['b', 'c', 'a']);
        });

        it('is a referential no-op for unknown id or same index', () => {
            expect(
                deckDraftReducer(draft, { type: 'moveTo', id: 'x', index: 1 })
            ).toBe(draft);
            expect(
                deckDraftReducer(draft, { type: 'moveTo', id: 'b', index: 1 })
            ).toBe(draft);
        });
    });

    describe('P6a fields', () => {
        it('duplicate inserts a copy after the original with a new id', () => {
            const src = { ...s('a'), notes: 'n', focus: { x: 0.2, y: 0.3 } };

            const next = deckDraftReducer(
                { title: 'Т', slides: [src, s('b')] },
                { type: 'duplicate', id: 'a' }
            );

            expect(next.slides).toHaveLength(3);
            expect(next.slides[1].id).not.toBe('a');
            expect(next.slides[1]).toEqual({ ...src, id: next.slides[1].id });
            expect(next.slides[1].focus).not.toBe(src.focus);
            expect(next.slides[2].id).toBe('b');
        });

        it('duplicate of an unknown id is a no-op', () => {
            expect(
                deckDraftReducer(draft, { type: 'duplicate', id: 'x' })
            ).toBe(draft);
        });

        it('update strips default values', () => {
            const withLook = {
                title: 'Т',
                slides: [{ ...s('a'), hidden: true as const, fit: 'cover' as const, focus: { x: 0.1, y: 0.1 }, kenBurns: 'in' as const }],
            };

            const next = deckDraftReducer(withLook, {
                type: 'update',
                id: 'a',
                patch: { hidden: false, fit: 'contain', kenBurns: null },
            }).slides[0];

            expect(next).toEqual(s('a'));
            expect('hidden' in next).toBe(false);
            expect('fit' in next).toBe(false);
            expect('focus' in next).toBe(false);
            expect('kenBurns' in next).toBe(false);
        });

        it('update without hidden or look keys keeps them', () => {
            const look = {
                ...s('a'),
                hidden: true as const,
                fit: 'cover' as const,
                focus: { x: 0.1, y: 0.1 },
                kenBurns: 'in' as const,
                captionStyle: { pos: 'top' as const },
                notes: 'n',
            };

            const next = deckDraftReducer(
                { title: 'Т', slides: [look] },
                { type: 'update', id: 'a', patch: { title: 'x' } }
            ).slides[0];

            expect(next).toEqual({ ...look, title: 'x' });
        });

        it('hidden:true sets and hidden:false removes the flag', () => {
            const base = { title: 'Т', slides: [s('a')] };

            const hidden = deckDraftReducer(base, {
                type: 'update',
                id: 'a',
                patch: { hidden: true },
            });

            expect(hidden.slides[0].hidden).toBe(true);

            const shown = deckDraftReducer(hidden, {
                type: 'update',
                id: 'a',
                patch: { hidden: false },
            });

            expect('hidden' in shown.slides[0]).toBe(false);
        });

        it('sameDraft detects a notes change', () => {
            expect(
                sameDraft(draft, {
                    ...draft,
                    slides: [{ ...draft.slides[0], notes: 'x' }, ...draft.slides.slice(1)],
                })
            ).toBe(false);
        });
    });
});

describe('layer actions in the reducer', () => {
    const layer = {
        id: 'layer-a1',
        type: 'drawing' as const,
        start: 'auto' as const,
        shapes: [
            {
                id: 'shape-1',
                kind: 'rect' as const,
                color: 'gold' as const,
                width: 'm' as const,
                box: { x: 0.1, y: 0.1, w: 0.2, h: 0.2 },
            },
        ],
    };

    const withLayer: DeckDraft = {
        title: 'Т',
        slides: [{ ...s('a'), layers: [layer] }, s('b')],
    };

    it('applies layer actions to the target slide only', () => {
        const next = deckDraftReducer(withLayer, {
            type: 'layerUpdate',
            slideId: 'a',
            layerId: 'layer-a1',
            patch: { name: 'X' },
        });

        expect(next.slides[0].layers?.[0].name).toBe('X');
        expect(next.slides[1]).toBe(withLayer.slides[1]);
    });

    it('duplicate and cloneSlide re-id layers and shapes, keeping content', () => {
        const dup = deckDraftReducer(withLayer, { type: 'duplicate', id: 'a' })
            .slides[1];

        const copy = cloneSlide(withLayer.slides[0]);

        for (const c of [dup, copy]) {
            const l = c.layers?.[0];

            expect(l?.id).not.toBe('layer-a1');
            expect(l?.type === 'drawing' && l.shapes[0].id).not.toBe('shape-1');
            expect(l?.type === 'drawing' && l.shapes[0].kind).toBe('rect');
        }
    });

    it('replace swaps by id and ignores unknown ids', () => {
        const slide = { ...s('b'), title: 'new' };

        expect(deckDraftReducer(withLayer, { type: 'replace', slide }).slides[1].title).toBe('new');
        expect(
            deckDraftReducer(withLayer, { type: 'replace', slide: s('zzz') })
        ).toBe(withLayer);
    });
});
