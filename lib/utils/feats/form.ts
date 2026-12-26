import type { FeatEntryForm } from '@/types/feats';

export const buildFeatPayload = (form: FeatEntryForm): FeatEntryForm => ({
    ...form,
    name: form.name.trim(),
    icon: form.icon?.trim() || null,
    description: form.description?.trim() || null,
});
