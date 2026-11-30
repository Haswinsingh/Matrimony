export type UserRole = 'USER' | 'ADMIN' | 'SUPER_ADMIN';

export type Gender = 'MALE' | 'FEMALE';

export type ProfileApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED';

export type MembershipTier = 'FREE' | 'BASIC' | 'PREMIUM' | 'PREMIUM_PLUS';

export interface ApiResponse<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  meta?: Record<string, unknown>;
}
