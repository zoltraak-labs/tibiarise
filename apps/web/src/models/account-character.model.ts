/** A character of the signed-in account, as the user endpoints return it. */
export interface AccountCharacter {
  id: string;
  name: string;
  world: string;
  vocation?: string | null;
  /** Owner-uploaded profile photo, when visible. */
  photoUrl?: string | null;
  level: number;
  experience?: string;
  streak?: number;
  createdAt?: string;
  updatedAt?: string;
  userId?: string | null;
  verified?: boolean | null;
  verifiedAt?: string | null;
  /** An earlier owner's photos, parties or profit are still on it. */
  hasPreviousOwnerData?: boolean;
}
