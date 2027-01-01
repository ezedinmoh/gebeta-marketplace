import { profileAvatar, profileCover } from "@/lib/profile-assets";
import { apiRequest, ApiClientError } from "@/lib/api-client";
import { SEED_ACCOUNT_IDS, VERIFICATION_CODE, STORAGE_KEYS } from "@/config";
import { getAppData, updateAppData } from "./app-store";
import { createId, readJson, removeStoredValue, writeJson } from "./storage";
import type { Account, User, Role } from "./types";

type RecoveryChallenge = { email: string; code?: string; verified: boolean };

function mapApiUserToAccount(user: {
  id: string;
  email: string;
  phone: string | null;
  name: string;
  verified: boolean;
  status: string;
  roles: string[];
  createdAt: string;
}): Account {
  return {
    id: user.id,
    email: user.email,
    password: "", // Never expose or store password hashes/secrets in browser
    name: user.name,
    phone: user.phone ?? "",
    roles: user.roles as Role[],
    verified: user.verified,
    status: user.status === "suspended" ? "suspended" : "active",
    createdAt: user.createdAt,
  };
}

function publicUser(account: Account): User {
  return { id: account.id, email: account.email, verified: account.verified };
}

export async function getCurrentAccount(): Promise<Account | null> {
  try {
    const res = await apiRequest<{
      user: {
        id: string;
        email: string;
        phone: string | null;
        name: string;
        verified: boolean;
        status: string;
        roles: string[];
        createdAt: string;
      };
    }>("/auth/me");
    return mapApiUserToAccount(res.user);
  } catch (error) {
    if (error instanceof ApiClientError && error.status === 401) return null;
    return null;
  }
}

export async function signOut(): Promise<void> {
  try {
    await apiRequest<{ loggedOut: boolean }>("/auth/logout", { method: "POST" });
  } finally {
    removeStoredValue(STORAGE_KEYS.session, "local");
    removeStoredValue(STORAGE_KEYS.session, "session");
  }
}

export async function login(email: string, password: string, _remember: boolean): Promise<Account> {
  const res = await apiRequest<{
    user: {
      id: string;
      email: string;
      phone: string | null;
      name: string;
      verified: boolean;
      status: string;
      roles: string[];
      createdAt: string;
    };
  }>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email: email.trim().toLowerCase(), password, clientType: "web" }),
  });
  return mapApiUserToAccount(res.user);
}

export async function registerAccount(input: {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}): Promise<Account> {
  const res = await apiRequest<{
    user: {
      id: string;
      email: string;
      phone: string | null;
      name: string;
      verified: boolean;
      status: string;
      roles: string[];
      createdAt: string;
    };
  }>("/auth/register", {
    method: "POST",
    body: JSON.stringify({
      name: input.fullName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim() || null,
      password: input.password,
    }),
  });
  return mapApiUserToAccount(res.user);
}

export async function verifyAccount(email: string, code: string, _remember = false): Promise<Account> {
  const normalized = email.trim().toLowerCase();
  const res = await apiRequest<{
    verified: boolean;
    user?: {
      id: string;
      email: string;
      phone: string | null;
      name: string;
      verified: boolean;
      status: string;
      roles: string[];
      createdAt: string;
    };
  }>("/auth/verify-email", {
    method: "POST",
    body: JSON.stringify({ email: normalized, code: code.trim(), clientType: "web" }),
  });
  if (res.user) return mapApiUserToAccount(res.user);
  const current = await getCurrentAccount();
  if (current) return current;
  return {
    id: "",
    email: normalized,
    password: "",
    name: "",
    phone: "",
    roles: ["customer"],
    verified: true,
    status: "active",
    createdAt: new Date().toISOString(),
  };
}

export async function updateProfile(_userId: string, name: string, phone: string): Promise<Account> {
  const res = await apiRequest<{
    user: {
      id: string;
      email: string;
      phone: string | null;
      name: string;
      verified: boolean;
      status: string;
      roles: string[];
      createdAt: string;
    };
  }>("/customer/profile", {
    method: "PATCH",
    body: JSON.stringify({ name: name.trim(), phone: phone.trim() || null }),
  });
  return mapApiUserToAccount(res.user);
}

export async function requestRecovery(target: string): Promise<{ email: string; maskedTarget: string }> {
  const normalized = target.trim().toLowerCase();
  await apiRequest<{ message: string }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email: normalized }),
  });
  const challenge: RecoveryChallenge = { email: normalized, verified: false };
  writeJson(STORAGE_KEYS.recovery, challenge, "session");
  const maskedTarget = normalized.includes("@")
    ? normalized.replace(/^(.{2}).*(@.*)$/, "$1•••$2")
    : normalized.replace(/\d(?=\d{3})/g, "•");
  return { email: normalized, maskedTarget };
}

export function getRecoveryChallenge(): RecoveryChallenge | null {
  return readJson<RecoveryChallenge | null>(STORAGE_KEYS.recovery, null, "session");
}

export async function verifyRecovery(code: string): Promise<void> {
  const challenge = getRecoveryChallenge();
  if (!challenge) throw new Error("Start recovery with your account email first.");
  writeJson(
    STORAGE_KEYS.recovery,
    { ...challenge, code: code.trim(), verified: true } satisfies RecoveryChallenge,
    "session",
  );
}

