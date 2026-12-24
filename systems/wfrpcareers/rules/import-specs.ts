import { CAREERS_IMPORT } from './import/careers';

import type { ImportSpec } from '@/types/content-import';

export const WFRPCAREERS_IMPORT_SPECS: Record<string, ImportSpec> = {
    careers: CAREERS_IMPORT,
};
