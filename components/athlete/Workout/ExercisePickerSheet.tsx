import { BlurView } from "expo-blur";
import { Plus, Search, X } from "lucide-react-native";
import React, { useEffect, useMemo, useState } from "react";
import { FlatList, Modal, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Card, Input, Text, XStack, YStack } from "tamagui";

const CATEGORIES = [
  "All",
  "Legs",
  "Chest",
  "Back",
  "Shoulders",
  "Arms",
  "Core",
  "Full Body",
];

type Exercise = {
  id: string;
  name: string;
  category: string;
  description?: string;
};

export function ExercisePickerSheet({
  open,
  onClose,
  exercises,
  onSelect,
  onRefresh,
  disabled = false,
  palette,
}: {
  open: boolean;
  onClose: () => void;
  exercises: Exercise[];
  onSelect: (exercise: Exercise) => void | Promise<void>;
  onRefresh?: () => Promise<void>;
  disabled?: boolean;
  palette: any;
}) {
  const insets = useSafeAreaInsets();
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");

  useEffect(() => {
    if (!open) return;
    (async () => {
      if (onRefresh) await onRefresh();
    })();
  }, [open]);

  const filteredExercises = useMemo(() => {
    let filtered = exercises;

    if (selectedCategory !== "All") {
      const key = selectedCategory.toLowerCase().replace(" ", "_");
      filtered = filtered.filter(
        (e) => (e.category ?? "").toLowerCase() === key
      );
    }

    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      filtered = filtered.filter(
        (e) =>
          e.name.toLowerCase().includes(q) ||
          (e.category ?? "").toLowerCase().includes(q)
      );
    }

    return filtered;
  }, [exercises, searchQuery, selectedCategory]);

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: palette.bgA }}>
        {/* Full-screen glass backdrop */}
        <BlurView tint="light" intensity={35} style={{ flex: 1 }}>
          {/* Top safe-area + header */}
          <View
            style={{
              paddingTop: insets.top,
              borderBottomWidth: 1,
              borderBottomColor: palette.stroke,
            }}
          >
            <XStack px="$4" py="$3" ai="center" jc="space-between">
              <YStack>
                <Text fontSize="$6" fontWeight="900" color={palette.text}>
                  Add exercise
                </Text>
                <Text fontSize="$3" fontWeight="700" color={palette.sub}>
                  {filteredExercises.length} results
                </Text>
              </YStack>

              <XStack gap="$2">
                <Button
                  size="$3"
                  chromeless
                  disabled={disabled}
                  onPress={() => {}}
                >
                  <Plus size={22} color={palette.text} />
                </Button>
                <Button
                  size="$3"
                  chromeless
                  onPress={onClose}
                  disabled={disabled}
                >
                  <X size={22} color={palette.text} />
                </Button>
              </XStack>
            </XStack>

            {/* Search */}
            <XStack px="$4" pb="$3">
              <Card
                flex={1}
                p="$2.5"
                borderRadius="$10"
                backgroundColor={palette.glass}
                borderWidth={1}
                borderColor={palette.stroke}
              >
                <XStack ai="center" gap="$2">
                  <Search size={18} color={palette.sub} />
                  <Input
                    flex={1}
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search exercises..."
                    placeholderTextColor={palette.sub}
                    editable={!disabled}
                    backgroundColor="transparent"
                    borderWidth={0}
                    color={palette.text}
                  />
                  {!!searchQuery && (
                    <TouchableOpacity
                      onPress={() => setSearchQuery("")}
                      disabled={disabled}
                    >
                      <X size={18} color={palette.sub} />
                    </TouchableOpacity>
                  )}
                </XStack>
              </Card>
            </XStack>

            {/* Categories */}
            <XStack px="$4" pb="$3">
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={CATEGORIES}
                keyExtractor={(c) => c}
                contentContainerStyle={{ gap: 8 }}
                renderItem={({ item: c }) => {
                  const active = selectedCategory === c;
                  return (
                    <Button
                      height={34}
                      borderRadius="$10"
                      backgroundColor={active ? palette.accent : palette.glass}
                      borderWidth={1}
                      borderColor={active ? palette.accent : palette.stroke}
                      color={active ? "white" : palette.text}
                      onPress={() => setSelectedCategory(c)}
                      disabled={disabled}
                      pressStyle={{ opacity: 0.9 }}
                    >
                      {c}
                    </Button>
                  );
                }}
              />
            </XStack>
          </View>

          {/* List fills the remaining space (this is the key part) */}
          <FlatList
            data={filteredExercises}
            keyExtractor={(e) => e.id}
            style={{ flex: 1 }}
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: 12,
              paddingBottom: Math.max(insets.bottom, 16) + 16,
              gap: 10,
              flexGrow: 1, // ✅ keeps it full-height even with short lists
            }}
            ListEmptyComponent={
              <YStack flex={1} ai="center" jc="center" py="$8" gap="$2">
                <Text
                  fontSize="$5"
                  fontWeight="900"
                  color={palette.sub}
                  textAlign="center"
                >
                  No exercises found
                </Text>
                <Text
                  fontSize="$3"
                  fontWeight="700"
                  color={palette.sub}
                  textAlign="center"
                >
                  Try a different search or category.
                </Text>
              </YStack>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => !disabled && onSelect(item)}
                disabled={disabled}
                activeOpacity={0.85}
              >
                <Card
                  p="$3"
                  borderRadius={16}
                  backgroundColor={palette.glass}
                  borderWidth={1}
                  borderColor={palette.stroke}
                >
                  <Text fontSize="$5" fontWeight="900" color={palette.text}>
                    {item.name}
                  </Text>

                  <XStack mt="$2" ai="center" jc="space-between">
                    <Text
                      fontSize="$2"
                      fontWeight="800"
                      color={palette.sub}
                      textTransform="capitalize"
                    >
                      {(item.category ?? "").replaceAll("_", " ")}
                    </Text>
                    <Text fontSize="$2" fontWeight="800" color={palette.sub}>
                      Tap to add
                    </Text>
                  </XStack>

                  {!!item.description && (
                    <Text
                      mt="$2"
                      fontSize="$2"
                      color={palette.sub}
                      numberOfLines={2}
                    >
                      {item.description}
                    </Text>
                  )}
                </Card>
              </TouchableOpacity>
            )}
          />
        </BlurView>
      </View>
    </Modal>
  );
}
