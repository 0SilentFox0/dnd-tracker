import { z } from 'zod';

/** `_base` of an editor's body; apart from `edit-patch`, which client entry chunks import without zod */
export const editBaseSchema = z.record(z.string(), z.string()).optional();
