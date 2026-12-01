import type { BuildingLevels } from "@/types/game";

/** One build state per home level, matching the requirements in data/buildings.ts. */
export const GROWTH_STAGES: BuildingLevels[] = [
  { foundation: 0, walls: 0, roof: 0, windows: 0, garden: 1, fence: 0, furniture: 0, workshop: 0 },
  { foundation: 1, walls: 1, roof: 1, windows: 0, garden: 1, fence: 1, furniture: 1, workshop: 0 },
  { foundation: 2, walls: 2, roof: 2, windows: 1, garden: 2, fence: 1, furniture: 1, workshop: 0 },
  { foundation: 2, walls: 3, roof: 2, windows: 2, garden: 2, fence: 1, furniture: 2, workshop: 0 },
  { foundation: 3, walls: 3, roof: 3, windows: 2, garden: 3, fence: 2, furniture: 3, workshop: 1 },
];
