import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

import { listSourceFiles } from './helpers/type-escapes';

const ADMIN = 'platform admin guard: it has no wrapper and answers 404';

const AUTH_USER = 'needs the fresh auth user: no wrapper for that guard';

const OWN_CATCH = 'answers its own errors, which the wrapper would replace';

const NO_CATCH =
    'no catch of its own: a wrapper would give a throw another answer';

const HELPER = 'a guard helper: hands back the access, not a route answer';

/** Routes go through `withDM` / `withAccess` / `withUser` / `withBody` / `guarded`. The counts only shrink */
const DIRECT: Record<string, [number, string]> = {
    'app/api/account/route.ts': [1, AUTH_USER],
    'app/api/admin/campaigns/[id]/route.ts': [1, ADMIN],
    'app/api/admin/feedback/[id]/route.ts': [2, ADMIN],
    'app/api/admin/feedback/route.ts': [1, ADMIN],
    'app/api/admin/overview/route.ts': [1, ADMIN],
    'app/api/admin/security/route.ts': [1, ADMIN],
    'app/api/admin/users/[id]/route.ts': [1, ADMIN],
    'app/api/admin/users/route.ts': [1, ADMIN],
    'app/api/billing/checkout/route.ts': [1, AUTH_USER],
    'app/api/campaigns/[id]/ai/ai-handlers/guard.ts': [1, HELPER],
    'app/api/campaigns/[id]/characters/[characterId]/draft/update-draft.ts': [
        1,
        NO_CATCH,
    ],
    'app/api/campaigns/[id]/characters/[characterId]/draft/withdraw-draft.ts': [
        1,
        NO_CATCH,
    ],
    'app/api/campaigns/[id]/characters/draft/backstory/generate-backstory.ts': [
        1,
        NO_CATCH,
    ],
    'app/api/campaigns/[id]/characters/draft/create-draft.ts': [1, NO_CATCH],
    'app/api/campaigns/[id]/characters/draft/draft-ai-guard.ts': [1, HELPER],
    'app/api/campaigns/[id]/characters/draft/portraits/read-portraits.ts': [
        1,
        NO_CATCH,
    ],
    'app/api/campaigns/[id]/demo/reset/reset-handler.ts': [1, OWN_CATCH],
    'app/api/campaigns/[id]/maps/[mapId]/clone/route.ts': [1, OWN_CATCH],
    'app/api/campaigns/[id]/maps/[mapId]/route.ts': [
        3,
        'two answer their own errors, the read has no catch',
    ],
    'app/api/campaigns/[id]/maps/[mapId]/tiles/route.ts': [1, NO_CATCH],
    'app/api/campaigns/[id]/maps/route.ts': [
        2,
        'the write answers its own errors, the read has no catch',
    ],
    'app/api/campaigns/[id]/route.ts': [
        1,
        'delete: the route-guard walk must see the owner check behind it',
    ],
    'app/api/campaigns/[id]/save-as-template/route.ts': [1, OWN_CATCH],
    'app/api/campaigns/[id]/scenario/[pageId]/sections/[sectionId]/section-handler.ts':
        [1, OWN_CATCH],
    'app/api/campaigns/import/route.ts': [1, AUTH_USER],
    'app/api/campaigns/join/route.ts': [1, AUTH_USER],
    'app/api/campaigns/route.ts': [1, AUTH_USER],
    'app/api/onboarding/flags/route.ts': [1, NO_CATCH],
    'app/api/ops/alerts/[rule]/mute/route.ts': [1, ADMIN],
    'app/api/ops/alerts/route.ts': [1, ADMIN],
    'app/api/ops/db-top/route.ts': [1, ADMIN],
    'app/api/ops/series/route.ts': [1, ADMIN],
    'app/api/ops/summary/route.ts': [1, ADMIN],
    'app/api/ops/test-notify/route.ts': [1, ADMIN],
    'lib/ai/context-http.ts': [1, OWN_CATCH],
    'lib/server/admin/run-user-action.ts': [1, ADMIN],
    'lib/server/assistant/http.ts': [2, OWN_CATCH],
    'lib/server/battle-maps/library-access.ts': [1, HELPER],
    'lib/server/battles/http.ts': [1, OWN_CATCH],
    'lib/server/scenario/read-scenario.ts': [1, OWN_CATCH],
    'lib/server/characters/core/read-sheet.ts': [
        1,
        'asks only when no actor is given',
    ],
    'lib/server/races/read-races.ts': [1, 'asks only when no actor is given'],
    'lib/server/world/trail-handlers.ts': [
        1,
        'the wrapper would add a second function over the length limit',
    ],
    'lib/server/sessions/handlers.ts': [1, 'no wrapper for the non-demo DM'],
    'lib/server/show/ephemeral-access.ts': [2, HELPER],
};

const CALL =
    /await require(Auth|AuthUser|CampaignAccess|DM|NonDemoDM|LiveNonDemoDM|PlatformAdmin)\(/g;

const directCalls = () =>
    Object.fromEntries(
        listSourceFiles(['app', 'lib', 'systems'])
            .filter(
                (file) =>
                    !file.startsWith('lib/utils/api/') &&
                    !file.includes('__tests__')
            )
            .map((file) => [
                file,
                fs
                    .readFileSync(path.join(process.cwd(), file), 'utf8')
                    .match(CALL)?.length ?? 0,
            ])
            .filter(([, count]) => count)
    );

describe('direct guard calls', () => {
    it('are only the listed ones, and the list only shrinks', () => {
        expect(directCalls()).toEqual(
            Object.fromEntries(
                Object.entries(DIRECT).map(([file, [count]]) => [file, count])
            )
        );
    });
});
