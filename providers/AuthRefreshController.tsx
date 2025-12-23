import { supabase } from "@/lib/supabase";
import NetInfo from "@react-native-community/netinfo";
import React from "react";
import { AppState, AppStateStatus } from "react-native";

export function SupabaseAutoRefreshController() {
  React.useEffect(() => {
    let appState: AppStateStatus = AppState.currentState;
    let isOnline = true;
    let running = false;

    const update = () => {
      const shouldRun = appState === "active" && isOnline;

      if (shouldRun && !running) {
        supabase.auth.startAutoRefresh();
        running = true;
      }

      if (!shouldRun && running) {
        supabase.auth.stopAutoRefresh();
        running = false;
      }
    };

    const appSub = AppState.addEventListener("change", (next) => {
      appState = next;
      update();
    });

    const netUnsub = NetInfo.addEventListener((state) => {
      isOnline = state.isConnected !== false;
      update();
    });
    update();

    return () => {
      appSub.remove();
      netUnsub();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  return null;
}
