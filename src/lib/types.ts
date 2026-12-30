export type VerificationStatus = "not_submitted" | "in_review" | "approved" | "rejected";
export type IdDocumentType = "aadhaar" | "driving_licence" | "passport" | "voter_id";

export interface Partner {
  _id: string;
  partnerCode?: string;
  name: string;
  phone?: string;
  email?: string;
  age?: number;
  languages: string[];
  bio?: string;
  avatarUrl?: string;
  assets?: string[];
  previewVideo?: string;
  previewUrl?: string;
  videos?: string[];
  reels?: string[];
  idDocument?: {
    type: IdDocumentType;
    imageUrl: string;
  };
  selfieImageUrl?: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  isOnline?: boolean;
  isHidden?: boolean;
  isReal?: boolean;
  wallet?: {
    availablePaise: number;
    pendingPaise: number;
    earnedTodayPaise: number;
  };
  createdAt: string;
}

export interface User {
  _id: string;
  isGuest?: boolean;
  name: string;
  phone?: string;
  email?: string;
  age?: number;
  bio?: string;
  avatarUrl?: string;
  imageUrl?: string;
  diamondBalance?: number;
  /** Real money this user has paid, in paise. Missing if the backend is not updated yet. */
  totalSpentPaise?: number;
  createdAt?: string;
}

export interface ChatParty {
  id: string;
  name: string | null;
  phone?: string | null;
  avatarUrl?: string | null;
}

export interface Conversation {
  id: string;
  user: ChatParty | null;
  partner: ChatParty | null;
  lastMessage: { text?: string; senderRole: "user" | "partner"; createdAt: string } | null;
  createdAt: string;
}

export interface ChatMessage {
  _id: string;
  conversationId: string;
  senderRole: "user" | "partner";
  type: "text" | "image" | "call";
  text?: string;
  imageUrl?: string;
  call?: {
    status: "answered" | "missed" | "declined";
    callerRole?: "user" | "partner";
    durationSeconds?: number;
  };
  createdAt: string;
}

export interface Report {
  id: string;
  status: "open" | "resolved";
  /** Who filed it: a girl about a user, or a user about a girl. */
  reportedBy: "user" | "partner";
  reason: "underage" | "sexual_harassment" | "abusive" | "spam" | "fake_profile" | "other";
  note: string | null;
  /** null when that account was deleted. */
  partner: { id: string; name: string | null } | null;
  user: { id: string; name: string | null } | null;
  createdAt: string;
  resolvedAt: string | null;
}

export interface CallLog {
  id: string;
  /** null when that account was deleted. */
  user: ChatParty | null;
  partner: ChatParty | null;
  type: "video";
  status: "pending" | "ongoing" | "declined" | "completed" | "missed";
  initiatedBy: "user" | "partner";
  requestedAt: string;
  acceptedAt: string | null;
  endedAt: string | null;
  durationSeconds: number | null;
  diamondsCharged: number;
}

export interface PayoutSettings {
  autoPayoutEnabled: boolean;
  razorpayXConfigured: boolean;
  updatedAt: string | null;
}

export interface MaskedPayoutAccount {
  method: "upi" | "bank";
  maskedTo: string;
  accountHolder: string | null;
  ifsc: string | null;
  hasPan: boolean;
  status: "pending" | "approved" | "rejected";
  rejectReason: string | null;
}

export interface RevealedPayoutAccount {
  method: "upi" | "bank";
  upiId: string | null;
  accountHolder: string | null;
  accountNumber: string | null;
  ifsc: string | null;
  pan: string | null;
}

export interface WithdrawalItem {
  id: string;
  partner: { id: string; name: string | null; partnerCode: string | null };
  amountPaise: number;
  payTo: { method: "upi" | "bank"; maskedTo: string };
  status: "requested" | "processing" | "paid" | "rejected";
  payoutMode: "manual" | "razorpayx";
  razorpayPayoutId: string | null;
  failureReason: string | null;
  utr: string | null;
  rejectReason: string | null;
  requestedAt: string;
  processedAt: string | null;
}

