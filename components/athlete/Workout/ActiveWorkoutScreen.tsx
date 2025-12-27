import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import {
  Check,
  ChevronLeft,
  Clock,
  Plus,
  Save,
  StickyNote,
  Trash2,
  X,
} from "lucide-react-native";
import React, { useMemo, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  TouchableOpacity,
  View,
} from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button, Card, Input, Text, XStack, YStack } from "tamagui";
import { ExercisePickerSheet } from "./ExercisePickerSheet";
import { GlassSheet } from "./GlassSheet";

type Exercise = {
  id: string;
  name: string;
  category: string;
  description?: string;
};
type ExerciseSet = {
  id: string;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rpe: number | null;
  completed?: boolean;
};
type WorkoutExerciseWithDetails = {
  id: string;
  exercise: Exercise;
  sets: ExerciseSet[];
};
type WorkoutWithDetails = { id: string; name: string };

type Props = {
  isDark: boolean;
  saving: boolean;
  workout: WorkoutWithDetails | null;
  elapsedSec: number;
  formatTime: (n: number) => string;

  exercises: WorkoutExerciseWithDetails[];

  notes: string;
  setNotes: (s: string) => void;

  pickerOpen: boolean;
  setPickerOpen: (b: boolean) => void;
  catalog: Exercise[];
  loadCatalog: () => Promise<void>;

  handleCancel: () => void;
  handleFinish: () => Promise<void>;
  handleDeleteExercise: (id: string) => void;
  handleAddExercise: (e: Exercise) => Promise<void>;
  handleAddSet: (exerciseId: string) => Promise<void>;
  handleDeleteSet: (setId: string, exerciseId: string) => Promise<void>;
  handleUpdateSet: (
    setId: string,
    exerciseId: string,
    updates: Partial<ExerciseSet>
  ) => Promise<void> | void;
};

const ExerciseList = React.memo(function ExerciseList({
  exercises,
  palette,
  saving,
  handleDeleteExercise,
  handleAddSet,
  handleDeleteSet,
  handleUpdateSet,
}: {
  exercises: any[];
  palette: any;
  saving: boolean;
  handleDeleteExercise: (id: string) => void;
  handleAddSet: (exerciseId: string) => Promise<void>;
  handleDeleteSet: (setId: string, exerciseId: string) => Promise<void>;
  handleUpdateSet: (setId: string, exerciseId: string, updates: any) => void;
}) {
  return (
    <FlatList
      data={exercises}
      keyExtractor={(item) => item.id}
      contentContainerStyle={{ padding: 16, paddingBottom: 130 }}
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) => (
        <ExerciseCard
          palette={palette}
          saving={saving}
          ex={item}
          onDeleteExercise={() => handleDeleteExercise(item.id)}
          onAddSet={() => handleAddSet(item.id)}
          onDeleteSet={(setId) => handleDeleteSet(setId, item.id)}
          onUpdateSet={(setId, updates) =>
            handleUpdateSet(setId, item.id, updates)
          }
        />
      )}
    />
  );
});

function CellInput({
  value,
  onChangeText,
  onCommit,
  placeholder,
  palette,
  locked,
  saving,
  onFocus,
  onBlur,
}: {
  value: string;
  onChangeText: (t: string) => void;
  onCommit: () => void;
  placeholder: string;
  palette: any;
  locked: boolean;
  saving: boolean;
  onFocus?: () => void;
  onBlur?: () => void;
}) {
  return (
    <Input
      value={value}
      onChangeText={onChangeText}
      onBlur={() => {
        onCommit();
        onBlur?.();
      }}
      onFocus={onFocus}
      placeholder={placeholder}
      placeholderTextColor={palette.sub}
      keyboardType="numeric"
      editable={!saving && !locked}
      textAlign="center"
      height={40}
      borderRadius="$8"
      backgroundColor={locked ? "rgba(255,255,255,0.04)" : "transparent"}
      borderWidth={1}
      borderColor={palette.stroke}
      color={locked ? palette.sub : palette.text}
      fontWeight="900"
      flex={1}
    />
  );
}

