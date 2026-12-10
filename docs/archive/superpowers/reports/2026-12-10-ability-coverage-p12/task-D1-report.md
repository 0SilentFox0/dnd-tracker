# D1 (T1) report
Commit e90b282cc. 10 rows to FULL (monsterActions 142/17, 89.3%).
Verdict only: captains-charm, enthralling-panache, consume-memories, mummy dreadful-glare, ghost horrific-visage.
Data: lamia corrupting-touch (600 rounds), nalfeshnee (breakOnDamage, endsOn outOfSight), cloaker moan (fearImmunity), dretch (poisoned + linked grant markers action_or_bonus/no_reaction, passive note), harpy (humanoid/giant filter, 24h immunity, charmed saveEnds, linked grant with skip_action/no_bonus_action/no_reaction + forced approach, repeatSaveOnDamage; single save).
Files: monster-actions.ts was 512 lines (500 limit), so cond/strike/fearImmunity/Override moved to monster-action-helpers.ts and the new rows to monster-actions-fear-charm.ts (monster-actions.ts now 476). Test: scripts/srd/__tests__/monster-actions-p12-d1.test.ts (not run). srd:build run, spells.json regenerated. Untracked .env.local (gitignored, placeholder DB URLs) created in worktree for srd:build.
Concerns: markers instead of real incapacitated; harpy's own damage also triggers repeat save; dretch note effect in a passive grant not validated by tests run.
