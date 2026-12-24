import { adaptBooks } from './adapt/books';
import { finalizeAdapted } from './adapt/finalize';
import { adaptOptionalFeatures } from './adapt/optional-features';
import { createAdaptState } from './adapt/state';
import { attachSubclasses } from './adapt/subclasses';
import { attachSubraces } from './adapt/subraces';
import { adaptTopLevel } from './adapt/top-level';

import type {
    AdaptedCompendium,
    AdaptOptions,
    Compendium,
} from '@/lib/server/systems/kit/compendium';


export function adaptCompendium(
    root: Compendium,
    options: AdaptOptions = {}
): AdaptedCompendium {
    const state = createAdaptState(root, options);

    adaptTopLevel(state);
    attachSubclasses(state);
    attachSubraces(state);
    adaptBooks(state);
    adaptOptionalFeatures(state);

    return finalizeAdapted(state);
}