export function ActiveWorkoutScreenUI({
  isDark,
  saving,
  workout,
  elapsedSec,
  formatTime,
  exercises,
  notes,
  setNotes,
  pickerOpen,
  setPickerOpen,
  catalog,
  loadCatalog,
  handleCancel,
  handleFinish,
  handleDeleteExercise,
  handleAddExercise,
  handleAddSet,
  handleDeleteSet,
  handleUpdateSet,
}: Props) {
  const [notesOpen, setNotesOpen] = useState(false);

  const palette = useMemo(() => {
    // Glass looks better with slightly “tinted” gradients behind it
    if (isDark) {
      return {
        bgA: "#070A12",
        bgB: "#0B1020",
        bgC: "#120B25",
        glass: "rgba(255,255,255,0.08)",
        stroke: "rgba(255,255,255,0.14)",
        text: "#F5F7FF",
        sub: "rgba(245,247,255,0.65)",
        accent: "#8B5CF6",
        danger: "#EF4444",
        muted: "rgba(255,255,255,0.06)",
      };
    }
    return {
      bgA: "#f5f5f5",
      bgB: "#eef2ff",
      bgC: "#ffffff",
      glass: "rgba(255,255,255,0.75)",
      muted: "rgba(0,0,0,0.04)",
      stroke: "#e5e7eb",
      text: "#111827",
      sub: "rgba(17,24,39,0.55)",
      accent: "#7c3aed",
      danger: "#ef4444",
    };
  }, [isDark]);

  const insets = useSafeAreaInsets();

  const Header = (
    <BlurView
      intensity={isDark ? 22 : 35}
      tint={isDark ? "dark" : "light"}
      style={{
        borderBottomWidth: 1,
        borderBottomColor: palette.stroke,
        paddingTop: insets.top - 8,
      }}
    >
      <XStack px="$4" py="$3" ai="center" jc="space-between">
        <Button
          size="$3"
          chromeless
          disabled={saving}
          onPress={handleCancel}
          pressStyle={{ opacity: 0.6 }}
          aria-label="Back"
        >
          <ChevronLeft size={24} color={palette.text} />
        </Button>

        <YStack ai="center" gap="$1" maxWidth="70%">
          <Text
            numberOfLines={1}
            fontSize="$5"
            fontWeight="800"
            color={palette.text}
          >
            {workout?.name ?? "Active Workout"}
          </Text>

          <XStack ai="center" gap="$2">
            <XStack
              ai="center"
              gap="$2"
              px="$2.5"
              py="$1"
              borderRadius="$10"
              backgroundColor={palette.muted}
              borderWidth={1}
              borderColor={palette.stroke}
            >
              <Clock size={14} color={palette.sub} />
              <Text fontSize="$2" fontWeight="700" color={palette.sub}>
                {formatTime(elapsedSec)}
              </Text>
            </XStack>

            <XStack
              ai="center"
              px="$2.5"
              py="$1"
              borderRadius="$10"
              backgroundColor={palette.muted}
              borderWidth={1}
              borderColor={palette.stroke}
            >
              <Text fontSize="$2" fontWeight="700" color={palette.sub}>
                {exercises.length} exercises
              </Text>
            </XStack>
          </XStack>
        </YStack>

        <Button
          size="$3"
          chromeless
          disabled={saving}
          onPress={() => setNotesOpen(true)}
          pressStyle={{ opacity: 0.6 }}
          aria-label="Notes"
        >
          <XStack ai="center" gap="$2">
            <StickyNote size={20} color={palette.text} />
            <Text fontSize="$3" fontWeight="800" color={palette.text}>
              Notes
            </Text>
          </XStack>
        </Button>
      </XStack>
    </BlurView>
  );

  return (
    <View style={{ flex: 1, backgroundColor: palette.bgA }}>
      <LinearGradient
        colors={
          isDark
            ? [palette.bgA, palette.bgB, palette.bgC]
            : [palette.bgC, palette.bgB, palette.bgA]
        }
        style={{ position: "absolute", inset: 0 }}
      />
      <StatusBar translucent backgroundColor="transparent" />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {Header}

        <ExerciseList
          exercises={exercises}
          palette={palette}
          saving={saving}
          handleDeleteExercise={handleDeleteExercise}
          handleAddSet={handleAddSet}
          handleDeleteSet={handleDeleteSet}
          handleUpdateSet={handleUpdateSet}
        />

        {/* Floating bottom action bar */}
        <View style={{ position: "absolute", left: 16, right: 16, bottom: 16 }}>
          <BlurView
            intensity={isDark ? 22 : 35}
            tint={isDark ? "dark" : "light"}
            style={{
              borderRadius: 18,
              borderWidth: 1,
              borderColor: palette.stroke,
              overflow: "hidden",
            }}
          >
            <XStack p="$3" gap="$2" ai="center">
              <Button
                f={1}
                height={44}
                borderRadius="$10"
                backgroundColor={palette.glass}
                borderWidth={1}
                borderColor={palette.stroke}
                disabled={saving}
                onPress={() => setPickerOpen(true)}
                icon={Plus}
                pressStyle={{ opacity: 0.85 }}
              >
                Add Exercise
              </Button>

              <Button
                f={1}
                height={44}
                borderRadius="$10"
                backgroundColor={palette.accent}
                color="white"
                disabled={saving}
                onPress={handleFinish}
                pressStyle={{ opacity: 0.9 }}
                icon={saving ? undefined : Save}
              >
                {saving ? "Saving…" : "Finish"}
              </Button>
            </XStack>
          </BlurView>
        </View>

        {/* Notes sheet */}
        <GlassSheet
          open={notesOpen}
          onClose={() => setNotesOpen(false)}
          title="Workout notes"
          palette={palette}
          rightAction={
            <Button size="$3" chromeless onPress={() => setNotesOpen(false)}>
              <X size={22} color={palette.text} />
            </Button>
          }
        >
          <YStack gap="$3">
            <Text color={palette.sub} fontWeight="700">
              Keep it quick — cues, how it felt, wins, anything.
            </Text>

            <Card
              p="$3"
              borderRadius="$6"
              backgroundColor={palette.glass}
              borderWidth={1}
              borderColor={palette.stroke}
            >
              <Input
                value={notes}
                onChangeText={setNotes}
                placeholder="e.g., Squat moved fast. Bar path clean. RPE felt honest."
                placeholderTextColor={palette.sub}
                multiline
                numberOfLines={6}
                editable={!saving}
                color={palette.text}
                backgroundColor="transparent"
                borderWidth={0}
                textAlignVertical="top"
              />
            </Card>

            <Button
              height={44}
              borderRadius="$10"
              backgroundColor={palette.accent}
              color="white"
              onPress={() => setNotesOpen(false)}
              disabled={saving}
            >
              Done
            </Button>
          </YStack>
        </GlassSheet>

        {/* Exercise picker sheet */}
        <ExercisePickerSheet
          open={pickerOpen}
          onClose={() => setPickerOpen(false)}
          palette={palette}
          exercises={catalog}
          onSelect={handleAddExercise}
          onRefresh={loadCatalog}
          disabled={saving}
        />
      </KeyboardAvoidingView>
    </View>
  );
}

