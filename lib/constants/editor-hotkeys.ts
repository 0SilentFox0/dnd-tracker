export const EDITOR_HOTKEYS = {
    secret: 'Mod-Shift-x',
    readAloud: 'Mod-Alt-r',
    say: 'Mod-Alt-q',
    save: 'Mod-s',
} as const;

// macOS takes Cmd+Option+Q for quitting the app, so the advertised chord there uses Control
export const SAY_HOTKEY_MAC = 'Ctrl-Alt-q';
