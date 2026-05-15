import type { AchievementLevel, AchievementType } from "./common";

export interface AchievementItem {
  id: number;
  title: string;
  type?: AchievementType;
  level: AchievementLevel;
  reward: string | null;
  year: number;
  description?: string | null;
  organization?: string | null;
  issuedDate?: string | null;
}
