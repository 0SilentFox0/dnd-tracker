import type { RichDoc } from '@/types/campaign/scenario';

export interface PageField {
    key: string;
    value: string;
}

export interface PageFacts {
    tags: string[];
    fields: PageField[];
    text: RichDoc;
}
