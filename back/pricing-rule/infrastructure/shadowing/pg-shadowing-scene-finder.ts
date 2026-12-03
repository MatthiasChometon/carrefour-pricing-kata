import type { Pool } from 'pg';
import { ShadowingSceneFinder } from '../../domain/shadowing/scene/shadowing-scene-finder.ts';
import type { ShadowingScene } from '../../domain/shadowing/scene/shadowing-scene.type.ts';
import { SHADOWING_SCENE_QUERY } from './shadowing-scene.sql.ts';
import type { ShadowingSceneRow } from './shadowing-scene-row.type.ts';
import { toShadowingScene } from './to-shadowing-scene.ts';

/** One parameterised query per rule, whatever the number of rivals: no N+1 (see sql-optimisation.md). */
export class PgShadowingSceneFinder extends ShadowingSceneFinder {
  constructor(private readonly pool: Pool) {
    super();
  }

  async find(ruleId: number, now: Date): Promise<ShadowingScene | undefined> {
    const { rows } = await this.pool.query<ShadowingSceneRow>(SHADOWING_SCENE_QUERY, [ruleId, now]);
    return toShadowingScene(ruleId, rows);
  }
}
