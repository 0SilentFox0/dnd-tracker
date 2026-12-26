import type { ImageUploadPort } from '../types';

import type { DraftStatus } from '@/lib/hooks/common';
import type { PageFacts } from '@/types/campaign/rich-page';
import type { RichDoc } from '@/types/campaign/scenario';

export interface ProfileValues {
    lore: RichDoc;
    facts: PageFacts;
    gallery: string[];
}

export interface ProfileLabels {
    lore: string;
    facts: string;
    gallery: string;
    edit: string;
    done: string;
    emptyLore: string;
    emptyFacts: string;
    tags: string;
}

export interface ProfileDraft<V extends ProfileValues> {
    values: V;
    edit: (patch: Partial<V>) => void;
    status: DraftStatus;
    actions: { reload: () => Promise<unknown> | void };
}

export interface ProfileState<V extends ProfileValues> {
    values: V;
    image: ImageUploadPort;
    update: (patch: Partial<V>) => void;
    canEdit: boolean;
}

export interface ProfileEdit<T> {
    onChange: (value: T) => void;
    image: ImageUploadPort;
}
