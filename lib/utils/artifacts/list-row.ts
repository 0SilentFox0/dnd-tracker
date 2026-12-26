import type {
    ArtifactListItem,
    ArtifactListRow,
} from '@/types/content/artifacts';

// two lines of the widest catalog row (--container-page tops out at 160rem) with a margin
export const ROW_DESCRIPTION_LENGTH = 900;

function clamped(text: string): string {
    const flat = text.replace(/\s+/g, ' ').trim();

    if (flat.length <= ROW_DESCRIPTION_LENGTH) return flat;

    const space = flat.lastIndexOf(' ', ROW_DESCRIPTION_LENGTH);

    return `${flat.slice(0, space > 0 ? space : ROW_DESCRIPTION_LENGTH)}…`;
}

export function artifactListRow({
    modifiers: _,
    ...item
}: ArtifactListItem): ArtifactListRow {
    // a set card shows the whole text, only the ungrouped row clamps it
    return item.setId || !item.description
        ? item
        : { ...item, description: clamped(item.description) };
}
