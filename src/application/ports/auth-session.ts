export interface SessionUser {
  id: string;
  username: string;
}

export interface AuthSessionPort {
  createSession(user: SessionUser): Promise<void>;
  getCurrentSession(): Promise<SessionUser | null>;
  clearSession(): Promise<void>;
}
