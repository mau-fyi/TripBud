import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DELETE as friendDelete } from "@/app/api/friends/[friendUserId]/route";
import { GET as invitePreviewGet } from "@/app/api/friends/invite/[code]/route";
import { POST as inviteRegeneratePost } from "@/app/api/friends/invite-link/regenerate/route";
import { GET as inviteLinkGet } from "@/app/api/friends/invite-link/route";
import {
  DELETE as pendingInviteDelete,
  POST as pendingInvitePost,
} from "@/app/api/friends/pending-invite/route";
import { POST as approveRequestPost } from "@/app/api/friends/requests/[requestId]/approve/route";
import { POST as declineRequestPost } from "@/app/api/friends/requests/[requestId]/decline/route";
import {
  GET as friendRequestsGet,
  POST as friendRequestsPost,
} from "@/app/api/friends/requests/route";
import { GET as friendsGet } from "@/app/api/friends/route";
import { PENDING_INVITE_COOKIE_NAME } from "@/contracts/friends";
import {
  resetGlobalDbForTests,
  setGlobalDbHandleForTests,
  type DbHandle,
} from "@/infrastructure/db/client";
import {
  createTestDbHandle,
  signupViaBetterAuth,
  truncateAllTables,
} from "./helpers";

async function signupUser(username: string): Promise<{
  id: string;
  cookie: string;
}> {
  const { response, cookie, user } = await signupViaBetterAuth(username);
  expect(response.status).toBe(200);
  expect(cookie).toBeTruthy();
  expect(user?.id).toBeTruthy();
  return { id: user!.id, cookie };
}

