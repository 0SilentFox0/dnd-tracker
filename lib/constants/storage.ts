export const YEAR_CACHE_SECONDS = '31536000';

/** A 5 MB image as a base64 data: URL, characters */
export const IMAGE_DATA_URL_MAX = 7 * 1024 * 1024;

/** Images shipped in /public that rich content may reference without being uploaded to project Storage. */
export const BUNDLED_STATIC_ASSET =
    /^\/(?:battle-maps|example-demo\/maps)\/[\w.-]+\.(?:svg|webp|jpe?g|png)$/;

export const ICON_BUCKETS = [
    'unit-icons',
    'spell-icons',
    'artifact-icons',
    'class-icons',
    'race-icons',
    'skill-icons',
    'main-skill-icons',
    'background-icons',
    'feature-icons',
    'feat-icons',
    'career-icons',
] as const;

/** Object-path prefix of template icons shared between campaigns: immutable, hash-addressed, never deleted. */
export const SHARED_ASSET_PREFIX = 'sets/';

/** Stable, hash-addressed template icon paths: `templates/<templateKey>/<kind>/<slug>-<sha8>.webp`. */
export const TEMPLATE_ASSET_PREFIX = 'templates/';
