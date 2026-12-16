"use client";

const STORAGE_KEY = "ibhan_saved_customer_profile_v1";
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

export interface SavedCustomerProfile {
  fullName: string;
  phone: string;
  email: string;
  locality: string;
  updatedAt: string;
}

export function loadSavedProfile(): SavedCustomerProfile | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedCustomerProfile>;
    if (!parsed || typeof parsed !== "object") return null;
    if (parsed.updatedAt) {
      const age = Date.now() - Date.parse(parsed.updatedAt);
      if (Number.isFinite(age) && age > MAX_AGE_MS) {
        window.localStorage.removeItem(STORAGE_KEY);
        return null;
      }
    }
    return {
      fullName: String(parsed.fullName || ""),
      phone: String(parsed.phone || ""),
      email: String(parsed.email || ""),
      locality: String(parsed.locality || ""),
      updatedAt: String(parsed.updatedAt || ""),
    };
  } catch {
    return null;
  }
}

export function saveCustomerProfile(profile: Partial<SavedCustomerProfile>): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadSavedProfile();
    const merged: SavedCustomerProfile = {
      fullName: (profile.fullName ?? current?.fullName ?? "").trim(),
      phone: (profile.phone ?? current?.phone ?? "").trim(),
      email: (profile.email ?? current?.email ?? "").trim(),
      locality: (profile.locality ?? current?.locality ?? "").trim(),
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
  } catch {
    // Ignore storage quota or private-mode restrictions
  }
}

export function clearSavedProfile(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore
  }
}
