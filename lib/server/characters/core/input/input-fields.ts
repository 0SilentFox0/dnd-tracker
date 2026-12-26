import { z } from 'zod';

import { BACKGROUND_MAX } from '@/lib/constants/characters';
import { IMAGE_DATA_URL_MAX } from '@/lib/constants/platform/storage';
import { boundedRecord } from '@/lib/utils/common/records/bounded-record';

/** Twelve class names of up to 100 characters joined with their levels */
const classLabel = z.string().max(1500);

const name = z.string().max(200);

const words = z.array(z.string().max(200)).max(100);

/** Bounded fields of a hero row, shared by create and update. */
export const characterFields = {
    class: classLabel,
    subclass: classLabel,
    race: name,
    subrace: name,
    alignment: name,
    background: z.string().max(BACKGROUND_MAX),
    avatar: z.string().max(IMAGE_DATA_URL_MAX),
    controlledBy: z.string().max(100),
    personalSkillId: z.string().max(100),
    savingThrows: boundedRecord(z.boolean(), 30),
    spellSlots: boundedRecord(
        z.object({ max: z.number(), current: z.number() }),
        30
    ),
    knownSpells: z.array(z.string().max(200)).max(2000),
    languages: words,
    immunities: words,
    proficiencies: boundedRecord(z.array(z.string().max(100)).max(50), 20),
};
