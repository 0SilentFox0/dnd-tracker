import { stripSecrets } from '@/lib/utils/world/visibility/strip-secrets';
import type { LocationPage, LocationPageForPlayer } from '@/types/campaign/world-location';

export const toPlayerPage = (page: LocationPage): LocationPageForPlayer => ({
    markerId: page.markerId,
    bannerUrl: page.bannerUrl,
    gallery: page.gallery,
    kind: page.kind,
    lore: stripSecrets(page.lore),
    facts: {
        tags: page.facts.tags,
        fields: page.facts.fields,
        text: stripSecrets(page.facts.text),
    },
    inside: stripSecrets(page.inside),
    version: page.version,
});