export interface PartnerWalletSummary {
  availablePaise: number;
  pendingPaise: number;
  earnedTodayPaise: number;
  canWithdraw: boolean;
  whyNot: string | null;
}

export interface PartnerWalletTx {
  id: string;
  type: string;
  amountPaise: number;
  label: string;
  createdAt: string;
}

export interface AppLinkSet {
  termsUrl: string;
  privacyUrl: string;
  helpUrl: string;
}

export interface AppLinks {
  user: AppLinkSet;
  partner: AppLinkSet;
}

/** The 18+ upload check. The limits are fractions from 0 to 1 (0.8 = 80%). */
export interface ModerationSettings {
  enabled: boolean;
  threshold: number;
  /** null (or missing) = use the image limit. */
  videoThreshold?: number | null;
  scanAdmin: boolean;
}

export interface ModerationResponse {
  settings?: ModerationSettings;
  defaults?: Partial<ModerationSettings>;
  custom?: Partial<ModerationSettings>;
  updatedAt?: string | null;
}

/** How much Cloudflare R2 media storage is used (GET /api/admin/storage). */
export interface StorageUsage {
  usedBytes: number;
  fileCount: number;
  folders: { name: string; files: number; bytes: number }[];
  updatedAt: string;
}

/** GET /api/admin/agora-usage. An estimate from our own call logs, not Agora's own number. */
export interface AgoraUsage {
  estimated: true;
  usedMinutes: number;
  limitMinutes: number;
  percentUsed: number;
  since: string;
  calls: number;
  realMinutes: number;
  recordedMinutes: number;
  shortCalls: number;
  updatedAt: string;
}

/** GET /api/admin/dashboard. Money is in paise (100 paise = ₹1). */
export interface DashboardData {
  money: { todayPaise: number; todayPayments: number; yesterdayPaise: number; differenceFromYesterdayPaise: number };
  users: { usingNow: number; newToday: number; total: number };
  partners: { realOnline: number; realTotal: number };
  calls: { realToday: number };
  jobs: { pendingApprovals: number; openReports: number; incompleteProfiles: number };
}

/** One Razorpay payment. Money is in paise. */
export interface RazorpayPayment {
  id: string;
  orderId?: string | null;
  amountPaise: number;
  status: "created" | "authorized" | "captured" | "refunded" | "failed";
  method?: string | null;
  methodDetail?: string | null;
  feePaise?: number | null;
  amountRefundedPaise?: number | null;
  refundStatus?: string | null;
  taxPaise?: number | null;
  errorCode?: string | null;
  errorDescription?: string | null;
  createdAt: string;
  user?: { id: string; name?: string } | null;
  diamonds?: number | null;
}

/** A count, or a count with its money. */
export type RazorpayAmount = number | { count?: number; amountPaise?: number };

/** GET /api/admin/razorpay/overview. Every section can fail alone (ok: false). */
export interface RazorpayOverview {
  configured: boolean;
  mode?: "test" | "live";
  payments?: {
    ok: boolean;
    error?: string;
    today?: {
      paid?: RazorpayAmount;
      failed?: RazorpayAmount;
      refunded?: RazorpayAmount;
      feesPaise?: number;
      truncated?: boolean;
    };
    recent?: RazorpayPayment[];
    recentFailed?: RazorpayPayment[];
  };
  settlements?: { ok: boolean; error?: string; items?: Record<string, unknown>[] };
  payouts?: {
    ok: boolean;
    error?: string;
    counts?: Partial<Record<"requested" | "processing" | "paid" | "rejected", RazorpayAmount>>;
    recent?: Record<string, unknown>[];
  };
  razorpayX?: { configured: boolean; ok?: boolean; balancePaise?: number; error?: string };
}

/** GET /api/admin/razorpay/payments */
export interface RazorpayPaymentsPage {
  configured: boolean;
  mode?: "test" | "live";
  page: number;
  limit: number;
  hasMore: boolean;
  items: RazorpayPayment[];
  /** Set when Razorpay itself failed. The call still answers 200 with no items. */
  error?: string;
}
