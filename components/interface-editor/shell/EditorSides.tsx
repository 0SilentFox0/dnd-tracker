'use client';

import type { ComponentProps, ReactNode } from 'react';
import { useTranslations } from 'next-intl';

import { PropertiesPanel } from '../properties/PropertiesPanel';
import { BackdropCard } from './BackdropCard';
import { LayersPanel } from './LayersPanel';

import { HUD_FRAME_PANEL } from '@/components/hud';
import type { LayoutEditorOf } from '@/lib/hooks/battle-interface';
import { cn } from '@/lib/utils';
import type { HudKey } from '@/lib/utils/common/hud-layout';

const PANEL = cn(
    HUD_FRAME_PANEL,
    'p-4 max-[1599px]:p-3 [@media(max-height:800px)]:p-3'
);

export function EditorLeft<Id extends string>({
    editor,
    nameOf,
    warnOffText,
    backdrop,
}: {
    editor: LayoutEditorOf<Id>;
    nameOf(id: HudKey<Id>): string;
    warnOffText: string;
    backdrop: ComponentProps<typeof BackdropCard>['backdrop'];
}) {
    const t = useTranslations('interfaceEditor.editor');

    return (
        <aside aria-label={t('layers')} className={cn('ie-left', PANEL)}>
            <LayersPanel
                editor={editor}
                nameOf={nameOf}
                warnOffText={warnOffText}
            />
            <BackdropCard backdrop={backdrop} />
        </aside>
    );
}

export function EditorRight<Id extends string>({
    editor,
    text,
    refusal,
    extra,
}: {
    editor: LayoutEditorOf<Id>;
    text: ComponentProps<typeof PropertiesPanel<Id>>['text'];
    refusal?: string | null;
    extra?: Partial<Record<Id, ReactNode>>;
}) {
    const at = editor.notice?.at;

    return (
        <aside className={cn('ie-right', PANEL)}>
            <PropertiesPanel
                editor={editor}
                text={text}
                error={
                    refusal && (at === 'w' || at === 'h')
                        ? { side: at, text: refusal }
                        : null
                }
                extra={extra}
            />
        </aside>
    );
}
