import { z } from 'zod';

import { zodErrorMap } from '@/lib/i18n/translate/zod-errors';

z.config({ customError: zodErrorMap });
