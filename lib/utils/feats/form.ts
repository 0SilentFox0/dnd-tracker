import type { FeatEntryForm } from '@/types/content/feats';

export const buildFeatPayload = (form: FeatEntryForm): FeatEntryForm => ({
    ...form,
    name: form.name.trim(),
    icon: form.icon?.trim() || null,
    description: form.description?.trim() || null,
});
