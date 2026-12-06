'use client';

import type { ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
    BetweenHorizontalEnd,
    BetweenHorizontalStart,
    BetweenVerticalEnd,
    BetweenVerticalStart,
    Columns3,
    PanelTop,
    Rows3,
    Trash2,
} from 'lucide-react';

import { HudIconButton, HudToolbar } from '@/components/hud';

type Command =
    | 'addRowBefore'
    | 'addRowAfter'
    | 'addColumnBefore'
    | 'addColumnAfter'
    | 'deleteRow'
    | 'deleteColumn'
    | 'deleteTable'
    | 'toggleHeaderRow';

function Action({
    editor,
    command,
    label,
    tone,
    active,
    children,
}: {
    editor: Editor;
    command: Command;
    label: string;
    tone?: 'danger';
    active?: boolean;
    children: ReactNode;
}) {
    return (
        <HudIconButton
            aria-label={label}
            aria-pressed={active}
            tone={tone ?? (active ? 'gold' : 'muted')}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => editor.chain().focus()[command]().run()}
        >
            {children}
        </HudIconButton>
    );
}

export function TableToolbar({
    editor,
    always = false,
}: {
    editor: Editor | null;
    always?: boolean;
}) {
    const t = useTranslations('worldLocation.table');

    const state = useEditorState({
        editor,
        selector: ({ editor: e }) =>
            e && {
                inTable: e.isActive('table'),
                header: e.isActive('tableHeader'),
            },
    });

    if (!editor || !state || !(state.inTable || always)) return null;

    const icon = 'size-4';

    return (
        <div className="w-fit">
            <HudToolbar
                label={t('title')}
                className="rounded-none border-0 bg-transparent p-0"
            >
                <Action editor={editor} command="addRowBefore" label={t('rowBefore')}>
                    <BetweenHorizontalStart className={icon} />
                </Action>
                <Action editor={editor} command="addRowAfter" label={t('rowAfter')}>
                    <BetweenHorizontalEnd className={icon} />
                </Action>
                <Action editor={editor} command="addColumnBefore" label={t('columnBefore')}>
                    <BetweenVerticalStart className={icon} />
                </Action>
                <Action editor={editor} command="addColumnAfter" label={t('columnAfter')}>
                    <BetweenVerticalEnd className={icon} />
                </Action>
                <Action editor={editor} command="toggleHeaderRow" label={t('header')} active={state.header}>
                    <PanelTop className={icon} />
                </Action>
                <Action editor={editor} command="deleteRow" label={t('deleteRow')} tone="danger">
                    <Rows3 className={icon} />
                </Action>
                <Action editor={editor} command="deleteColumn" label={t('deleteColumn')} tone="danger">
                    <Columns3 className={icon} />
                </Action>
                <Action editor={editor} command="deleteTable" label={t('deleteTable')} tone="danger">
                    <Trash2 className={icon} />
                </Action>
            </HudToolbar>
        </div>
    );
}
