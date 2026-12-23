import type { SceneTabProps } from './types';

export function LocationTab({ page }: SceneTabProps) {
    return <div className="sd-pane" data-pane="location" data-scene={page.id} />;
}
