import {
  loginRequestSchema,
  signupRequestSchema,
  type AuthResponse,
  type UserDto,
} from "@/contracts/auth";
import type { AuthSessionPort, UserRepository } from "@/application/ports";
import {
  ConflictError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "@/domain/errors";

export interface AuthUseCaseDeps {
  userRepo: UserRepository;
  authSession: AuthSessionPort;
}

export async function signupUseCase(
  deps: AuthUseCaseDeps,
  rawInput: unknown,
): Promise<AuthResponse> {
  const parsed = signupRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid username.";
    throw new ValidationError(message, { username: [message] });
  }

  const existing = await deps.userRepo.findByUsername(parsed.data.username);
  if (existing) {
    throw new ConflictError("Username is already taken.");
  }

  const user = await deps.userRepo.create(parsed.data.username);
  await deps.authSession.createSession(user);

  return { user };
}

export async function loginUseCase(
  deps: AuthUseCaseDeps,
  rawInput: unknown,
): Promise<AuthResponse> {
  const parsed = loginRequestSchema.safeParse(rawInput);
  if (!parsed.success) {
    const message = parsed.error.issues[0]?.message ?? "Invalid username.";
    throw new ValidationError(message, { username: [message] });
  }

  const user = await deps.userRepo.findByUsername(parsed.data.username);
  if (!user) {
    throw new NotFoundError("Username not found.");
  }

  await deps.authSession.createSession(user);

  return { user };
}

export async function logoutUseCase(
  deps: Pick<AuthUseCaseDeps, "authSession">,
): Promise<void> {
  await deps.authSession.clearSession();
}

export async function getOptionalCurrentUserUseCase(
  deps: AuthUseCaseDeps,
): Promise<UserDto | null> {
  const session = await deps.authSession.getCurrentSession();
  if (!session) {
    return null;
  }

  const user = await deps.userRepo.findById(session.id);
  if (!user) {
    return null;
  }

  return user;
}

export async function getCurrentUserUseCase(
  deps: AuthUseCaseDeps,
): Promise<AuthResponse> {
  const user = await getOptionalCurrentUserUseCase(deps);
  if (!user) {
    throw new UnauthorizedError("Authentication required.");
  }
  return { user };
}