describe("friends API routes integration", () => {
  let handle: DbHandle;

  beforeAll(async () => {
    handle = await createTestDbHandle();
    setGlobalDbHandleForTests(handle);
  });

  beforeEach(async () => {
    await truncateAllTables(handle);
  });

  afterAll(async () => {
    await resetGlobalDbForTests();
  });

  it("enforces authentication on protected friends endpoints while allowing public invite preview", async () => {
    expect((await friendsGet(new Request("http://localhost/api/friends"))).status).toBe(401);
    expect((await inviteLinkGet(new Request("http://localhost/api/friends/invite-link"))).status).toBe(401);
    expect((await inviteRegeneratePost(new Request("http://localhost/api/friends/invite-link/regenerate", { method: "POST" }))).status).toBe(401);
    expect((await friendRequestsGet(new Request("http://localhost/api/friends/requests"))).status).toBe(401);
    expect(
      (
        await friendRequestsPost(
          new Request("http://localhost/api/friends/requests", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ inviteCode: "abc" }),
          }),
        )
      ).status,
    ).toBe(401);

    // Public preview for unknown code -> 404 without auth
    expect(
      (
        await invitePreviewGet(
          new Request("http://localhost/api/friends/invite/unknown"),
          { params: Promise.resolve({ code: "unknown" }) },
        )
      ).status,
    ).toBe(404);
  });

  it("supports invite link generation, regeneration invalidation, mutual approval/decline, autofill search, and removal", async () => {
    const alice = await signupUser("Alice");
    const bob = await signupUser("BobTraveler");
    const carol = await signupUser("Carol");

    // Alice fetches invite link
    const linkRes = await inviteLinkGet(
      new Request("http://localhost/api/friends/invite-link", {
        headers: { cookie: alice.cookie },
      }),
    );
    expect(linkRes.status).toBe(200);
    const firstLink = (await linkRes.json()) as {
      code: string;
      invitePath: string;
    };
    expect(firstLink.invitePath).toBe(`/invite/${firstLink.code}`);

    // Unauthenticated preview returns only code + inviterUsername (no email/userId)
    const previewRes = await invitePreviewGet(
      new Request(`http://localhost/api/friends/invite/${firstLink.code}`),
      { params: Promise.resolve({ code: firstLink.code }) },
    );
    expect(previewRes.status).toBe(200);
    const preview = await previewRes.json();
    expect(preview).toEqual({
      code: firstLink.code,
      inviterUsername: "Alice",
    });

    // Pending invite cookie set and clear endpoints
    const setPendingRes = await pendingInvitePost(
      new Request("http://localhost/api/friends/pending-invite", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ inviteCode: firstLink.code }),
      }),
    );
    expect(setPendingRes.status).toBe(200);
    expect(setPendingRes.headers.getSetCookie().join(";")).toContain(
      `${PENDING_INVITE_COOKIE_NAME}=${firstLink.code}`,
    );

    const clearPendingRes = await pendingInviteDelete();
    expect(clearPendingRes.status).toBe(200);
    expect(clearPendingRes.headers.getSetCookie().join(";")).toContain(
      "Max-Age=0",
    );

    // Regenerate link invalidates prior code
    const regenRes = await inviteRegeneratePost(
      new Request("http://localhost/api/friends/invite-link/regenerate", {
        method: "POST",
        headers: { cookie: alice.cookie },
      }),
    );
    expect(regenRes.status).toBe(200);
    const newLink = (await regenRes.json()) as {
      code: string;
      invitePath: string;
    };
    expect(newLink.code).not.toBe(firstLink.code);

    const oldPreview = await invitePreviewGet(
      new Request(`http://localhost/api/friends/invite/${firstLink.code}`),
      { params: Promise.resolve({ code: firstLink.code }) },
    );
    expect(oldPreview.status).toBe(404);

    // Self-invite rejected with 400
    const selfReq = await friendRequestsPost(
      new Request("http://localhost/api/friends/requests", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: alice.cookie },
        body: JSON.stringify({ inviteCode: newLink.code }),
      }),
    );
    expect(selfReq.status).toBe(400);

    // Bob sends friend request to Alice -> 201 pending
    const bobReqRes = await friendRequestsPost(
      new Request("http://localhost/api/friends/requests", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: bob.cookie },
        body: JSON.stringify({ inviteCode: newLink.code }),
      }),
    );
    expect(bobReqRes.status).toBe(201);
    const bobReq = (await bobReqRes.json()) as { id: string; status: string };
    expect(bobReq.status).toBe("pending");

    // Duplicate request returns 409
    const dupReqRes = await friendRequestsPost(
      new Request("http://localhost/api/friends/requests", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: bob.cookie },
        body: JSON.stringify({ inviteCode: newLink.code }),
      }),
    );
    expect(dupReqRes.status).toBe(409);

    // Non-recipient (Bob or Carol) gets 403 trying to approve
    expect(
      (
        await approveRequestPost(
          new Request(
            `http://localhost/api/friends/requests/${bobReq.id}/approve`,
            { method: "POST", headers: { cookie: bob.cookie } },
          ),
          { params: Promise.resolve({ requestId: bobReq.id }) },
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await approveRequestPost(
          new Request(
            `http://localhost/api/friends/requests/${bobReq.id}/approve`,
            { method: "POST", headers: { cookie: carol.cookie } },
          ),
          { params: Promise.resolve({ requestId: bobReq.id }) },
        )
      ).status,
    ).toBe(403);

    // Alice sees incoming request; Bob sees outgoing
    const aliceRequests = await (
      await friendRequestsGet(
        new Request("http://localhost/api/friends/requests", {
          headers: { cookie: alice.cookie },
        }),
      )
    ).json();
    expect(aliceRequests.incoming).toHaveLength(1);
    expect(aliceRequests.outgoing).toHaveLength(0);

    // Alice approves Bob's request
    const approveRes = await approveRequestPost(
      new Request(
        `http://localhost/api/friends/requests/${bobReq.id}/approve`,
        { method: "POST", headers: { cookie: alice.cookie } },
      ),
      { params: Promise.resolve({ requestId: bobReq.id }) },
    );
    expect(approveRes.status).toBe(200);

    // Carol sends request and Alice declines
    const carolReqRes = await friendRequestsPost(
      new Request("http://localhost/api/friends/requests", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: carol.cookie },
        body: JSON.stringify({ inviteCode: newLink.code }),
      }),
    );
    expect(carolReqRes.status).toBe(201);
    const carolReq = (await carolReqRes.json()) as { id: string };

    const declineRes = await declineRequestPost(
      new Request(
        `http://localhost/api/friends/requests/${carolReq.id}/decline`,
        { method: "POST", headers: { cookie: alice.cookie } },
      ),
      { params: Promise.resolve({ requestId: carolReq.id }) },
    );
    expect(declineRes.status).toBe(200);

    // Autofill search on GET /api/friends?q= returns only matching accepted friends
    const searchMatch = await (
      await friendsGet(
        new Request("http://localhost/api/friends?q=travel", {
          headers: { cookie: alice.cookie },
        }),
      )
    ).json();
    expect(searchMatch.map((f: { username: string }) => f.username)).toEqual([
      "BobTraveler",
    ]);

    const searchNonFriend = await (
      await friendsGet(
        new Request("http://localhost/api/friends?q=carol", {
          headers: { cookie: alice.cookie },
        }),
      )
    ).json();
    expect(searchNonFriend).toEqual([]);

    // Removing friend revokes symmetrically
    const delRes = await friendDelete(
      new Request(`http://localhost/api/friends/${bob.id}`, {
        method: "DELETE",
        headers: { cookie: alice.cookie },
      }),
      { params: Promise.resolve({ friendUserId: bob.id }) },
    );
    expect(delRes.status).toBe(200);

    const bobFriendsAfter = await (
      await friendsGet(
        new Request("http://localhost/api/friends", {
          headers: { cookie: bob.cookie },
        }),
      )
    ).json();
    expect(bobFriendsAfter).toEqual([]);
  });
});
