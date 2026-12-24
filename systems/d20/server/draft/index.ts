import type { SystemDrafts } from '@/lib/server/systems/types';

export const D20_DRAFTS: SystemDrafts = {
    create: async (...args) =>
        (await import('./create-draft')).createD20Draft(...args),
    update: async (...args) =>
        (await import('./update-draft')).updateD20Draft(...args),
    kit: async (input) => (await import('./draft-kit')).draftKit(input),
    editInitial: async (row, rules) =>
        (await import('./draft-initial')).draftEditInitial(row, rules),
};
