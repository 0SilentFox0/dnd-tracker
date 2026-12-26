'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';

import { type SlideMenuActions, slideMenuItems } from './slide-menu-items';

import { ActionsMenu } from '@/components/common/entity/ActionsMenu';
import { HiddenFileInput } from '@/components/ui/file-button';
import { SLIDE_FILE_ACCEPT } from '@/lib/constants/media/show';
import type { Slide } from '@/types/media/show';

export function SlideMenu({
    slide,
    actions,
    position,
    triggerClassName,
}: {
    slide: Slide;
    actions: SlideMenuActions;
    position?: { vertical: boolean; first: boolean; last: boolean };
    triggerClassName?: string;
}) {
    const t = useTranslations('show');

    const te = useTranslations('showEditor');

    const [input, setInput] = useState<HTMLInputElement | null>(null);

    const items = slideMenuItems(slide, t, te, actions, {
        ...position,
        pickFile: () => input?.click(),
    });

    return (
        <>
            {actions.replaceImage && (
                <HiddenFileInput
                    ref={setInput}
                    accept={SLIDE_FILE_ACCEPT}
                    inputLabel={te('slideMenu.replaceImage')}
                    onFile={(file) => actions.replaceImage?.(slide.id, file)}
                />
            )}
            <ActionsMenu
                label={te('workspace.thumbMenu')}
                triggerSize="icon"
                triggerClassName={triggerClassName}
                actions={items}
            />
        </>
    );
}
