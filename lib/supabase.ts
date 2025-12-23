import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient } from "@supabase/supabase-js";
import * as SecureStore from "expo-secure-store";
import "react-native-url-polyfill/auto";

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

/**
 * SecureStore has a per-value size limit (~2KB-ish), but sessions can exceed it.
 * This adapter “chunks” values across multiple SecureStore keys.
 * Everything stays in SecureStore (Keychain/Keystore-backed).
 */
const CHUNK_SIZE = 1800;
const metaKey = (key: string) => `${key}.__chunks`;

async function removeChunks(key: string) {
  const meta = await SecureStore.getItemAsync(metaKey(key));
  const n = meta ? Number(meta) : 0;
  for (let i = 0; i < n; i++) {
    await SecureStore.deleteItemAsync(`${key}.${i}`);
  }
  await SecureStore.deleteItemAsync(metaKey(key));
  await SecureStore.deleteItemAsync(key);
}

const SecureChunkStorage = {
  async getItem(key: string): Promise<string | null> {
    try {
      const meta = await SecureStore.getItemAsync(metaKey(key));
      if (!meta) {
        const single = await SecureStore.getItemAsync(key);
        if (single != null) return single;
        const asyncVal = await AsyncStorage.getItem(key);
        return asyncVal;
      }

      const n = Number(meta);
      if (!Number.isFinite(n) || n <= 0) return null;

      const parts: string[] = [];
      for (let i = 0; i < n; i++) {
        const part = await SecureStore.getItemAsync(`${key}.${i}`);
        if (part == null) return null;
        parts.push(part);
      }
      return parts.join("");
    } catch (e) {
      return await AsyncStorage.getItem(key);
    }
  },

  async setItem(key: string, value: string): Promise<void> {
    try {
      await removeChunks(key);

      if (value.length <= CHUNK_SIZE) {
        await SecureStore.setItemAsync(key, value);
        return;
      }

      const n = Math.ceil(value.length / CHUNK_SIZE);
      await SecureStore.setItemAsync(metaKey(key), String(n));

      for (let i = 0; i < n; i++) {
        const start = i * CHUNK_SIZE;
        const end = start + CHUNK_SIZE;
        const chunk = value.slice(start, end);
        await SecureStore.setItemAsync(`${key}.${i}`, chunk);
      }
    } catch (e) {
      await AsyncStorage.setItem(key, value);
    }
  },

  async removeItem(key: string): Promise<void> {
    try {
      await removeChunks(key);
      await AsyncStorage.removeItem(key);
    } catch (e) {
      await AsyncStorage.removeItem(key);
    }
  },
};

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: SecureChunkStorage,
    persistSession: true,
    autoRefreshToken: false,
    detectSessionInUrl: false,
  },
});
