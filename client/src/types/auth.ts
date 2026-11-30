export type UserRole = 'USER' | 'ADMIN' | 'SUPER_ADMIN';
export type Gender = 'MALE' | 'FEMALE';

export interface AuthUser {
  id: string;
  matrimonyId: string;
  fullName: string;
  role: UserRole;
  gender: Gender;
  isEmailVerified: boolean;
  isMobileVerified: boolean;
  registrationStep: number;
  registrationCompleted: boolean;
}

export interface AuthSessionResponse {
  user: AuthUser;
  accessToken: string;
  csrfToken: string;
}
