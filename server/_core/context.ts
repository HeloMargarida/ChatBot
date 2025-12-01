import type { CreateExpressContextOptions } from "@trpc/server/adapters/express";
import type { User } from "../../drizzle/schema";
import { sdk } from "./sdk";
import { getUserByOpenId, upsertUser } from "../db";

export type TrpcContext = {
  req: CreateExpressContextOptions["req"];
  res: CreateExpressContextOptions["res"];
  user: User | null;
};

// Criar usuário mock para modo local (desenvolvimento)
async function getOrCreateMockUser(): Promise<User> {
  const mockOpenId = "local-dev-user";
  
  try {
    // Tentar buscar usuário mock existente
    let user = await getUserByOpenId(mockOpenId);
    
    // Se não existir, criar
    if (!user) {
      console.log("[Auth] Criando usuário mock para desenvolvimento...");
      await upsertUser({
        openId: mockOpenId,
        name: "Usuário Local",
        email: "local@dev.com",
        loginMethod: "local",
        role: "user",
        lastSignedIn: new Date(),
      });
      
      user = await getUserByOpenId(mockOpenId);
      console.log("[Auth] Usuário mock criado com sucesso!");
    }
    
    if (!user) {
      throw new Error("Failed to create mock user");
    }
    
    return user;
  } catch (error) {
    console.error("[Auth] Erro ao criar usuário mock:", error);
    throw error;
  }
}

export async function createContext(
  opts: CreateExpressContextOptions
): Promise<TrpcContext> {
  let user: User | null = null;

  // Em desenvolvimento, sempre usar usuário mock
  if (process.env.NODE_ENV === "development") {
    try {
      user = await getOrCreateMockUser();
      // Não logar toda vez, só quando criar
      // console.log("[Auth] Usando usuário mock em modo desenvolvimento");
    } catch (error) {
      console.error("[Auth] Erro ao obter usuário mock:", error);
      user = null;
    }
  } else {
    // Em produção, usar autenticação real
    try {
      user = await sdk.authenticateRequest(opts.req);
    } catch (error) {
      console.log("[Auth] Missing session cookie");
      user = null;
    }
  }

  return {
    req: opts.req,
    res: opts.res,
    user,
  };
}
