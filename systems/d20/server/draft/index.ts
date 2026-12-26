import type { SystemDrafts } from '@/lib/server/systems/types';

export const D20_DRAFTS: SystemDrafts = {
    generates: true,
    create: async (...args) =>
        (await import('./create-draft')).createD20Draft(...args),
    update: async (...args) =>
        (await import('./update-draft')).updateD20Draft(...args),
    kit: async (input) => (await import('./draft-kit')).draftKit(input),
    kitArtifacts: async (campaignId) =>
        (await import('./draft-kit')).kitArtifacts(campaignId),
    editInitial: async (row, rules) =>
        (await import('./draft-initial')).draftInitial(row, rules),
};
