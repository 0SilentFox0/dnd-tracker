let open = 0;

/** Marks the terrain editor overlay as open (refcounted); returns the release function. */
export function markTerrainEditorOpen(): () => void {
    open += 1;

    let released = false;

    return () => {
        if (released) return;

        released = true;
        open -= 1;
    };
}

/** Page-level hotkey listeners return early while this is true. */
export function isTerrainEditorOpen(): boolean {
    return open > 0;
}
