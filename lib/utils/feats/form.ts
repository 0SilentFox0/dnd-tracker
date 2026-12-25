import type { FeatFormData } from '@/types/choices';

export const buildFeatPayload = (form: FeatFormData): FeatFormData => ({
    ...form,
    name: form.name.trim(),
    icon: form.icon?.trim() || null,
    description: form.description?.trim() || null,
});
