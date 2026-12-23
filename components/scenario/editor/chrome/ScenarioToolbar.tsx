'use client';

import { type MouseEvent, useRef } from 'react';
import { useTranslations } from 'next-intl';
import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
    AtSign,
    Bold,
    Contact,
    Heading3,
    Italic,
    List,
    Megaphone,
    MessageSquareQuote,
    Redo2,
    Table,
    Undo2,
    VenetianMask,
} from 'lucide-react';

import {
    toggleReadAloud,
    toggleSay,
    toggleSecret,
} from '../rich-text/block-commands';

import { HudToolTile } from '@/components/hud';
import type { GameIconProps } from '@/components/hud/icons/battle/game/types';
import { Input } from '@/components/ui/input';
import { SelectField } from '@/components/ui/select-field';
import { EDITOR_HOTKEYS, SAY_HOTKEY_MAC } from '@/lib/constants/editor-hotkeys';
import { CALLOUT_KINDS } from '@/lib/constants/scenario';
import { useIsMac } from '@/lib/hooks/common';
import { hotkeyLabel } from '@/lib/utils/common/hotkey';
import type { CalloutKind } from '@/types/scenario';

const GreenToken = (props: GameIconProps) => (
    <span aria-hidden={props['aria-hidden']} className="g" />
);

const RedToken = (props: GameIconProps) => (
    <span aria-hidden={props['aria-hidden']} className="r" />
);

const Separator = () => (
    <span role="separator" aria-orientation="vertical" className="sb-vsep" />
);

// keeps the caret and the selection in the cell, disabled tiles included
const keepSelection = (e: MouseEvent) => {
    if ((e.target as Element).closest('.hud-tool-cell, span[tabindex]'))
        e.preventDefault();
};

