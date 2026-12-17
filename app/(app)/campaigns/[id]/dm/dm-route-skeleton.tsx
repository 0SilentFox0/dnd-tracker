import AiLoading from '@/app/(app)/campaigns/[id]/dm/ai/loading';
import ArtifactsArtifactidLoading from '@/app/(app)/campaigns/[id]/dm/artifacts/[artifactId]/loading';
import ArtifactsLoading from '@/app/(app)/campaigns/[id]/dm/artifacts/loading';
import ArtifactsNewLoading from '@/app/(app)/campaigns/[id]/dm/artifacts/new/loading';
import BackgroundsBackgroundidLoading from '@/app/(app)/campaigns/[id]/dm/backgrounds/[backgroundId]/loading';
import BackgroundsLoading from '@/app/(app)/campaigns/[id]/dm/backgrounds/loading';
import BattlesLoading from '@/app/(app)/campaigns/[id]/dm/battles/loading';
import BattlesNewLoading from '@/app/(app)/campaigns/[id]/dm/battles/new/loading';
import CharactersCharacteridLoading from '@/app/(app)/campaigns/[id]/dm/characters/[characterId]/loading';
import CharactersLoading from '@/app/(app)/campaigns/[id]/dm/characters/loading';
import CharactersNewLoading from '@/app/(app)/campaigns/[id]/dm/characters/new/loading';
import ClassesClassidLoading from '@/app/(app)/campaigns/[id]/dm/classes/[classId]/loading';
import ClassesLoading from '@/app/(app)/campaigns/[id]/dm/classes/loading';
import CompendiumLoading from '@/app/(app)/campaigns/[id]/dm/compendium/loading';
import FeatsFeatidLoading from '@/app/(app)/campaigns/[id]/dm/feats/[featId]/loading';
import FeatsLoading from '@/app/(app)/campaigns/[id]/dm/feats/loading';
import GraphLoading from '@/app/(app)/campaigns/[id]/dm/graph/loading';
import MainSkillsMainskillidLoading from '@/app/(app)/campaigns/[id]/dm/main-skills/[mainSkillId]/loading';
import MainSkillsLoading from '@/app/(app)/campaigns/[id]/dm/main-skills/loading';
import MapsMapidLoading from '@/app/(app)/campaigns/[id]/dm/maps/[mapId]/loading';
import MapsLoading from '@/app/(app)/campaigns/[id]/dm/maps/loading';
import MusicLoading from '@/app/(app)/campaigns/[id]/dm/music/loading';
import NpcHeroesLoading from '@/app/(app)/campaigns/[id]/dm/npc-heroes/loading';
import RacesRaceidLoading from '@/app/(app)/campaigns/[id]/dm/races/[raceId]/loading';
import RacesLoading from '@/app/(app)/campaigns/[id]/dm/races/loading';
import RuleGroupLoading from '@/app/(app)/campaigns/[id]/dm/rules/[group]/loading';
import RulesLoading from '@/app/(app)/campaigns/[id]/dm/rules/loading';
import ScenarioPageidLoading from '@/app/(app)/campaigns/[id]/dm/scenario/[pageId]/loading';
import ScenarioLoading from '@/app/(app)/campaigns/[id]/dm/scenario/loading';
import ShowDeckidLoading from '@/app/(app)/campaigns/[id]/dm/show/[deckId]/loading';
import ShowLoading from '@/app/(app)/campaigns/[id]/dm/show/loading';
import SkillsSkillidLoading from '@/app/(app)/campaigns/[id]/dm/skills/[skillId]/loading';
import SkillsLoading from '@/app/(app)/campaigns/[id]/dm/skills/loading';
import SkillsNewLoading from '@/app/(app)/campaigns/[id]/dm/skills/new/loading';
import SpellGroupsLoading from '@/app/(app)/campaigns/[id]/dm/spell-groups/loading';
import SpellsSpellidEditLoading from '@/app/(app)/campaigns/[id]/dm/spells/[spellId]/edit/loading';
import SpellsSpellidLoading from '@/app/(app)/campaigns/[id]/dm/spells/[spellId]/loading';
import SpellsLoading from '@/app/(app)/campaigns/[id]/dm/spells/loading';
import SpellsNewLoading from '@/app/(app)/campaigns/[id]/dm/spells/new/loading';
import UnitsUnitidEditLoading from '@/app/(app)/campaigns/[id]/dm/units/[unitId]/edit/loading';
import UnitsUnitidLoading from '@/app/(app)/campaigns/[id]/dm/units/[unitId]/loading';
import UnitsLoading from '@/app/(app)/campaigns/[id]/dm/units/loading';
import UnitsNewLoading from '@/app/(app)/campaigns/[id]/dm/units/new/loading';
import { GenericPageSkeleton } from '@/components/common/skeleton/GenericPageSkeleton';

