import { STORAGE_KEYS } from "@/config";
import { readJson, writeJson } from "./storage";
import type { Preferences } from "./types";

export const defaultPreferences: Preferences = {
  language: "EN",
  location: "Bole, Addis Ababa",
  landmark: "",
  zone: "Bole",
  onboardingComplete: false,
};

export function getPreferences(): Preferences {
  const value = readJson<Partial<Preferences>>(STORAGE_KEYS.preferences, {});
  return {
    language: value.language === "AM" ? "AM" : "EN",
    location: typeof value.location === "string" ? value.location : defaultPreferences.location,
    landmark: typeof value.landmark === "string" ? value.landmark : "",
    zone: typeof value.zone === "string" ? value.zone : "Bole",
    onboardingComplete: value.onboardingComplete === true,
  };
}

export function updatePreferences(patch: Partial<Preferences>): Preferences {
  const next = { ...getPreferences(), ...patch };
  writeJson(STORAGE_KEYS.preferences, next);
  return next;
}

export function resetPreferences(): Preferences {
  writeJson(STORAGE_KEYS.preferences, defaultPreferences);
  return defaultPreferences;
}