export function ScenarioToolbar({
    editor,
    onAcquaintance,
}: {
    editor: Editor | null;
    onAcquaintance?: () => void;
}) {
    const t = useTranslations('scenario.toolbar');

    const tCallouts = useTranslations('scenario.calloutKinds');

    const tHints = useTranslations('scenarioDesk.tools');

    const mac = useIsMac();

    const picked = useRef(false);

    const state = useEditorState({
        editor,
        selector: ({ editor: e }) =>
            e && {
                bold: e.isActive('bold'),
                italic: e.isActive('italic'),
                secret: e.isActive('secret'),
                acquaintance: e.isActive('mention', { type: 'acquaintance' }),
                h3: e.isActive('heading', { level: 3 }),
                list: e.isActive('bulletList'),
                read: e.isActive('readAloud'),
                say: e.isActive('say'),
                callout: e.isActive('callout'),
                calloutKind:
                    (e.getAttributes('callout').kind as
                        | CalloutKind
                        | undefined) ?? 'event',
                calloutTag: String(e.getAttributes('callout').tag ?? ''),
                canUndo: e.can().undo(),
                canRedo: e.can().redo(),
            },
    });

    const run = (fn: (e: Editor) => void) => editor && fn(editor);

    const off = !editor || !state;

    const key = (chord: string) => hotkeyLabel(chord, mac);

    const insertToken = (color: 'green' | 'red') =>
        run((e) =>
            e
                .chain()
                .focus()
                .insertContent({ type: 'token', attrs: { color } })
                .run()
        );

    return (
        <div
            className="sb-toolbar sb-etool"
            role="toolbar"
            aria-label={t('formatting')}
            onMouseDown={keepSelection}
        >
            <HudToolTile
                variant="compact"
                label={{ name: t('bold'), hotkey: key('Mod-b') }}
                icon={Bold}
                state={{ active: !!state?.bold, disabled: off }}
                onClick={() => run((e) => e.chain().focus().toggleBold().run())}
            />
            <HudToolTile
                variant="compact"
                label={{ name: t('italic'), hotkey: key('Mod-i') }}
                icon={Italic}
                state={{ active: !!state?.italic, disabled: off }}
                onClick={() =>
                    run((e) => e.chain().focus().toggleItalic().run())
                }
            />
            <Separator />
            <HudToolTile
                variant="compact"
                label={{ name: t('subheading'), hotkey: key('Mod-Alt-3') }}
                icon={Heading3}
                state={{ active: !!state?.h3, disabled: off }}
                onClick={() =>
                    run((e) =>
                        e.chain().focus().toggleHeading({ level: 3 }).run()
                    )
                }
            />
            <HudToolTile
                variant="compact"
                label={{ name: t('list'), hotkey: key('Mod-Shift-8') }}
                icon={List}
                state={{ active: !!state?.list, disabled: off }}
                onClick={() =>
                    run((e) => e.chain().focus().toggleBulletList().run())
                }
            />
            <Separator />
            <HudToolTile
                variant="compact"
                label={{
                    name: t('secret'),
                    hotkey: key(EDITOR_HOTKEYS.secret),
                }}
                icon={VenetianMask}
                state={{ active: !!state?.secret, disabled: off }}
                onClick={() => run(toggleSecret)}
            />
            <Separator />
            <HudToolTile
                variant="compact"
                label={{
                    name: t('readAloud'),
                    hint: tHints('readAloud'),
                    hotkey: key(EDITOR_HOTKEYS.readAloud),
                }}
                icon={Megaphone}
                state={{ active: !!state?.read, disabled: off }}
                onClick={() => run(toggleReadAloud)}
            />
            <HudToolTile
                variant="compact"
                label={{
                    name: t('say'),
                    hint: tHints('say'),
                    hotkey: key(mac ? SAY_HOTKEY_MAC : EDITOR_HOTKEYS.say),
                }}
                icon={MessageSquareQuote}
                state={{ active: !!state?.say, disabled: off }}
                onClick={() => run(toggleSay)}
            />
            <SelectField
                aria-label={t('callout')}
                disabled={off}
                value={state?.callout ? state.calloutKind : ''}
                onValueChange={(v) => {
                    picked.current = true;
                    run((e) => {
                        const kind = v as CalloutKind | '';

                        if (!kind)
                            return void e.chain().focus().lift('callout').run();

                        if (e.isActive('callout'))
                            return void e
                                .chain()
                                .focus()
                                .updateAttributes('callout', { kind })
                                .run();

                        e.chain()
                            .focus()
                            .toggleWrap('callout', {
                                kind,
                                tag: tCallouts(kind),
                            })
                            .run();
                    });
                }}
                // Radix hands focus back to the trigger; after a pick typing must go on in the cell
                onCloseAutoFocus={(ev) => {
                    if (!picked.current || !editor) return;

                    picked.current = false;
                    ev.preventDefault();
                    editor.view.focus();
                }}
                allowNone
                noneLabel={t('calloutPlaceholder')}
                options={CALLOUT_KINDS.map((k) => ({
                    value: k,
                    label: tCallouts(k),
                }))}
                triggerClassName="min-h-9 w-auto rounded-sm border-[var(--rule)] bg-[var(--page)] px-2 py-1.5 text-sm text-[var(--ink)] shadow-none data-[size=default]:h-9 dark:bg-[var(--page)] dark:hover:bg-[var(--page)]"
            />
            {state?.callout && (
                <Input
                    aria-label={t('calloutTitle')}
                    value={state.calloutTag}
                    maxLength={120}
                    onChange={(ev) =>
                        run((e) =>
                            e
                                .chain()
                                .updateAttributes('callout', {
                                    tag: ev.target.value,
                                })
                                .run()
                        )
                    }
                />
            )}
            <Separator />
            <HudToolTile
                variant="compact"
                label={{ name: t('greenToken') }}
                icon={GreenToken}
                state={{ disabled: off }}
                onClick={() => insertToken('green')}
            />
            <HudToolTile
                variant="compact"
                label={{ name: t('redToken') }}
                icon={RedToken}
                state={{ disabled: off }}
                onClick={() => insertToken('red')}
            />
            <Separator />
            <HudToolTile
                variant="compact"
                label={{ name: t('table') }}
                icon={Table}
                state={{ disabled: off }}
                onClick={() =>
                    run((e) =>
                        e
                            .chain()
                            .focus()
                            .insertTable({
                                rows: 3,
                                cols: 2,
                                withHeaderRow: false,
                            })
                            .run()
                    )
                }
            />
            <HudToolTile
                variant="compact"
                label={{ name: t('mention'), hotkey: '@' }}
                icon={AtSign}
                state={{ disabled: off }}
                onClick={() =>
                    run((e) => e.chain().focus().insertContent('@').run())
                }
            />
            <HudToolTile
                variant="compact"
                label={{
                    name: t('acquaintance'),
                    hint: tHints('acquaintance'),
                }}
                icon={Contact}
                state={{
                    active: !!state?.acquaintance,
                    disabled: off || !onAcquaintance,
                }}
                onClick={() => onAcquaintance?.()}
            />
            <Separator />
            <HudToolTile
                variant="compact"
                label={{ name: t('undo'), hotkey: key('Mod-z') }}
                icon={Undo2}
                state={{ disabled: off || !state?.canUndo }}
                onClick={() => run((e) => e.chain().focus().undo().run())}
            />
            <HudToolTile
                variant="compact"
                label={{ name: t('redo'), hotkey: key('Mod-Shift-z') }}
                icon={Redo2}
                state={{ disabled: off || !state?.canRedo }}
                onClick={() => run((e) => e.chain().focus().redo().run())}
            />
        </div>
    );
}
