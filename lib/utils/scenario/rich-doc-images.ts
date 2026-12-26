import type { RichDoc, RichNode } from '@/types/campaign/scenario';

const nodeSrcs = (node: RichNode): string[] => [
    ...(node.type === 'image' && typeof node.attrs?.src === 'string'
        ? [node.attrs.src]
        : []),
    ...(node.content ?? []).flatMap(nodeSrcs),
];

export const richDocImageSrcs = (doc: RichDoc): string[] =>
    doc.content.flatMap(nodeSrcs);
