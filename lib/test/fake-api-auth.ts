import * as real from '../utils/api/api-auth';
import { fakeableFunctions } from './fake-modules';

export type * from '../utils/api/api-auth';

export const {
    accessCampaign,
    loadMembership,
    membershipAccess,
    requireAuth,
    requireAuthUser,
    requireCampaignAccess,
    requireDM,
} = fakeableFunctions('@/lib/utils/api/api-auth', real);
