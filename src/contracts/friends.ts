import { z } from "zod";

export const PENDING_INVITE_COOKIE_NAME = "tripbud_pending_invite";
export const PENDING_INVITE_MAX_AGE_SECONDS = 1800;

export const friendRequestStatusSchema = z.enum([
  "pending",
  "approved",
  "declined",
]);

export const friendDtoSchema = z.object({
  id: z.string().min(1),
  username: z.string().min(1),
  friendsSince: z.string().min(1),
});

export const friendInviteLinkDtoSchema = z.object({
  code: z.string().min(1),
  invitePath: z.string().min(1),
});

export const friendInvitePreviewDtoSchema = z.object({
  code: z.string().min(1),
  inviterUsername: z.string().min(1),
});

export const friendRequestDtoSchema = z.object({
  id: z.string().min(1),
  requesterId: z.string().min(1),
  requesterUsername: z.string().min(1),
  recipientId: z.string().min(1),
  recipientUsername: z.string().min(1),
  status: friendRequestStatusSchema,
  createdAt: z.string().min(1),
});

export const friendRequestsListDtoSchema = z.object({
  incoming: z.array(friendRequestDtoSchema),
  outgoing: z.array(friendRequestDtoSchema),
});

export const sendFriendRequestInputSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .min(1, "Invite code is required.")
    .max(64, "Invite code is invalid."),
});

export const friendSearchQuerySchema = z.object({
  q: z.string().trim().max(64).optional().default(""),
});

export type FriendRequestStatus = z.infer<typeof friendRequestStatusSchema>;
export type FriendDto = z.infer<typeof friendDtoSchema>;
export type FriendInviteLinkDto = z.infer<typeof friendInviteLinkDtoSchema>;
export type FriendInvitePreviewDto = z.infer<typeof friendInvitePreviewDtoSchema>;
export type FriendRequestDto = z.infer<typeof friendRequestDtoSchema>;
export type FriendRequestsListDto = z.infer<typeof friendRequestsListDtoSchema>;
export type SendFriendRequestInput = z.infer<typeof sendFriendRequestInputSchema>;
export type FriendSearchQuery = z.infer<typeof friendSearchQuerySchema>;
