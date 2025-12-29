import { DrawerNavigationProp } from "@react-navigation/drawer";
import { useNavigation } from "@react-navigation/native";
import {
  Apple,
  Dumbbell,
  History,
  Home,
  MoreHorizontal,
  User,
} from "lucide-react-native";
import React, { useMemo } from "react";
import { View } from "react-native";

import AppTabs, { TabScreenConfig } from "@/components/general/TabBar";

export default function TabsLayout() {
  const navigation = useNavigation<DrawerNavigationProp<any>>();

  const screens: TabScreenConfig[] = useMemo(
    () => [
      {
        name: "profile",
        title: "Profile",
        icon: ({ color, size }: { color: string; size: number }) => (
          <User size={size} color={color} />
        ),
      },
      {
        name: "history/history",
        title: "History",
        icon: ({ color, size }: { color: string; size: number }) => (
          <History size={size} color={color} />
        ),
      },
      {
        name: "index",
        title: "Home",
        icon: ({ color, size }: { color: string; size: number }) => (
          <Home size={size} color={color} />
        ),
      },
      {
        name: "exercises",
        title: "Exercises",
        icon: ({ color, size }: { color: string; size: number }) => (
          <Dumbbell size={size} color={color} />
        ),
      },
      {
        name: "nutrition",
        title: "Nutrition",
        icon: ({ color, size }: { color: string; size: number }) => (
          <Apple size={size} color={color} />
        ),
      },

      // drawer-only routes: exist, but don't appear in the tab bar
      { name: "chat", hidden: true },
      { name: "programs", hidden: true },

      // "More" tab: open drawer instead of routing
      {
        name: "more",
        title: "More",
        icon: ({ color, size }: { color: string; size: number }) => (
          <View style={{ position: "relative" }}>
            <MoreHorizontal size={size} color={color} />
          </View>
        ),
        onPress: () => navigation.openDrawer(),
      },
    ],
    [navigation]
  );

  return <AppTabs screens={screens} />;
}
