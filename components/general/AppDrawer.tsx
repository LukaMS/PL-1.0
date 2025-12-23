import { DrawerContentScrollView, DrawerItem } from "@react-navigation/drawer";
import { router } from "expo-router";
import { Drawer } from "expo-router/drawer";
import React from "react";
import { Text, View } from "react-native";

export type DrawerItemConfig = {
  label: string;
  href: string; // must be a valid route
  icon?: (args: { color: string; size: number }) => React.ReactNode;
};

function DrawerContent({
  items,
  title = "Menu",
  ...props
}: any & { items: DrawerItemConfig[]; title?: string }) {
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
          {title}
        </Text>

        {items.map((item: DrawerItemConfig) => (
            <DrawerItem
                key={item.label}
                label={item.label}
                icon={item.icon}
                onPress={() => router.push(item.href as any)}
                activeTintColor="#7c3aed"
                inactiveTintColor="#6b7280"
            />
        ))}
      </View>
    </DrawerContentScrollView>
  );
}

export default function AppDrawer({
  items,
  children,
}: {
  items: DrawerItemConfig[];
  children: React.ReactNode;
}) {
  return (
    <Drawer
      drawerContent={(props) => <DrawerContent {...props} items={items} />}
      screenOptions={{
        headerShown: false,
        drawerStyle: { backgroundColor: "#ffffff", width: 280 },
      }}
    >
      {children}
    </Drawer>
  );
}
