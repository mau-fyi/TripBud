import type { AuthResponse, UserDto } from "@/contracts/auth";
import type { AuthSessionPort, UserRepository } from "@/application/ports";
import { UnauthorizedError } from "@/domain/errors";

export interface AuthUseCaseDeps {
  userRepo: UserRepository;
  authSession: AuthSessionPort;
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
