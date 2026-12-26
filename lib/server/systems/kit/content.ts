// Core kit for systems, server campaign content.
export { lockCampaignArtifacts } from '@/lib/server/artifacts/lock';
export {
    persistIcon,
    persistInlineImage,
} from '@/lib/server/artifacts/persist-icon';
export { jsonContent } from '@/lib/server/assistant/actions/content-snapshot';
export { assertCan } from '@/lib/server/content/access';
export { assertUnchanged } from '@/lib/server/content/assert-unchanged';
export { detachRefs } from '@/lib/server/content/detach-refs';
export type { SyncDb } from '@/lib/server/templates/sync/context';
