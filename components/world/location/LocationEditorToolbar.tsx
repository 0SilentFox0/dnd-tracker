'use client';

import { type ReactNode, useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
    AtSign,
    Flag,
    Heading3,
    ImagePlus,
    List,
    Megaphone,
    VenetianMask,
} from 'lucide-react';

import { TableInsertPicker } from './table/TableInsertPicker';
import { toggleLocationHeading } from './split-heading';

import { HudIconButton, HudToolbar } from '@/components/hud';
import { useCssVarHeight } from '@/lib/hooks/common';

function Tool({
    label,
    active = false,
    disabled,
    onClick,
    children,
}: {
    label: string;
    active?: boolean;
    disabled: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <HudIconButton
            aria-label={label}
            aria-pressed={active}
            disabled={disabled}
            tone={active ? 'gold' : 'muted'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClick}
        >
            {children}
        </HudIconButton>
    );
}

export function LocationEditorToolbar({
    editor,
    image,
}: {
    editor: Editor | null;
    image: { onInsert: () => void; busy: boolean };
}) {
    const t = useTranslations('world.location.editor');

    const tCallouts = useTranslations('scenario.calloutKinds');

    const state = useEditorState({
        editor,
        selector: ({ editor: e }) =>
            e && {
                heading: e.isActive('heading', { level: 3 }),
                list: e.isActive('bulletList'),
                read: e.isActive('readAloud'),
                callout: e.isActive('callout'),
                secret: e.isActive('secret'),
            },
    });

    const bar = useRef<HTMLDivElement>(null);

    useCssVarHeight(bar, '--loc-bar-h');

    const off = !editor || !state;

    const run = (fn: (e: Editor) => void) => editor && fn(editor);

    return (
        <div
            ref={bar}
            data-slot="location-editor-bar"
            className="sticky -top-4 z-10 -mx-5 border-b border-hud-line bg-hud-panel px-5 py-1"
        >
            <HudToolbar
                label={t('formatting')}
                className="rounded-none border-0 bg-transparent p-0"
            >
                <Tool
                    label={t('heading')}
                    active={state?.heading}
                    disabled={off}
                    onClick={() => run(toggleLocationHeading)}
                >
                    <Heading3 className="size-4" />
                </Tool>
                <Tool
                    label={t('list')}
                    active={state?.list}
                    disabled={off}
                    onClick={() =>
                        run((e) => e.chain().focus().toggleBulletList().run())
                    }
                >
                    <List className="size-4" />
                </Tool>
                <TableInsertPicker
                    disabled={off}
                    onInsert={({ rows, cols, header }) =>
                        run((e) =>
                            e
                                .chain()
                                .focus()
                                .insertTable({
                                    rows,
                                    cols,
                                    withHeaderRow: header,
                                })
                                .run()
                        )
                    }
                />
                <Tool
                    label={t('secret')}
                    active={state?.secret}
                    disabled={off}
                    onClick={() =>
                        run((e) => e.chain().focus().toggleMark('secret').run())
                    }
                >
                    <VenetianMask className="size-4" />
                </Tool>
                <Tool
                    label={t('readAloud')}
                    active={state?.read}
                    disabled={off}
                    onClick={() =>
                        run((e) =>
                            e.chain().focus().toggleWrap('readAloud').run()
                        )
                    }
                >
                    <Megaphone className="size-4" />
                </Tool>
                <Tool
                    label={t('callout')}
                    active={state?.callout}
                    disabled={off}
                    onClick={() =>
                        run((e) =>
                            e
                                .chain()
                                .focus()
                                .toggleWrap('callout', {
                                    kind: 'event',
                                    tag: tCallouts('event'),
                                })
                                .run()
                        )
                    }
                >
                    <Flag className="size-4" />
                </Tool>
                <Tool
                    label={t('image')}
                    disabled={off || image.busy}
                    onClick={image.onInsert}
                >
                    <ImagePlus className="size-4" />
                </Tool>
                <Tool
                    label={t('mention')}
                    disabled={off}
                    onClick={() =>
                        run((e) => e.chain().focus().insertContent('@').run())
                    }
                >
                    <AtSign className="size-4" />
                </Tool>
            </HudToolbar>
        </div>
    );
}
