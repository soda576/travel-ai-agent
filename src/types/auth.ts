export type AuthUser = {
  id: string;
  nickname: string;
  email: string;
  cityId: string;
  avatarColor: string;
  createdAt: string;
};

export type AuthSession = {
  user: AuthUser;
  token: string;
  signedInAt: string;
};
