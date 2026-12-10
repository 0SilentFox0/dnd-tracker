import { isTranslatable, type TextClass } from './catalog';
import {
    type KeyedSite,
    type KeyedString,
    mapKeyed,
    type TranslationsV2,
} from './keys';
import { translateAt } from './overlay';

export const PROFILE_KINDS = ['unitProfiles', 'spellProfiles'] as const;

export type ProfileKind = (typeof PROFILE_KINDS)[number];

export const PROFILE_KIND: ProfileKind = 'unitProfiles';

export const profileKeyOf = (
    kind: ProfileKind,
    slug: string,
    fieldPath: string
) => `${kind}/${slug}/${fieldPath}`;

export interface ProfileText {
    lore: unknown;
    facts: unknown;
}

const IMAGE_TEXT_KEYS = ['alt', 'caption', 'title'];

const isDocRoot = (path: readonly string[]) =>
    path[0] === 'lore' || (path[0] === 'facts' && path[1] === 'text');

/** Path omits array indices; node `type`, `attrs` (except image captions) and `marks` are never text. */
export function profileClassOf(
    key: string,
    path: readonly string[]
): TextClass | null {
    if (path[0] === 'facts' && path[1] === 'tags') return 'n';

    if (path[0] === 'facts' && path[1] === 'fields')
        return path.length === 3 && key === 'key'
            ? 'n'
            : path.length === 3 && key === 'value'
              ? 'd'
              : null;

    if (!isDocRoot(path) || path.includes('marks')) return null;

    if (path.includes('attrs'))
        return IMAGE_TEXT_KEYS.includes(key) ? 'd' : null;

    return key === 'text' ? 'd' : null;
}

const classOfSite = ({ key, path, text }: KeyedSite) => {
    const cls = profileClassOf(key, path);

    return cls && isTranslatable(text) ? cls : null;
};

export function profileKeyed(
    slug: string,
    profile: ProfileText,
    kind: ProfileKind = PROFILE_KIND
): KeyedString[] {
    const out: KeyedString[] = [];

    mapKeyed({ lore: profile.lore, facts: profile.facts }, (site) => {
        const cls = classOfSite(site);

        if (cls)
            out.push({
                key: profileKeyOf(kind, slug, site.fieldPath),
                kind,
                slug,
                fieldPath: site.fieldPath,
                cls,
                en: site.text,
            });

        return site.text;
    });

    return out;
}

export function localizeProfile<T extends ProfileText>(
    slug: string,
    profile: T,
    tr: TranslationsV2,
    kind: ProfileKind = PROFILE_KIND
): T {
    const localized = mapKeyed(
        { lore: profile.lore, facts: profile.facts },
        (site) =>
            classOfSite(site)
                ? translateAt(tr, profileKeyOf(kind, slug, site.fieldPath), site.text)
                : site.text
    ) as ProfileText;

    return { ...profile, lore: localized.lore, facts: localized.facts };
}
