import { describe, expect, it } from "vitest";
import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

type AuthenticatedUser = NonNullable<TrpcContext["user"]>;

function createAuthContext(userId: number = 1): { ctx: TrpcContext } {
  const user: AuthenticatedUser = {
    id: userId,
    openId: `test-user-${userId}`,
    email: `test${userId}@example.com`,
    name: `Test User ${userId}`,
    loginMethod: "manus",
    role: "user",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const ctx: TrpcContext = {
    user,
    req: {
      protocol: "https",
      headers: {},
    } as TrpcContext["req"],
    res: {
      clearCookie: () => {},
    } as TrpcContext["res"],
  };

  return { ctx };
}

describe("PDF and Conversation Procedures", () => {
  it("should create a conversation", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    const result = await caller.conversation.create({ title: "Test Conversation" });

    expect(result).toHaveProperty("conversationId");
    expect(typeof result.conversationId).toBe("number");
  });

  it("should list conversations for a user", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Create a conversation first
    await caller.conversation.create({ title: "Test Conversation" });

    // List conversations
    const conversations = await caller.conversation.list();

    expect(Array.isArray(conversations)).toBe(true);
  });

  it("should add messages to a conversation", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Create a conversation
    const convResult = await caller.conversation.create({ title: "Test" });
    const conversationId = convResult.conversationId;

    // Add a message
    const response = await caller.message.ask({
      conversationId,
      question: "Test question",
    });

    expect(response).toHaveProperty("resposta");
    expect(response).toHaveProperty("arquivo");
  });

  it("should list messages from a conversation", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Create a conversation
    const convResult = await caller.conversation.create({ title: "Test" });
    const conversationId = convResult.conversationId;

    // Add a message
    await caller.message.ask({
      conversationId,
      question: "Test question",
    });

    // List messages
    const messages = await caller.message.list({ conversationId });

    expect(Array.isArray(messages)).toBe(true);
    expect(messages.length).toBeGreaterThan(0);
  });

  it("should handle questions without PDFs gracefully", async () => {
    const { ctx } = createAuthContext();
    const caller = appRouter.createCaller(ctx);

    // Create a conversation
    const convResult = await caller.conversation.create({ title: "Test" });
    const conversationId = convResult.conversationId;

    // Ask a question without any PDFs
    const response = await caller.message.ask({
      conversationId,
      question: "Test question without PDFs",
    });

    expect(response.resposta).toContain("Nenhum PDF");
    expect(response.arquivo).toBe("N/A");
  });
});
