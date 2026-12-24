import { SPEC_RE } from '../characteristics/constants';
import { skillAdvanceKey, skillDef } from './catalog';

/** The advance key of a picked skill and its typed specialisation; null while the pair is not complete */
export function pickedAdvanceKey(
    skill: string,
    spec: string,
    { anySpec = false }: { anySpec?: boolean } = {}
): string | null {
    const def = skillDef(skill);

    if (!def) return null;

    const value = spec.trim().toLowerCase();

    if (def.spec === 'none' || (anySpec && !value))
        return skillAdvanceKey(def.key);

    const known =
        def.spec === 'fixed'
            ? !!def.specs?.includes(value)
            : SPEC_RE.test(value);

    return known ? skillAdvanceKey(def.key, value) : null;
}
