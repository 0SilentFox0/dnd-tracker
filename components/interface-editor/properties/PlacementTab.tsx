'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { ZoneMap } from './ZoneMap';

import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import type { HudKey } from '@/lib/utils/common/hud-layout';

export function PlacementTab<Id extends string>({
    editor,
    id,
    nameOf,
    extra,
}: {
    editor: LayoutEditorOf<Id>;
    id: HudKey<Id>;
    nameOf(id: HudKey<Id>): string;
    extra?: ReactNode;
}) {
    const t = useTranslations('battleInterface.editor');

    const place = editor.draft.blocks[id];

    return (
        <div className="space-y-3">
            {place ? (
                <ZoneMap editor={editor} current={place.z} nameOf={nameOf} />
            ) : (
                <p className="text-sm text-hud-muted">{t('hiddenBlock')}</p>
            )}
            {extra}
        </div>
    );
}