const SCENES = /^\/(world|battles\/[^/]+)$/;

const ROUTES: [RegExp, () => React.ReactNode][] = [
    [/^\/spells\/[^\/]+\/edit$/, SpellsSpellidEditLoading],
    [/^\/units\/[^\/]+\/edit$/, UnitsUnitidEditLoading],
    [/^\/artifacts\/new$/, ArtifactsNewLoading],
    [/^\/artifacts\/[^\/]+$/, ArtifactsArtifactidLoading],
    [/^\/backgrounds\/[^\/]+$/, BackgroundsBackgroundidLoading],
    [/^\/battles\/new$/, BattlesNewLoading],
    [/^\/characters\/new$/, CharactersNewLoading],
    [/^\/characters\/[^\/]+$/, CharactersCharacteridLoading],
    [/^\/classes\/[^\/]+$/, ClassesClassidLoading],
    [/^\/feats\/[^\/]+$/, FeatsFeatidLoading],
    [/^\/main-skills\/[^\/]+$/, MainSkillsMainskillidLoading],
    [/^\/maps\/[^\/]+$/, MapsMapidLoading],
    [/^\/races\/[^\/]+$/, RacesRaceidLoading],
    [/^\/scenario\/[^\/]+$/, ScenarioPageidLoading],
    [/^\/show\/[^\/]+$/, ShowDeckidLoading],
    [/^\/skills\/new$/, SkillsNewLoading],
    [/^\/skills\/[^\/]+$/, SkillsSkillidLoading],
    [/^\/spells\/new$/, SpellsNewLoading],
    [/^\/spells\/[^\/]+$/, SpellsSpellidLoading],
    [/^\/units\/new$/, UnitsNewLoading],
    [/^\/units\/[^\/]+$/, UnitsUnitidLoading],
    [/^\/ai$/, AiLoading],
    [/^\/artifacts$/, ArtifactsLoading],
    [/^\/backgrounds$/, BackgroundsLoading],
    [/^\/battles$/, BattlesLoading],
    [/^\/characters$/, CharactersLoading],
    [/^\/classes$/, ClassesLoading],
    [/^\/compendium$/, CompendiumLoading],
    [/^\/feats$/, FeatsLoading],
    [/^\/graph$/, GraphLoading],
    [/^\/main-skills$/, MainSkillsLoading],
    [/^\/maps$/, MapsLoading],
    [/^\/music$/, MusicLoading],
    [/^\/npc-heroes$/, NpcHeroesLoading],
    [/^\/races$/, RacesLoading],
    [/^\/rules$/, RulesLoading],
    [/^\/rules\/[^/]+$/, RuleGroupLoading],
    [/^\/scenario$/, ScenarioLoading],
    [/^\/show$/, ShowLoading],
    [/^\/skills$/, SkillsLoading],
    [/^\/spell-groups$/, SpellGroupsLoading],
    [/^\/spells$/, SpellsLoading],
    [/^\/units$/, UnitsLoading],
];

/** Entering `dm` suspends above the page boundaries, so the skeleton of the target route is picked from the URL */
export function DmRouteSkeleton({ path }: { path: string }) {
    const Match = ROUTES.find(([re]) => re.test(path))?.[1];

    if (Match) return <Match />;

    return SCENES.test(path) ? null : <GenericPageSkeleton />;
}
