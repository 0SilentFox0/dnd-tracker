'use client';

import { type Dispatch, useState } from 'react';
import { useTranslations } from 'next-intl';

import {
    type Fields,
    fieldsOf,
    isValid,
    patchOf,
    toPatch,
} from '../inspector/slide-fields';
import { SlideFieldsSection } from '../inspector/SlideFieldsSection';
import { SlideLookSection } from '../inspector/SlideLookSection';
import { SlideNotesField } from '../inspector/SlideNotesField';
import type { SlideMenuActions } from '../menu/slide-menu-items';
import { SlideMenu } from '../menu/SlideMenu';

import { Button } from '@/components/ui/button';
import {
    type DeckDraftAction,
    patchSlide,
    type SlidePatch,
} from '@/lib/utils/show/deck-draft';
import type { Slide } from '@/types/show';

export interface SlideInspectorProps {
    campaignId: string;
    slide: { slide: Slide; index: number } | null;
    actions: {
        dispatch: Dispatch<DeckDraftAction>;
        close(): void;
        menu?: SlideMenuActions;
    };
    variant: 'panel' | 'dialog';
    revision?: number;
}

function InspectorForm({
    campaignId,
    slide,
    actions,
    variant,
}: Omit<SlideInspectorProps, 'slide' | 'revision'> & { slide: Slide }) {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    const tc = useTranslations('common');

    const isText = slide.kind === 'text';

    const live = variant === 'panel';

    const [fields, setFields] = useState<Fields>(() => fieldsOf(slide));

    const set = (change: Partial<Fields>) => {
        const next = { ...fields, ...change };

        setFields(next);

        if (live && isValid(next, isText))
            actions.dispatch({
                type: 'update',
                id: slide.id,
                patch: patchOf(change, next, isText),
            });
    };

    const [staged, setStaged] = useState<SlidePatch>({});

    const shown: Slide = live ? slide : patchSlide(slide, staged);

    const dispatchLook: Dispatch<DeckDraftAction> = (action) => {
        if (live || action.type !== 'update' || action.id !== slide.id)
            return actions.dispatch(action);

        setStaged((prev) => ({ ...prev, ...action.patch }));
    };

    const done = () => {
        actions.dispatch({
            type: 'update',
            id: slide.id,
            patch: { ...staged, ...toPatch(fields, isText) },
        });
        actions.close();
    };

    return (
        <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
                <h3 className="hud-label">{te('workspace.slideSection')}</h3>
                {actions.menu && (
                    <SlideMenu slide={slide} actions={actions.menu} />
                )}
            </div>
            <SlideFieldsSection
                campaignId={campaignId}
                slide={slide}
                fields={fields}
                set={set}
                live={live}
            />
            <SlideLookSection slide={shown} dispatch={dispatchLook} />
            <SlideNotesField
                slide={shown}
                notes={fields.notes}
                onNotesChange={(notes) => set({ notes })}
                onHiddenChange={(hidden) =>
                    dispatchLook({
                        type: 'update',
                        id: slide.id,
                        patch: { hidden },
                    })
                }
            />
            {!live && (
                <div className="flex gap-2">
                    <Button
                        type="button"
                        variant="outline"
                        onClick={actions.close}
                    >
                        {tc('actions.cancel')}
                    </Button>
                    <Button
                        type="button"
                        onClick={done}
                        disabled={!isValid(fields, isText)}
                    >
                        {t('slideDialog.done')}
                    </Button>
                </div>
            )}
        </div>
    );
}

export function SlideInspector({
    slide,
    revision = 0,
    ...rest
}: SlideInspectorProps) {
    const te = useTranslations('showEditor');

    if (!slide)
        return (
            <p className="p-4 text-sm text-hud-muted">
                {te('workspace.inspectorEmpty')}
            </p>
        );

    return (
        <InspectorForm
            key={`${slide.slide.id}:${revision}`}
            slide={slide.slide}
            {...rest}
        />
    );
}
