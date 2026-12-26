import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';

import {
    toggleReadAloud,
    toggleSay,
    toggleSecret,
} from './block-commands';

import { EDITOR_HOTKEYS, SAY_HOTKEY_MAC } from '@/lib/constants/editor-hotkeys';
import { isMacPlatform, matchesChord } from '@/lib/utils/common/browser/hotkey';

// not addKeyboardShortcuts: ProseMirror gives up the physical-key fallback for Ctrl+Alt on Windows
export const BlockHotkeys = Extension.create({
    name: 'blockHotkeys',
    addProseMirrorPlugins() {
        const { editor } = this;

        return [
            new Plugin({
                props: {
                    handleKeyDown: (_view, e) => {
                        if (matchesChord(e, EDITOR_HOTKEYS.secret))
                            toggleSecret(editor);
                        else if (matchesChord(e, EDITOR_HOTKEYS.readAloud))
                            toggleReadAloud(editor);
                        else if (
                            matchesChord(e, EDITOR_HOTKEYS.say) ||
                            (isMacPlatform() && matchesChord(e, SAY_HOTKEY_MAC))
                        )
                            toggleSay(editor);
                        else return false;

                        return true;
                    },
                },
            }),
        ];
    },
});
