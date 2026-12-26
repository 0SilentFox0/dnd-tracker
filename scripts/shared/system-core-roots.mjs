// Core paths a system may import; read by the ratchet and by ESLint `systems-kit/zone`
import { SYSTEM_UI_KIT } from './ui-layers.mjs';

const ALLOWED_ROOTS = [
    '@/lib/utils/battle/kit',
    '@/lib/utils/systems-kit',
    '@/lib/utils/common',
    '@/lib/utils/rules/systems',
    '@/lib/server/systems/types',
    '@/lib/server/systems/lookup',
    '@/types',
    '@/lib/constants',
    // translation data, not core code
    '@/messages',
];

/** The index is the public path of the choice engine, a deeper path still counts */
const ALLOWED_EXACT = ['@/lib/utils/characters/choices'];

/** What `ui-layers/zone` gives to system UI: the kits and the domain-free bottom of core */
const UI_ALLOWED_ROOTS = [
    '@/components/ui',
    '@/components/hud',
    '@/components/common',
    '@/components/systems/types',
    '@/lib/hooks/common',
    '@/lib/hooks/systems-kit',
];

const UI_ALLOWED_EXACT = ['@/lib/utils', ...SYSTEM_UI_KIT];

const UI_LAYERS = ['ui', 'hooks'];

/** Server code: never from a layer whose files reach the client */
const SERVER_KIT = '@/lib/server/systems/kit';

const CLIENT_LAYERS = ['rules', 'ui', 'hooks', 'api'];

const API_KIT = '@/lib/api/systems-kit';

const API_LAYERS = ['api', 'hooks'];

const under = (roots, spec) =>
    roots.some((root) => spec === root || spec.startsWith(`${root}/`));

export const isAllowedCorePath = (spec, layer = 'rules') =>
    spec.startsWith('@/systems/') ||
    under(ALLOWED_ROOTS, spec) ||
    ALLOWED_EXACT.includes(spec) ||
    (!CLIENT_LAYERS.includes(layer) && under([SERVER_KIT], spec)) ||
    (API_LAYERS.includes(layer) && spec === API_KIT) ||
    (UI_LAYERS.includes(layer) &&
        (under(UI_ALLOWED_ROOTS, spec) || UI_ALLOWED_EXACT.includes(spec)));

/** `systems/<id>/<layer>/...`; files next to `index.ts` are the layer `root` */
export const layerOfFile = (file) => {
    const parts = file.split('/');

    return parts.length > 3 ? parts[2] : 'root';
};