export async function resetPassword(password: string): Promise<void> {
  const challenge = getRecoveryChallenge();
  if (!challenge?.verified || !challenge.code) {
    throw new Error("Verify the recovery code before choosing a password.");
  }
  await apiRequest<{ reset: boolean }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ email: challenge.email, code: challenge.code, newPassword: password }),
  });
  removeStoredValue(STORAGE_KEYS.recovery, "session");
  await signOut();
}

export function listSeedAccounts(): Array<{ id: string; name: string; email: string; password: string; role: Role }> {
  const accounts = getAppData().accounts;
  return [
    { id: "user-admin", role: "super_admin" as const },
    { id: "user-manager", role: "manager" as const },
    { id: SEED_ACCOUNT_IDS.customer, role: "customer" as const },
    { id: SEED_ACCOUNT_IDS.seller, role: "seller" as const },
    { id: SEED_ACCOUNT_IDS.delivery, role: "delivery" as const },
  ].flatMap(({ id, role }) => {
    const account = accounts.find((item) => item.id === id);
    return account ? [{ id, name: account.name, email: account.email, password: account.password, role }] : [];
  });
}

export function toPublicUser(account: Account | null): User | null {
  return account ? publicUser(account) : null;
}

export const defaultProfilePreferences: import("./types").ProfilePreferences = { showPhone: true, orderUpdates: true, offers: false, newStores: false, email: true, sms: false };
async function requireCurrent(userId: string) {
  const account = await getCurrentAccount();
  if (!account || account.id !== userId) throw new Error("Sign in to manage your profile.");
  return account;
}
export async function changePassword(_userId: string, current: string, password: string, confirm: string) {
  if (password.length < 8) throw new Error("Use at least 8 characters for your password.");
  if (password !== confirm) throw new Error("The two passwords do not match.");
  await apiRequest<{ changed: boolean }>("/auth/change-password", {
    method: "POST",
    body: JSON.stringify({ currentPassword: current, newPassword: password }),
  });
}
export async function updatePhone(userId: string, phone: string, code: string) {
  await requireCurrent(userId);
  const { normalizedEthiopianPhone } = await import("@/lib/profile");
  const normalized = normalizedEthiopianPhone(phone);
  if (code !== VERIFICATION_CODE) throw new Error("Enter the six-digit confirmation code.");
  updateAppData((data) => { data.accounts.find((item) => item.id === userId)!.phone = normalized; });
}
const valid = (value: string) => value === profileAvatar || value === profileCover || value.startsWith("/assets/") || /^data:image\/(webp|png|jpeg);base64,/.test(value);
export async function updateCover(userId: string, cover: string, avatar?: string) {
  await requireCurrent(userId);

  if (!valid(cover) || (avatar && !valid(avatar))) throw new Error("Choose a supported profile image.");
  if (cover.length > 2_000_000 || (avatar?.length ?? 0) > 2_000_000) throw new Error("Choose a smaller image.");
  updateAppData((data) => { const account = data.accounts.find((item) => item.id === userId)!; account.cover = cover; if (avatar) account.avatar = avatar; });
}
export async function updatePreferences(userId: string, patch: Partial<import("./types").ProfilePreferences>) {
  await requireCurrent(userId);
  updateAppData((data) => { const account = data.accounts.find((item) => item.id === userId)!; account.preferences = { ...defaultProfilePreferences, ...account.preferences, ...patch }; });
}
export async function submitFeedback(userId: string, category: string, message: string, rating: number) {
  await requireCurrent(userId);
  if (!category || message.trim().length < 10) throw new Error("Add a category and at least 10 characters of feedback.");
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error("Choose a rating from 1 to 5.");
  const key = `gebeta.feedback.${userId}`;
  const feedback = readJson<Array<{ id: string; category: string; message: string; rating: number; createdAt: string }>>(key, []);
  feedback.push({ id: createId("feedback"), category, message: message.trim(), rating, createdAt: new Date().toISOString() });
  if (!writeJson(key, feedback)) throw new Error("Your device could not save this feedback.");
}
export async function deleteAccount(userId: string, password: string) {
  const account = await requireCurrent(userId);
  if (account.password !== password) throw new Error("Enter your current password to confirm deletion.");
  updateAppData((data) => { data.accounts = data.accounts.filter((item) => item.id !== userId); data.orders = data.orders.filter((item) => item.customer_id !== userId); delete data.shoppingByUser[userId]; });
  removeStoredValue(`gebeta.feedback.${userId}`);
  await signOut();
}
export async function exportAccountData(userId: string) {
  const account = await requireCurrent(userId);
  const { password: _password, ...profile } = account;
  return { profile, orders: getAppData().orders.filter((order) => order.customer_id === userId), feedback: readJson(`gebeta.feedback.${userId}`, []) };
}


export async function resendVerificationCode(email: string): Promise<void> {
  await apiRequest<{ message: string }>("/auth/resend-verification", {
    method: "POST",
    body: JSON.stringify({ email: email.trim().toLowerCase() }),
  });
}
