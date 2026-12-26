import type {
    AssembledRow,
    CompendiumServer,
} from '@/lib/server/systems/kit/compendium';
import { array, object } from '@/lib/utils/common/records/json-read';

const startLevel = (subclass: unknown) =>
    Math.min(...array(object(subclass).features).map((f) => Number(object(f).level)));

/** The level at which the subclasses of the source start: a feature the DM added to one does not move it */
export function completeSubclassLevel({
    body,
    parts,
    stored,
}: AssembledRow): ReturnType<NonNullable<CompendiumServer['complete']>> {
    const own = array(body.subclasses);

    if (!own.length || body.subclassLevel) return {};

    const fromSource = parts.flatMap((part) => array(part.subclasses));

    const [level, ...others] = (fromSource.length ? fromSource : own).map(
        startLevel
    );

    const agreed =
        Number.isInteger(level) &&
        level > 0 &&
        level <= 20 &&
        others.every((l) => l === level);

    const subclassLevel = agreed ? level : stored?.subclassLevel;

    return subclassLevel
        ? { fields: { subclassLevel } }
        : { error: 'SUBCLASS_LEVEL_REQUIRED' };
}
