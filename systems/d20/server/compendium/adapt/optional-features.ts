import { effectiveEdition } from '../adapters/shared';
import { type AdaptState, isEnabled } from './state';

import { canonicalKey, issue } from '@/lib/server/systems/kit/compendium';
import { array, object, str } from '@/lib/utils/common/records/json-read';

export function adaptOptionalFeatures(state: AdaptState) {
    if (!isEnabled(state, 'optionalfeature')) return;

    array(state.root.optionalfeature)
        .map(object)
        .forEach((row, i) => {
            const key = canonicalKey(
                'optionalfeature',
                str(row.name),
                str(row.source),
                effectiveEdition(row.edition, state.meta.edition)
            );

            if (!state.usedOptionals.has(key))
                state.issues.push(
                    issue(
                        'OPTIONAL_FEATURE_WITHOUT_OWNER',
                        `optionalfeature[${i}]`,
                        'warning'
                    )
                );
        });
}
