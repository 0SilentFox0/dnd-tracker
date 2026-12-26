import { SPELL_GROUP_FALLBACK_COLOR } from '@/lib/constants/spells/groups';
import { getSpellGroupIcon } from '@/lib/utils/spells/spell-icons';

export function SpellGroupGlyph({
    color,
    icon,
}: {
    color?: string | null;
    icon?: string | null;
}) {
    const Icon = getSpellGroupIcon({ icon });

    return (
        <Icon
            className="size-1/2"
            style={{ color: color ?? SPELL_GROUP_FALLBACK_COLOR }}
        />
    );
}