function ExerciseCard({
  palette,
  saving,
  ex,
  onDeleteExercise,
  onAddSet,
  onDeleteSet,
  onUpdateSet,
}: {
  palette: any;
  saving: boolean;
  ex: { id: string; exercise: any; sets: any[] };
  onDeleteExercise: () => void;
  onAddSet: () => void;
  onDeleteSet: (setId: string) => void;
  onUpdateSet: (setId: string, updates: any) => void;
}) {
  return (
    <Card
      mb="$3"
      p="$3.5"
      borderRadius={18}
      backgroundColor={palette.glass}
      borderWidth={1}
      borderColor={palette.stroke}
    >
      {/* Exercise header */}
      <XStack ai="center" jc="space-between" mb="$2">
        <YStack gap="$1" f={1}>
          <Text
            fontSize="$5"
            fontWeight="900"
            color={palette.text}
            numberOfLines={1}
          >
            {ex.exercise.name}
          </Text>

          <XStack ai="center" gap="$2">
            <XStack
              px="$2"
              py="$1"
              borderRadius="$10"
              backgroundColor={palette.muted}
              borderWidth={1}
              borderColor={palette.stroke}
            >
              <Text
                fontSize="$2"
                fontWeight="800"
                color={palette.sub}
                textTransform="capitalize"
              >
                {(ex.exercise.category ?? "").replaceAll("_", " ")}
              </Text>
            </XStack>
            <Text fontSize="$2" color={palette.sub} fontWeight="700">
              {ex.sets.length} sets
            </Text>
          </XStack>
        </YStack>

        <Button
          size="$3"
          chromeless
          onPress={onDeleteExercise}
          disabled={saving}
          pressStyle={{ opacity: 0.7 }}
          aria-label="Delete exercise"
        >
          <Trash2 size={22} color={palette.danger} />
        </Button>
      </XStack>

      {/* Table header */}
      <XStack
        ai="center"
        px="$2"
        py="$1.5"
        borderRadius="$8"
        backgroundColor={palette.muted}
        borderWidth={1}
        borderColor={palette.stroke}
        mb="$2"
      >
        <Text width={46} color={palette.sub} fontSize="$1" fontWeight="900">
          SET
        </Text>
        <Text
          flex={1}
          color={palette.sub}
          fontSize="$1"
          fontWeight="900"
          textAlign="center"
        >
          WT
        </Text>
        <Text
          flex={1}
          color={palette.sub}
          fontSize="$1"
          fontWeight="900"
          textAlign="center"
        >
          REPS
        </Text>
        <Text
          flex={1}
          color={palette.sub}
          fontSize="$1"
          fontWeight="900"
          textAlign="center"
        >
          RPE
        </Text>
        <Text
          width={44}
          color={palette.sub}
          fontSize="$1"
          fontWeight="900"
          textAlign="center"
        >
          ✓
        </Text>
      </XStack>

      <YStack gap="$2">
        {ex.sets.map((set: any) => (
          <SetRow
            key={set.id}
            palette={palette}
            saving={saving}
            set={set}
            onDelete={() => onDeleteSet(set.id)}
            onUpdate={(updates) => onUpdateSet(set.id, updates)}
          />
        ))}

        <Button
          height={44}
          borderRadius="$10"
          backgroundColor={palette.muted}
          borderWidth={1}
          borderColor={palette.stroke}
          disabled={saving}
          onPress={onAddSet}
          pressStyle={{ opacity: 0.9 }}
          icon={Plus}
        >
          Add set
        </Button>
      </YStack>
    </Card>
  );
}

