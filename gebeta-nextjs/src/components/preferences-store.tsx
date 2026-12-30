import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import { getPreferences, updatePreferences } from "@/services/preferences-service";
import type { Preferences } from "@/services/types";

type PreferencesContextValue = {
  preferences: Preferences;
  update: (patch: Partial<Preferences>) => void;
};

const Context = createContext<PreferencesContextValue | null>(null);

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [preferences, setPreferences] = useState<Preferences>(() => getPreferences());
  const update = useCallback((patch: Partial<Preferences>) => {
    setPreferences(updatePreferences(patch));
  }, []);
  const value = useMemo(() => ({ preferences, update }), [preferences, update]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function usePreferences(): PreferencesContextValue {
  const value = useContext(Context);
  if (!value) throw new Error("PreferencesProvider is required");
  return value;
}
