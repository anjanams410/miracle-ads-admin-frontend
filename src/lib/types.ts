export type Label = { en: string; si: string };

export type Staff = { id: number; name: string; phone: string | null; email: string | null; role: string; capabilities: string[] };

export type SellerStats = {
  total_ads: number; rejected_ads: number; reports_against: number;
  account_age_days: number; is_verified: boolean; is_active: boolean;
};

export type AdminListing = {
  id: number; slug: string; category: string; subcategory: string; title: string; description: string;
  price: number | null; price_negotiable: boolean; district: string; city: string | null; contact_phone: string;
  attributes: Record<string, string | number>; status: string; reject_reason: string | null; is_top: boolean;
  views: number; created_at: string; published_at: string | null; expires_at: string | null;
  images: { id: number; url: string; thumb_url: string }[];
  video: { status: "uploading" | "queued" | "processing" | "ready" | "failed"; mp4_url: string | null; poster_url: string | null } | null;
  seller: { id: number; name: string; member_since: string };
  flags: string[]; submitted_at: string | null; reviewed_at: string | null;
  claimed_by: string | null; claimed_until: string | null; seller_phone: string; seller_stats: SellerStats;
};

export type ListingCard = {
  id: number; slug: string; category: string; subcategory: string; title: string; price: number | null;
  district: string; city: string | null; status: string; reject_reason?: string | null; is_top: boolean;
  created_at: string; thumb_url: string | null;
};

export type ReasonTpl = { id: number; text_en: string; text_si: string };

export type ReportGroup = {
  listing_id: number; listing_title: string; listing_status: string; count: number;
  reasons: Record<string, number>; details: string[]; latest_at: string;
};

export type UserRow = {
  id: number; name: string; phone: string; role: string; is_active: boolean; is_verified: boolean;
  deleted?: boolean; // erased account (PDPA): personal details are gone
  created_at: string; ads: number;
};

export type UserDetail = UserRow & {
  totp_enabled: boolean; stats: SellerStats; listings: ListingCard[];
  notes: { id: number; text: string; author: string; created_at: string }[];
};

export type AuditRow = {
  id: number; actor: string | null; actor_id: number | null; action: string; target_type: string | null;
  target_id: number | null; details: Record<string, unknown>; ip: string | null; created_at: string;
};

export type Overview = {
  pending: number; live: number; new_ads_24h: number; new_users_24h: number; open_reports: number; users: number;
  oldest_pending_office_minutes: number | null; median_review_office_minutes_7d: number | null;
  listings_by_status: Record<string, number>; revenue_month_lkr: number; paid_promotions_enabled: boolean;
};

export type DayStat = { date: string; new_ads: number; approved: number; new_users: number; reports: number };

export type Term = { id: number; kind: "word" | "phone"; value: string; created_at: string };

export type Category = {
  slug: string; label: Label;
  subcategories: { slug: string; label: Label }[];
  fields: { key: string; type: string; label: Label; options?: { value: string; label: Label }[] }[];
};

export type Capability = { key: string; label_en: string; label_si: string; group: string };
export type Role = {
  key: string; name: string; description: string; capabilities: string[];
  built_in: boolean; locked: boolean; members: number; updated_at: string | null;
};
export type StaffRow = { id: number; name: string; phone: string | null; email: string | null; role: string; is_active: boolean; totp_enabled: boolean; created_at: string };

export type BannerKind = "desktop" | "mobile" | "desktop_si" | "mobile_si";
export type BannerInput = {
  name: string; advertiser: string; slot: string; category: string | null; subcategory: string | null;
  link_url: string; alt_en: string; alt_si: string; starts_at: string | null; ends_at: string | null;
  active: boolean; priority: number;
};
export type Banner = BannerInput & {
  id: number; images: Partial<Record<BannerKind, string>>; status: "live" | "draft" | "scheduled" | "expired" | "off";
  impressions: number; clicks: number; created_at: string; updated_at: string;
};
export type BannerMeta = { slots: Record<string, string>; sizes: Record<string, [number, number]>; kinds: Record<BannerKind, string> };
