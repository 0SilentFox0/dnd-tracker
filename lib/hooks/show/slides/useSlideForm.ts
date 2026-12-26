'use client';

import { type Dispatch, useState } from 'react';

import {
    type DeckDraftAction,
    patchSlide,
    type SlidePatch,
} from '@/lib/utils/show/deck-draft';
import {
    type Fields,
    fieldsOf,
    isValid,
    patchOf,
    toPatch,
} from '@/lib/utils/show/slide-fields';
import type { Slide } from '@/types/media/show';

/** Live: every valid change goes to the draft at once. Otherwise it is staged until `done`. */
export function useSlideForm(
    slide: Slide,
    live: boolean,
    dispatch: Dispatch<DeckDraftAction>
) {
    const isText = slide.kind === 'text';

    const [fields, setFields] = useState<Fields>(() => fieldsOf(slide));

    const [staged, setStaged] = useState<SlidePatch>({});

    const set = (change: Partial<Fields>) => {
        const next = { ...fields, ...change };

        setFields(next);

        if (live && isValid(next, isText))
            dispatch({
                type: 'update',
                id: slide.id,
                patch: patchOf(change, next, isText),
            });
    };

    const dispatchLook: Dispatch<DeckDraftAction> = (action) => {
        if (live || action.type !== 'update' || action.id !== slide.id)
            return dispatch(action);

        setStaged((prev) => ({ ...prev, ...action.patch }));
    };

    const submit = () =>
        dispatch({
            type: 'update',
            id: slide.id,
            patch: { ...staged, ...toPatch(fields, isText) },
        });

    return {
        fields,
        set,
        shown: live ? slide : patchSlide(slide, staged),
        dispatchLook,
        valid: isValid(fields, isText),
        submit,
    };
}
