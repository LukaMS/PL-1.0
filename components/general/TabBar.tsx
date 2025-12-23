import { Tabs } from "expo-router";
import React from "react";
import { Platform } from "react-native";
import { YStack } from "tamagui";

export type TabScreenConfig = {
  /** expo-router segment inside this (tabs) group: "index", "profile", etc. */
  name: string;

  /** label under the icon */
  title?: string;

  /** render an icon */
  icon?: (args: { color: string; size: number; focused: boolean }) => React.ReactNode;

  /** hide from the tab bar (still exists as a route) */
  hidden?: boolean;

  /** intercept tab press (e.g. open drawer) */
  onPress?: () => void;
};

type Props = {
  screens: TabScreenConfig[];
};

export default function AppTabs({ screens }: Props) {
  return (
    <YStack f={1}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: "#7c3aed",
          tabBarInactiveTintColor: "#9ca3af",
          tabBarStyle: {
            backgroundColor: "white",
            borderTopWidth: 1,
            borderTopColor: "#e5e7eb",
            paddingBottom: Platform.OS === "ios" ? 20 : 8,
            paddingTop: 8,
            height: Platform.OS === "ios" ? 88 : 60,
          },
          tabBarLabelStyle: {
            fontSize: 12,
            fontWeight: "600",
          },
        }}
      >
        {screens.map((s) => (
          <Tabs.Screen
            key={s.name}
            name={s.name}
            options={{
              title: s.title,
              tabBarIcon: s.icon
                ? ({ color, size, focused }) => s.icon!({ color, size, focused })
                : undefined,
              ...(s.hidden ? { tabBarButton: () => null } : null),
            }}
            listeners={
              s.onPress
                ? {
                    tabPress: (e) => {
                      e.preventDefault();
                      s.onPress?.();
                    },
                  }
                : undefined
            }
          />
        ))}
      </Tabs>
    </YStack>
  );
}
