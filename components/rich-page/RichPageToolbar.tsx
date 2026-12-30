'use client';

import { type ReactNode, useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
    AtSign,
    Bold,
    Flag,
    Heading3,
    ImagePlus,
    Italic,
    List,
    Megaphone,
    VenetianMask,
} from 'lucide-react';

import { TableInsertPicker } from './table/TableInsertPicker';
import { togglePageHeading } from './split-heading';

import { HudIconButton, HudToolbar } from '@/components/hud';
import { EDITOR_HOTKEYS } from '@/lib/constants/editor-hotkeys';
import { useCssVarHeight, useIsMac } from '@/lib/hooks/common';
import { cn } from '@/lib/utils';
import { hotkeyLabel } from '@/lib/utils/common/browser/hotkey';

function Tool({
    label,
    hotkey,
    text,
    active = false,
    disabled,
    onClick,
    children,
}: {
    label: string;
    hotkey?: string;
    /** A word shown next to the icon */
    text?: string;
    active?: boolean;
    disabled: boolean;
    onClick: () => void;
    children: ReactNode;
}) {
    return (
        <HudIconButton
            aria-label={label}
            {...(hotkey && { title: `${label} (${hotkey})` })}
            {...(text && { className: 'w-auto gap-1.5 px-2 text-sm' })}
            aria-pressed={active}
            disabled={disabled}
            tone={active ? 'gold' : 'muted'}
            onMouseDown={(e) => e.preventDefault()}
            onClick={onClick}
        >
            {children}
            {text && <span>{text}</span>}
        </HudIconButton>
    );
}

type Run = (fn: (e: Editor) => void) => void;

function MarkTools({
    state,
    disabled,
    mac,
    run,
}: {
    state: { bold: boolean; italic: boolean } | null;
    disabled: boolean;
    mac: boolean;
    run: Run;
}) {
    const t = useTranslations('scenario.toolbar');

    return (
        <>
            <Tool
                label={t('bold')}
                hotkey={hotkeyLabel('Mod-b', mac)}
                active={state?.bold}
                disabled={disabled}
                onClick={() => run((e) => e.chain().focus().toggleBold().run())}
            >
                <Bold className="size-4" />
            </Tool>
            <Tool
                label={t('italic')}
                hotkey={hotkeyLabel('Mod-i', mac)}
                active={state?.italic}
                disabled={disabled}
                onClick={() =>
                    run((e) => e.chain().focus().toggleItalic().run())
                }
            >
                <Italic className="size-4" />
            </Tool>
        </>
    );
}

/** Blocks that wrap the text: read aloud and callout */
function BoxTools({
    state,
    disabled,
    run,
}: {
    state: { read: boolean; callout: boolean } | null;
    disabled: boolean;
    run: Run;
}) {
    const t = useTranslations('richPage.editor');

    const tCallouts = useTranslations('scenario.calloutKinds');

    return (
        <>
            <Tool
                label={t('readAloud')}
                active={state?.read}
                disabled={disabled}
                onClick={() =>
                    run((e) => e.chain().focus().toggleWrap('readAloud').run())
                }
            >
                <Megaphone className="size-4" />
            </Tool>
            <Tool
                label={t('callout')}
                active={state?.callout}
                disabled={disabled}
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
        </>
    );
}

export function RichPageToolbar({
    editor,
    image,
    flush = false,
}: {
    editor: Editor | null;
    image: { onInsert: () => void; busy: boolean };
    flush?: boolean;
}) {
    const t = useTranslations('richPage.editor');

    const mac = useIsMac();

    const state = useEditorState({
        editor,
        selector: ({ editor: e }) =>
            e && {
                bold: e.isActive('bold'),
                italic: e.isActive('italic'),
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
            data-slot="page-editor-bar"
            className={cn(
                'sticky -top-4 z-10 border-b border-hud-line bg-hud-panel py-1',
                flush ? 'px-1' : '-mx-5 px-5'
            )}
        >
            <HudToolbar
                label={t('formatting')}
                className="rounded-none border-0 bg-transparent p-0"
            >
                <MarkTools
                    state={state}
                    disabled={off}
                    mac={mac}
                    run={run}
                />
                <Tool
                    label={t('heading')}
                    active={state?.heading}
                    disabled={off}
                    onClick={() => run(togglePageHeading)}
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
                    text={t('secretShort')}
                    hotkey={hotkeyLabel(EDITOR_HOTKEYS.secret, mac)}
                    active={state?.secret}
                    disabled={off}
                    onClick={() =>
                        run((e) => e.chain().focus().toggleMark('secret').run())
                    }
                >
                    <VenetianMask className="size-4" />
                </Tool>
                <BoxTools state={state} disabled={off} run={run} />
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
