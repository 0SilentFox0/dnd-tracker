/** Chords are written the ProseMirror way: `Mod-Shift-x`; `Mod` is Cmd on macOS and Ctrl elsewhere. */

export const isMacPlatform = () =>
    typeof navigator !== 'undefined' &&
    /Mac|iP(hone|[oa]d)/.test(navigator.platform);

function parse(chord: string) {
    const parts = chord.split('-');

    const key = parts.pop() as string;

    return { key, has: (mod: string) => parts.includes(mod) };
}

export function matchesChord(e: KeyboardEvent, chord: string): boolean {
    const mac = isMacPlatform();

    const { key, has } = parse(chord);

    if (
        e.ctrlKey !== (has('Ctrl') || (has('Mod') && !mac)) ||
        e.metaKey !== (has('Mod') && mac) ||
        e.altKey !== has('Alt') ||
        e.shiftKey !== has('Shift')
    )
        return false;

    // AltGr is reported as Ctrl+Alt on Windows; leave the characters it types (e.g. @) alone
    if (
        !mac &&
        e.getModifierState?.('AltGraph') &&
        e.key.length === 1 &&
        !/\p{L}/u.test(e.key)
    )
        return false;

    // a Latin letter wins (AZERTY, Dvorak); Cyrillic and Option characters fall back to the physical key
    const pressed = /^[a-z]$/i.test(e.key) ? e.key : e.code.replace(/^Key/, '');

    return pressed.toLowerCase() === key.toLowerCase();
}

export function hotkeyLabel(chord: string, mac: boolean): string {
    const { key, has } = parse(chord);

    const shown = key === 'Escape' ? 'Esc' : key.toUpperCase();

    if (mac)
        return [
            has('Ctrl') ? '⌃' : '',
            has('Alt') ? '⌥' : '',
            has('Shift') ? '⇧' : '',
            has('Mod') ? '⌘' : '',
            shown,
        ].join('');

    return [
        (has('Mod') || has('Ctrl')) && 'Ctrl',
        has('Alt') && 'Alt',
        has('Shift') && 'Shift',
        shown,
    ]
        .filter(Boolean)
        .join('+');
}
