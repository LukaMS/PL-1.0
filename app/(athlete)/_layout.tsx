import { ActiveWorkoutProvider } from "@/providers/ActiveWorkout.provider";
import { DrawerContentScrollView, DrawerItem } from "@react-navigation/drawer";
import { router } from "expo-router";
import { Drawer } from "expo-router/drawer";
import { BookOpen, MessageCircle } from "lucide-react-native";
import React from "react";
import { Text, View } from "react-native";

const drawerItems = [
  { label: "Chat", href: "/(athlete)/(tabs)/chat", icon: MessageCircle },
  { label: "Programs", href: "/(athlete)/(tabs)/programs", icon: BookOpen },
] as const;

function CustomDrawerContent(props: any) {
  return (
    <DrawerContentScrollView {...props}>
      <View style={{ paddingTop: 20 }}>
        <Text
          style={{
            fontSize: 24,
            fontWeight: "bold",
            paddingHorizontal: 20,
            paddingBottom: 20,
            color: "#7c3aed",
          }}
        >
          Menu
        </Text>

        {drawerItems.map((item) => (
          <DrawerItem
            key={item.label}
            label={item.label}
            icon={({ color, size }) => <item.icon color={color} size={size} />}
            onPress={() => router.push(item.href as any)}
            activeTintColor="#7c3aed"
            inactiveTintColor="#6b7280"
          />
        ))}
      </View>
    </DrawerContentScrollView>
  );
}

export default function AthleteLayout() {
  return (
    <ActiveWorkoutProvider>
      <Drawer
        drawerContent={(props) => <CustomDrawerContent {...props} />}
        screenOptions={{
          headerShown: false,
          drawerStyle: { backgroundColor: "#ffffff", width: 280 },
        }}
      >
        <Drawer.Screen name="(tabs)" options={{ headerShown: false }} />
      </Drawer>
    </ActiveWorkoutProvider>
  );
}
