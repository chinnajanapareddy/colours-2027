export interface ValidationIssue {
  path: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
    public issues?: ValidationIssue[],
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export interface SessionTokens {
  access_token: string;
  refresh_token: string;
  expires_in: number;
  token_type: "bearer";
}

export interface UserProfile {
  id: string;
  email: string;
  full_name: string;
  mobile: string | null;
  role: "user" | "manager" | "admin";
  status: "active" | "suspended";
  avatar_url?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface FestivalInfo {
  id: string;
  name: string;
  institution: string;
  event?: string;
  dates: string;
  startDate: string;
  endDate: string;
  venue: string;
  expectedParticipation?: string | null;
  centerLat?: number | null;
  centerLng?: number | null;
  mapZoom?: number;
  dataVerified?: boolean;
  auction?: {
    dates?: string;
    venue?: string;
    deposit?: string;
    eligibility?: string;
    maxStallsPerManager?: number;
  };
}

export interface CategoryRecord {
  id: string;
  name: string;
  short: string;
  image: string;
  blurb: string;
  sortOrder: number;
  section: "food" | "games" | string;
  officialNumber?: number | null;
  isSelectable: boolean;
  isProhibited: boolean;
  isOfficial: boolean;
}

export interface StallRecord {
  id: string;
  slotId?: string | null;
  slotNumber?: string | null;
  stallNumber: string;
  name: string;
  vendor: string;
  tagline: string;
  description: string;
  categoryIds: string[];
  mainCategory: "food" | "games" | string;
  subcategoryId?: string | null;
  allocationStatus: "confirmed" | "pending_allocation" | string;
  image: string;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  accent?: string;
  featured?: boolean;
  popular?: boolean;
  verified?: boolean;
  coordinatesVerified?: boolean;
  x?: number;
  y?: number;
  lat?: number | null;
  lng?: number | null;
  side?: string;
  zone?: string;
  gameName?: string | null;
  gameRules?: string | null;
  gameDuration?: string | null;
  gamePrice?: number | null;
  status: "active" | "pending" | "suspended" | string;
}

export interface MenuItemRecord {
  id: string;
  stallId: string;
  name: string;
  price: number;
  diet: "veg" | "nonveg" | "egg";
  section: string;
  categoryId?: string | null;
  description: string;
  image?: string | null;
  available: boolean;
  popular: boolean;
  featured: boolean;
}

export interface OfferRecord {
  id: string;
  stallId: string;
  title: string;
  type: string;
  description: string;
  originalPrice: number;
  offerPrice: number;
  validFrom: string;
  validTo: string;
  image: string;
  approvalStatus?: string;
}

export interface FacilityRecord {
  id: string;
  name: string;
  type: string;
  description: string;
  x?: number | null;
  y?: number | null;
  lat?: number | null;
  lng?: number | null;
  status?: string;
}

export interface AnnouncementRecord {
  id: string;
  title: string;
  body: string;
  category: string;
  pinned: boolean;
  active: boolean;
  createdAt?: string;
}

export interface EventRecord {
  id: string;
  slug?: string;
  title: string;
  section: "sports" | "culturals" | "creo" | string;
  subGroup?: string;
  participationType?: string;
  eligibility?: string;
  feeInfo?: string;
  registrationDeadline?: string;
  timingConfirmed: boolean;
  venue: string;
  dayIso: string;
  startTime: string;
  endTime: string;
  featured?: boolean;
  description?: string;
  image?: string;
  rules?: string[];
}

export interface MapSlotRecord {
  id: string;
  number: string;
  stallNumber: string;
  x: number;
  y: number;
  width: number;
  height: number;
  lat: number | null;
  lng: number | null;
  side: string;
  zone: string;
  coordinates_verified: boolean;
  availability: "occupied" | "available" | string;
  stall_id: string;
  stallId: string;
  mainCategory: string;
  allocationStatus: string;
}

export interface GroundMapRecord {
  id: string;
  width: number;
  height: number;
  boundary: Record<string, unknown>;
  entrance: Record<string, unknown>;
  open_area: Record<string, unknown>;
  nodes: unknown[];
  edges: unknown[];
  verified: boolean;
}

export interface FestivalStats {
  totalStalls?: number;
  confirmedStalls?: number;
  pendingStalls?: number;
  foodCategories?: number;
  gameCategories?: number;
}

export interface FestivalBundle {
  festival: FestivalInfo;
  stats: FestivalStats;
  categories: CategoryRecord[];
  prohibitedGames: string[];
  stalls: StallRecord[];
  menuItems: MenuItemRecord[];
  offers: OfferRecord[];
  facilities: FacilityRecord[];
  announcements: AnnouncementRecord[];
  events: EventRecord[];
  eventSource?: string;
}

export interface UserPreferencesRecord {
  user_id?: string;
  diet: "any" | "veg" | "nonveg";
  default_budget: number | null;
  favourite_categories: string[];
}

export interface SavedItineraryRecord {
  id: string;
  user_id: string;
  title: string;
  date: string;
  arrive: string;
  depart: string;
  budget_per_person: number | null;
  group_size: number;
  items: Array<Record<string, unknown>>;
  source: "agent" | "draft" | "manual";
  created_at: string;
  updated_at: string;
}
