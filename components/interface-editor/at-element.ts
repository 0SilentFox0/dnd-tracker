/** Where a refusal about a pressed control is shown; works for a keyboard press too */
export function atElement(e: { currentTarget: Element }) {
    const { left, top } = e.currentTarget.getBoundingClientRect();

    return { x: left, y: top };
}
