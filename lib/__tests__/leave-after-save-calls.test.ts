import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { listSourceFiles } from './helpers/type-escapes';

const OPEN = 'opens a page: nothing was saved';

const CANCEL = 'cancel: the person gives the form up';

const GONE = 'after a delete: nothing is left to stay on';

const JOINED = 'after a join or a start from a page with no draft';

const URL_STATE = 'the query of the same page';

const LEAVE = 'the shared way out itself';

/** After a save a page is left through `useNavigateFresh`, which asks about the other drafts. The counts only shrink */
const DIRECT: Record<string, [number, string]> = {
    'app/(app)/campaigns/[id]/dm/scenario/page-client.tsx': [1, OPEN],
    'app/(app)/campaigns/[id]/dm/show/[deckId]/page-client.tsx': [1, JOINED],
    'app/(app)/campaigns/[id]/dm/show/page-client.tsx': [2, JOINED],
    'app/(app)/not-found.tsx': [1, OPEN],
    'components/admin/users/UserDeleteDialog.tsx': [1, GONE],
    'components/artifacts/form/ArtifactEditForm.tsx': [1, GONE],
    'components/billing/PlanUpsellListener.tsx': [1, OPEN],
    'components/campaigns/join/JoinByLinkPanel.tsx': [1, JOINED],
    'components/campaigns/join/JoinCampaignDialog.tsx': [1, JOINED],
    'components/rules/useRulesSection.ts': [2, URL_STATE],
    'components/scenario/editor/inspector/usePageSaving.ts': [1, GONE],
    'components/scenario/graph/ScenarioGraph.tsx': [1, OPEN],
    'components/scenario/page/useSceneKeys.ts': [1, OPEN],
    'components/spells/form/forms/SpellEditForm.tsx': [1, GONE],
    'lib/hooks/battle-maps/library/useMapLibrary.ts': [
        2,
        'opens the map just made from a list with no draft',
    ],
    'lib/hooks/billing/useCheckoutReturn.ts': [1, URL_STATE],
    'lib/hooks/campaigns/useCampaignMutations.ts': [1, GONE],
    'lib/hooks/characters/editor/useProfileEditor.ts': [1, GONE],
    'lib/hooks/characters/useWithdrawDraft.ts': [1, GONE],
    'lib/hooks/common/page/useNavigateFresh.ts': [1, LEAVE],
    'lib/hooks/common/confirm/useUnsavedChangesGuard.ts': [1, LEAVE],
    'lib/hooks/feats/useFeatForm.ts': [1, CANCEL],
    'lib/hooks/races/form/useRaceForm.ts': [1, CANCEL],
    'lib/hooks/spells/groups/useSpellGroupForm.ts': [1, CANCEL],
    'lib/hooks/spells/groups/useSpellGroupsList.ts': [1, OPEN],
    'lib/hooks/units/form/useUnitEditForm.ts': [1, GONE],
    'systems/d20/hooks/backgrounds/useBackgroundForm.ts': [1, CANCEL],
    'systems/d20/hooks/classes/useClassForm.ts': [1, CANCEL],
    'systems/skilltrees/hooks/useMainSkillForm.ts': [1, CANCEL],
    'systems/skilltrees/hooks/useSkillForm.ts': [1, CANCEL],
    'systems/wfrpcareers/ui/careers/CareerEditPage.tsx': [
        2,
        'one after a delete, one cancel',
    ],
    'systems/wfrpcareers/ui/dm/CareersPage.tsx': [1, URL_STATE],
};

const CALL = /router\.(push|replace)\(/g;

const directCalls = () =>
    Object.fromEntries(
        listSourceFiles(['app', 'components', 'lib', 'systems'])
            .filter((file) => !file.includes('__tests__'))
            .map((file) => [
                file,
                fs
                    .readFileSync(path.join(process.cwd(), file), 'utf8')
                    .match(CALL)?.length ?? 0,
            ])
            .filter(([, count]) => count)
    );

describe('leaving a page', () => {
    it('after a save goes through useNavigateFresh: the direct calls are only the listed ones', () => {
        expect(directCalls()).toEqual(
            Object.fromEntries(
                Object.entries(DIRECT).map(([file, [count]]) => [file, count])
            )
        );
    });
});
