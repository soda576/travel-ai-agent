import type { AuthSession, AuthUser } from "../types/auth";
import { isSupabaseConfigured, supabase } from "./supabaseClient";

const usersKey = "qunawan.auth.users";
const sessionKey = "qunawan.auth.session";

type StoredUser = AuthUser & { passwordHint: string };

const parse = <T>(value: string | null, fallback: T): T => {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
};

const users = (): StoredUser[] => parse<StoredUser[]>(localStorage.getItem(usersKey), []);
const saveUsers = (items: StoredUser[]) => localStorage.setItem(usersKey, JSON.stringify(items));

const avatarColors = ["#7BC6A4", "#A8DADC", "#FFD6A5", "#FFADAD", "#9ED9CC"];

export const authService = {
  getLocalSession(): AuthSession | undefined {
    if (typeof window === "undefined") return undefined;
    return parse<AuthSession | undefined>(localStorage.getItem(sessionKey), undefined);
  },
  async getSession(): Promise<AuthSession | undefined> {
    if (!isSupabaseConfigured || !supabase) return this.getLocalSession();
    const { data } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (!user) return undefined;
    return {
      user: {
        id: user.id,
        nickname: (user.user_metadata.nickname as string | undefined) ?? user.email?.split("@")[0] ?? "周末玩家",
        email: user.email ?? "",
        cityId: (user.user_metadata.cityId as string | undefined) ?? "beijing",
        avatarColor: "#7BC6A4",
        createdAt: user.created_at,
      },
      token: data.session?.access_token ?? "",
      signedInAt: new Date().toISOString(),
    };
  },
  async register(input: { nickname: string; email: string; password: string; cityId: string }): Promise<AuthSession> {
    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: input.email,
        password: input.password,
        options: {
          data: {
            nickname: input.nickname,
            cityId: input.cityId,
          },
        },
      });
      if (error) throw error;
      if (!data.user) throw new Error("注册请求已发送，请检查邮箱确认链接。");
      const session = await this.getSession();
      if (session) return session;
      return {
        user: {
          id: data.user.id,
          nickname: input.nickname || "周末玩家",
          email: data.user.email ?? input.email,
          cityId: input.cityId,
          avatarColor: "#7BC6A4",
          createdAt: data.user.created_at,
        },
        token: data.session?.access_token ?? "",
        signedInAt: new Date().toISOString(),
      };
    }

    const existing = users();
    if (existing.some((user) => user.email === input.email)) {
      throw new Error("这个邮箱已经注册过啦，可以直接登录。");
    }
    const user: StoredUser = {
      id: crypto.randomUUID(),
      nickname: input.nickname || "周末玩家",
      email: input.email,
      cityId: input.cityId,
      avatarColor: avatarColors[existing.length % avatarColors.length],
      createdAt: new Date().toISOString(),
      passwordHint: input.password,
    };
    saveUsers([...existing, user]);
    return this.createSession(user);
  },
  async login(input: { email: string; password: string }): Promise<AuthSession> {
    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({
        email: input.email,
        password: input.password,
      });
      if (error) throw error;
      const session = await this.getSession();
      if (!session) throw new Error("登录成功但没有取到会话，请刷新重试。");
      return session;
    }

    const user = users().find((item) => item.email === input.email && item.passwordHint === input.password);
    if (!user) {
      throw new Error("邮箱或密码不对。MVP 本地账号只保存在当前浏览器里。");
    }
    return this.createSession(user);
  },
  async logout() {
    if (isSupabaseConfigured && supabase) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem(sessionKey);
  },
  createSession(storedUser: StoredUser): AuthSession {
    const { passwordHint: _passwordHint, ...user } = storedUser;
    const session = {
      user,
      token: `local-session-${crypto.randomUUID()}`,
      signedInAt: new Date().toISOString(),
    };
    localStorage.setItem(sessionKey, JSON.stringify(session));
    return session;
  },
};
