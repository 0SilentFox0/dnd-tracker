import * as real from '../utils/api/api-auth';
import { fakeableFunctions } from './fake-modules';

export type * from '../utils/api/api-auth';

export const {
    requireAuth,
    requireAuthUser,
    requireCampaignAccess,
    requireDM,
    requireCampaignDMOrDemoAccess,
} = fakeableFunctions('@/lib/utils/api/api-auth', real);
