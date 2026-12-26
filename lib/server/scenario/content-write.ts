import { toInputJson } from '@/lib/utils/common/records/json';
import { buildSearchText } from '@/lib/utils/scenario/search-text';
import type { ScenarioContent } from '@/types/campaign/scenario';

export const toJson = (content: ScenarioContent) =>
    toInputJson(content);

export const contentWrite = (title: string, content: ScenarioContent) => ({
    content: toJson(content),
    searchText: buildSearchText(title, content),
});
