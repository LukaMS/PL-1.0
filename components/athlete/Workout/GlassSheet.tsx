import { BlurView } from "expo-blur";
import React from "react";
import { Modal, Pressable, View } from "react-native";
import { Card, Text, XStack, YStack } from "tamagui";

export function GlassSheet({
  open,
  onClose,
  title,
  rightAction,
  children,
  palette,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
  palette: any;
}) {
  return (
    <Modal
      visible={open}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable
        style={{ flex: 1, backgroundColor: "rgba(0,0,0,0.45)" }}
        onPress={onClose}
      />

      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0 }}>
        <BlurView
          intensity={palette.text === "#F5F7FF" ? 24 : 35}
          tint={palette.text === "#F5F7FF" ? "dark" : "light"}
        >
          <Card
            borderTopLeftRadius={22}
            borderTopRightRadius={22}
            backgroundColor={palette.glass}
            borderWidth={1}
            borderColor={palette.stroke}
            p="$4"
          >
            <XStack ai="center" jc="space-between" mb="$3">
              <Text fontSize="$6" fontWeight="900" color={palette.text}>
                {title}
              </Text>
              {rightAction}
            </XStack>

            <YStack gap="$3">{children}</YStack>
          </Card>
        </BlurView>
      </View>
    </Modal>
  );
}
