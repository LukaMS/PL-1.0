export interface Profile {
  id: string;
  email: string;
  first_name: string;
  last_name: string;
  role: "athlete" | "coach";
  is_active: boolean;
  avatar_url: string;
  last_seen_at: string;
  created_at: Date;
  updated_at: Date;
}

export type CoachingFormat = "online" | "in_person" | "hybrid";
export type ExperienceLevel =
  | "beginner"
  | "intermediate"
  | "advanced"
  | "expert";
export type CoachProfile = {
  id: string;

  created_at?: string;
  updated_at?: string | null;

  years_coaching?: number | null;
  biography?: string | null;

  specialties: string[];
  coaching_format?: CoachingFormat | null;

  accepting_new: boolean;

  athlete_levels: string[];

  location?: string | null;
  instagram_handle?: string | null;
  monthly_rate?: number | null;
  website?: string | null;
  certifications?: string | null;
  gender?: string | null;
};

export type UserRole = "athlete" | "coach";
export type WeightUnit = "lbs" | "kg";
export type DistanceUnit = "km" | "mi";

export type AthleteProfile = {
  id: string;

  created_at: string | null;
  updated_at: string | null;

  date_of_birth: string | null;
  gender: string | null;

  height_cm: number | null;

  weight_unit: WeightUnit | string | null;
  distance_unit: DistanceUnit | string | null;

  experience_level: ExperienceLevel | string | null;
  goals: string[];

  federation: string | null;
  country: string | null;
  biography: string | null;
  weight_class: string | null;
  primary_sport: string | null;
  instagram_handle: string | null;
};
