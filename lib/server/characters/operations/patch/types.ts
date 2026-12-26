import type { NextResponse } from 'next/server';
import type { z } from 'zod';

import type { requireCharacterRecord } from '../../access';

import type { updateCharacterSchema } from '@/lib/server/characters/core/input/update-character-schema';

export type Gate = Exclude<
    Awaited<ReturnType<typeof requireCharacterRecord>>,
    NextResponse
>;

export type Parsed = z.infer<typeof updateCharacterSchema>;

export type Campaign = Gate['access']['campaign'];

export type CharacterRecord = Gate['character'];
