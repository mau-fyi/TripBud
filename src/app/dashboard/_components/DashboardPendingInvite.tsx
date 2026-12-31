"use client";

import { useEffect, useState } from "react";
import {
  clearPendingInviteCookieClient,
  FriendInviteModal,
} from "@/app/_components/FriendInviteModal";
import type { FriendInvitePreviewDto } from "@/contracts/friends";

interface DashboardPendingInviteProps {
  initialPendingInvite: FriendInvitePreviewDto | null;
  clearStaleCookie: boolean;
}

export function DashboardPendingInvite({
  initialPendingInvite,
  clearStaleCookie,
}: DashboardPendingInviteProps) {
  const [preview, setPreview] = useState<FriendInvitePreviewDto | null>(
    initialPendingInvite,
  );

  useEffect(() => {
    if (!clearStaleCookie) {
      return;
    }
    clearPendingInviteCookieClient();
    fetch("/api/friends/pending-invite", { method: "DELETE" }).catch(
      () => undefined,
    );
  }, [clearStaleCookie]);

  if (!preview) {
    return null;
  }

  return (
    <FriendInviteModal preview={preview} onClose={() => setPreview(null)} />
  );
}
