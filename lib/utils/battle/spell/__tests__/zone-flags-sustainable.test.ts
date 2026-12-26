import { describe, expect, it } from 'vitest';
import { z } from 'zod';

import { zoneFlagsOf } from '@/lib/utils/battle/spell/zones/flags';
import { zoneSchema } from '@/lib/utils/spells/model/zone/schema-factory';

describe('zone.sustainable', () => {
    it('passes the schema and is copied to the runtime zone', () => {
        const zone = zoneSchema(z.number()).parse({ sustainable: true });

        expect(zoneFlagsOf(zone as never)).toEqual({ sustainable: true });
    });
});
