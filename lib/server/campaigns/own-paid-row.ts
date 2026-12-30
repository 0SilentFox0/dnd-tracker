import { ownPayOf } from '@/lib/utils/battle/spell/pay/own-pay';
import type { Ruleset } from '@/lib/utils/rules/schema';
import { SpellCastingTimeSchema } from '@/lib/utils/spells/model/schema';

export const isOwnPaidRow = (
    rules: Pick<Ruleset, 'system'>,
    { id, level, casting }: { id: string; level: number; casting?: unknown }
): boolean =>
    !!ownPayOf(rules, {
        id,
        level,
        casting: SpellCastingTimeSchema.safeParse(casting).data,
    });
