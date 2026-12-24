// Core kit for the API clients of systems.
export type { SystemOpBody } from './battle-ops';
export {
    ApiError,
    campaignDelete,
    campaignGet,
    campaignPatch,
    campaignPost,
    campaignPut,
    createCampaignCrudApi,
} from './client';
export { systemPath } from './system';
