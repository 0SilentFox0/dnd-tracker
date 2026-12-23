import type { SceneTabProps } from './types';

export function MediaTab({ page }: SceneTabProps) {
    return <div className="sd-pane" data-pane="media" data-scene={page.id} />;
}
