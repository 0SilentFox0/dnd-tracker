import type { RichDoc } from '@/types/scenario';

export interface PageField {
    key: string;
    value: string;
}

export interface PageFacts {
    tags: string[];
    fields: PageField[];
    text: RichDoc;
}
