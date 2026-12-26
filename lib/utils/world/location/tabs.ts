import type { RichDoc } from '@/types/campaign/scenario';
import type {
    LocationCollected,
    LocationFacts,
    LocationTab,
} from '@/types/campaign/world-location';

export const hasDoc = (doc: RichDoc) => doc.content.length > 0;

export const hasCollected = (c: LocationCollected) =>
    !!c.childMap ||
    c.markers.length > 0 ||
    c.quests.length > 0 ||
    !!c.enemies?.length ||
    !!c.scenes?.length;

export const hasFacts = (f: LocationFacts) =>
    f.tags.length > 0 || f.fields.length > 0 || hasDoc(f.text);

export function visibleLocationTabs(input: {
    canEdit: boolean;
    facts: LocationFacts;
    inside: RichDoc;
    collected: LocationCollected;
    dm?: boolean;
}): LocationTab[] {
    if (input.canEdit)
        return input.dm
            ? ['lore', 'facts', 'inside', 'notes', 'settings']
            : ['lore', 'facts', 'inside'];

    const tabs: LocationTab[] = ['lore'];

    if (hasFacts(input.facts)) tabs.push('facts');

    if (hasDoc(input.inside) || hasCollected(input.collected))
        tabs.push('inside');

    return tabs;
}
