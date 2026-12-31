import { redirect } from "next/navigation";
import { getOptionalCurrentUserUseCase } from "@/application/use-cases";
import type { UserDto } from "@/contracts/auth";
import { getNextRequestContainer } from "@/infrastructure/container";

export async function getServerSessionUser(): Promise<UserDto | null> {
  const container = await getNextRequestContainer();
  return getOptionalCurrentUserUseCase(container);
}

export async function requireServerSessionUser(): Promise<UserDto> {
  const user = await getServerSessionUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}
