import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { InsertUser, users, pdfs, conversations, messages } from "../drizzle/schema";
import { ENV } from './_core/env';

let _db: ReturnType<typeof drizzle> | null = null;

// Lazily create the drizzle instance so local tooling can run without a DB.
export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try {
      _db = drizzle(process.env.DATABASE_URL);
    } catch (error) {
      console.warn("[Database] Failed to connect:", error);
      _db = null;
    }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) {
    throw new Error("User openId is required for upsert");
  }

  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot upsert user: database not available");
    return;
  }

  try {
    const values: InsertUser = {
      openId: user.openId,
    };
    const updateSet: Record<string, unknown> = {};

    const textFields = ["name", "email", "loginMethod"] as const;
    type TextField = (typeof textFields)[number];

    const assignNullable = (field: TextField) => {
      const value = user[field];
      if (value === undefined) return;
      const normalized = value ?? null;
      values[field] = normalized;
      updateSet[field] = normalized;
    };

    textFields.forEach(assignNullable);

    if (user.lastSignedIn !== undefined) {
      values.lastSignedIn = user.lastSignedIn;
      updateSet.lastSignedIn = user.lastSignedIn;
    }
    if (user.role !== undefined) {
      values.role = user.role;
      updateSet.role = user.role;
    } else if (user.openId === ENV.ownerOpenId) {
      values.role = 'admin';
      updateSet.role = 'admin';
    }

    if (!values.lastSignedIn) {
      values.lastSignedIn = new Date();
    }

    if (Object.keys(updateSet).length === 0) {
      updateSet.lastSignedIn = new Date();
    }

    await db.insert(users).values(values).onDuplicateKeyUpdate({
      set: updateSet,
    });
  } catch (error) {
    console.error("[Database] Failed to upsert user:", error);
    throw error;
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) {
    console.warn("[Database] Cannot get user: database not available");
    return undefined;
  }

  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);

  return result.length > 0 ? result[0] : undefined;
}

export async function createPdf(userId: number, fileName: string, fileKey: string, fileUrl: string, fileSizeBytes: number, textContent: string) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(pdfs).values({
    userId,
    fileName,
    fileKey,
    fileUrl,
    fileSizeBytes,
    textContent,
  });

  return result;
}

export async function getPdfsByUserId(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.select().from(pdfs).where(eq(pdfs.userId, userId));
}

export async function getPdfById(pdfId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(pdfs).where(eq(pdfs.id, pdfId)).limit(1);
  return result[0];
}

export async function createConversation(userId: number, title: string = "New Conversation") {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.insert(conversations).values({
    userId,
    title,
  });

  console.log("[DB] createConversation result:", result);
  
  // Drizzle-ORM retorna um array com o resultado
  // Para MySQL, o insertId está em result[0].insertId
  const insertId = (result as any)[0]?.insertId || (result as any).insertId;
  
  if (!insertId) {
    console.error("[DB] No insertId found in result:", result);
    throw new Error("Failed to get conversation ID from database");
  }
  
  return { insertId };
}

export async function getConversationsByUserId(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.select().from(conversations).where(eq(conversations.userId, userId));
}

export async function getConversationById(conversationId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  const result = await db.select().from(conversations).where(eq(conversations.id, conversationId)).limit(1);
  return result[0];
}

export async function addMessage(conversationId: number, role: "user" | "assistant", content: string, pdfId?: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.insert(messages).values({
    conversationId,
    role,
    content,
    pdfId: pdfId || null,
  });
}

export async function getMessagesByConversationId(conversationId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  return db.select().from(messages).where(eq(messages.conversationId, conversationId));
}
export async function deletePdf(pdfId: number, userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database not available");

  // Verificar se o PDF pertence ao usuário
  const pdf = await getPdfById(pdfId);
  if (!pdf || pdf.userId !== userId) {
    throw new Error("PDF not found or unauthorized");
  }

  // Deletar o PDF (mensagens relacionadas serão deletadas automaticamente por cascade)
  await db.delete(pdfs).where(eq(pdfs.id, pdfId));
  
  console.log(`[DB] PDF ${pdfId} deleted by user ${userId}`);
  
  return { success: true };
}
