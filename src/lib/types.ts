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
