import type { SkillModule } from "./types";
import { sqlModule } from "./sql";

/**
 * Active learning engines. Python, Excel, Business etc. register here once built;
 * until then they exist only in the catalogue as "Coming soon".
 */
export const SKILL_MODULES: Record<string, SkillModule> = {
  sql: sqlModule as unknown as SkillModule,
};

export const getSkillModule = (id: string): SkillModule | undefined => SKILL_MODULES[id];