function SetRow({
  palette,
  saving,
  set,
  onDelete,
  onUpdate,
}: {
  palette: any;
  saving: boolean;
  set: any;
  onDelete: () => void;
  onUpdate: (updates: any) => void;
}) {
  const locked = !!set.completed;

  const [wt, setWt] = React.useState(
    set.weight == null || set.weight === 0 ? "" : String(set.weight)
  );
  const [rp, setRp] = React.useState(
    set.reps == null || set.reps === 0 ? "" : String(set.reps)
  );
  const [rpe, setRpe] = React.useState(
    typeof set.rpe === "number" && set.rpe > 0 ? String(set.rpe) : ""
  );

  React.useEffect(() => {
    setWt(set.weight == null || set.weight === 0 ? "" : String(set.weight));
    setRp(set.reps == null || set.reps === 0 ? "" : String(set.reps));
    setRpe(typeof set.rpe === "number" && set.rpe > 0 ? String(set.rpe) : "");
  }, [set.weight, set.reps, set.rpe]);

  const toNumOrNull = (t: string) => {
    const x = t.trim();
    if (!x) return null;
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  };

  return (
    <Swipeable
      enabled={!saving}
      overshootRight={false}
      renderRightActions={() => (
        <View
          style={{
            width: 92,
            paddingLeft: 10,
            paddingVertical: 8,
            justifyContent: "center",
          }}
        >
          <YStack
            jc="center"
            ai="center"
            height={44}
            width={58}
            borderRadius={14}
            backgroundColor={palette.danger}
          >
            <TouchableOpacity
              onPress={onDelete}
              disabled={saving}
              accessibilityLabel="Delete set"
            >
              <Trash2 size={20} color="white" />
            </TouchableOpacity>
          </YStack>
        </View>
      )}
      containerStyle={{ borderRadius: 14 }}
    >
      <XStack
        ai="center"
        gap="$2"
        px="$2"
        py="$2"
        borderRadius={14}
        backgroundColor={locked ? "rgba(34,197,94,0.10)" : "transparent"}
        borderWidth={1}
        borderColor={locked ? "rgba(34,197,94,0.35)" : palette.stroke}
      >
        <XStack width={46} ai="center" jc="center">
          <Text
            fontWeight="900"
            color={locked ? "rgba(34,197,94,0.95)" : palette.sub}
          >
            {set.set_number}
          </Text>
        </XStack>

        <CellInput
          value={wt}
          placeholder="—"
          palette={palette}
          locked={locked}
          saving={saving}
          onChangeText={(t) => !locked && setWt(t)}
          onCommit={() => {
            if (saving || locked) return;
            const n = toNumOrNull(wt);
            if (n !== set.weight) onUpdate({ weight: n });
          }}
        />

        <CellInput
          value={rp}
          placeholder="—"
          palette={palette}
          locked={locked}
          saving={saving}
          onChangeText={(t) => !locked && setRp(t)}
          onCommit={() => {
            if (saving || locked) return;
            const n = toNumOrNull(rp);
            if (n !== set.reps) onUpdate({ reps: n });
          }}
        />

        <CellInput
          value={rpe}
          placeholder="—"
          palette={palette}
          locked={locked}
          saving={saving}
          onChangeText={(t) => !locked && setRpe(t)}
          onCommit={() => {
            if (saving || locked) return;
            const raw = toNumOrNull(rpe);
            const clamped = raw == null ? null : Math.max(1, Math.min(10, raw));
            if (clamped !== set.rpe) onUpdate({ rpe: clamped });
          }}
        />

        <Button
          width={44}
          height={40}
          borderRadius="$8"
          backgroundColor={locked ? "rgba(34,197,94,0.9)" : palette.muted}
          borderWidth={1}
          borderColor={locked ? "rgba(34,197,94,0.9)" : palette.stroke}
          onPress={() => onUpdate({ completed: !locked })}
          disabled={saving}
          pressStyle={{ opacity: 0.9 }}
          aria-label={locked ? "Mark incomplete" : "Mark complete"}
        >
          <Check size={20} color={locked ? "white" : palette.sub} />
        </Button>
      </XStack>
    </Swipeable>
  );
}
