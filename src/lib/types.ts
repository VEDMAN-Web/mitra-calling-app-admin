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
  idDocument?: {
    type: IdDocumentType;
    imageUrl: string;
  };
  selfieImageUrl?: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  isOnline?: boolean;
  isVip?: boolean;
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
