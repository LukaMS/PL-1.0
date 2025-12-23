import {
    Award,
    BadgeCheck,
    BarChart3,
    Calendar,
    Edit,
    ExternalLink,
    Instagram,
    MapPin,
    Settings,
    Star,
    Trophy,
    Users,
} from 'lucide-react-native';
import React, { useMemo } from 'react';
import { Linking, RefreshControl, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Text, XStack, YStack } from 'tamagui';

// ✅ Match your SQLite schema column names (snake_case)
export type ProfileRow = {
  id: string;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  avatar_url?: string | null;
  last_seen_at?: string | null;
  is_active?: number | null;
};

export type CoachProfileRow = {
  id: string;
  years_coaching?: number | null;
  biography?: string | null;
  specialties_json?: string | null;       // JSON string array
  coaching_format?: string | null;        // 'online' | 'in_person' | 'hybrid'
  accepting_new?: number | null;          // 0/1
  athlete_levels_json?: string | null;    // JSON string array
  location?: string | null;
  instagram_handle?: string | null;
  monthly_rate?: number | null;
  website?: string | null;
  certifications?: string | null;         // could be comma/newline separated
  gender?: string | null;
};

type Achievement = {
  id: string;
  title: string;
  description: string;
  icon: 'trophy' | 'award' | 'star' | string;
  date?: string;
};

type Props = {
  profile: ProfileRow | null;
  coachProfile: CoachProfileRow | null;

  // Keep your existing stats contract (or make it optional)
  stats?: {
    totalAthletes: number;
    activePrograms: number;
    totalProgramsCreated: number;
    averageAthleteRetention: string;
    totalWorkoutsCoached: number;
    successStories: number;
  };

  achievements?: Achievement[];

  refreshing: boolean;
  onRefresh: () => Promise<void>;
  handleEditProfile: () => void;
  handleSettingsPress: () => void;
  handleViewAchievements: () => void;
};

function safeJsonStringArray(json: string | null | undefined): string[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.filter(Boolean).map(String) : [];
  } catch {
    return [];
  }
}

function splitCertifications(certifications: string | null | undefined): string[] {
  if (!certifications) return [];
  // supports comma-separated or newline-separated
  return certifications
    .split(/\n|,/g)
    .map(s => s.trim())
    .filter(Boolean);
}

function openMaybeUrl(url: string) {
  const withScheme = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  Linking.openURL(withScheme).catch(() => {});
}

export default function CoachProfileComponent({
  profile,
  coachProfile,
  stats,
  achievements = [],
  refreshing,
  onRefresh,
  handleEditProfile,
  handleSettingsPress,
  handleViewAchievements,
}: Props) {
  const fullName = useMemo(() => {
    const first = profile?.first_name?.trim() ?? '';
    const last = profile?.last_name?.trim() ?? '';
    const name = `${first} ${last}`.trim();
    return name || 'Coach';
  }, [profile?.first_name, profile?.last_name]);

  const initials = useMemo(() => {
    const f = profile?.first_name?.trim()?.[0] ?? '';
    const l = profile?.last_name?.trim()?.[0] ?? '';
    const i = `${f}${l}`.toUpperCase();
    return i || 'C';
  }, [profile?.first_name, profile?.last_name]);

  const specialties = useMemo(
    () => safeJsonStringArray(coachProfile?.specialties_json),
    [coachProfile?.specialties_json]
  );

  const athleteLevels = useMemo(
    () => safeJsonStringArray(coachProfile?.athlete_levels_json),
    [coachProfile?.athlete_levels_json]
  );

  const certificationList = useMemo(
    () => splitCertifications(coachProfile?.certifications),
    [coachProfile?.certifications]
  );

  const isAccepting = (coachProfile?.accepting_new ?? 0) === 1;

  const getSpecialtyDisplay = (specialty: string) => {
    const specialtyMap: Record<string, string> = {
      powerlifting: 'Powerlifting',
      strength: 'Strength Training',
      hypertrophy: 'Hypertrophy',
      weightlifting: 'Olympic Weightlifting',
      general_fitness: 'General Fitness',
    };
    return specialtyMap[specialty] || specialty;
  };

  const getFormatDisplay = (format: string | null | undefined) => {
    const formatMap: Record<string, string> = {
      online: 'Online Only',
      in_person: 'In-Person Only',
      hybrid: 'Online & In-Person',
    };
    if (!format) return '—';
    return formatMap[format] || format;
  };

  const getAchievementIcon = (iconType: string) => {
    switch (iconType) {
      case 'trophy':
        return <Trophy size={16} color="#f59e0b" />;
      case 'award':
        return <Award size={16} color="#7c3aed" />;
      case 'star':
        return <Star size={16} color="#3b82f6" />;
      default:
        return <Award size={16} color="#7c3aed" />;
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#f5f5f5' }} edges={['top']}>
      <YStack f={1} backgroundColor="#f5f5f5">
        <ScrollView
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        >
          <YStack p="$4" gap="$4">
            {/* Header */}
            <XStack ai="center" jc="space-between">
              <Text fontSize="$8" fontWeight="bold" color="$gray12">
                Coach Profile
              </Text>
              <Button
                size="$3"
                chromeless
                color="$gray11"
                onPress={handleSettingsPress}
                pressStyle={{ opacity: 0.7 }}
              >
                <Settings size={24} color="#6b7280" />
              </Button>
            </XStack>

            {/* Profile Card */}
            <Card elevate size="$4" p="$5" backgroundColor="white">
              <YStack gap="$4">
                <XStack ai="center" gap="$3">
                  {/* Avatar (fallback initials) */}
                  <YStack
                    w={80}
                    h={80}
                    borderRadius="$12"
                    backgroundColor="#7c3aed"
                    ai="center"
                    jc="center"
                  >
                    <Text fontSize="$8" fontWeight="bold" color="white">
                      {initials}
                    </Text>
                  </YStack>

                  <YStack f={1} gap="$1">
                    <Text fontSize="$6" fontWeight="bold" color="$gray12">
                      {fullName}
                    </Text>
                    <Text fontSize="$3" color="$gray10">
                      {profile?.email ?? ''}
                    </Text>

                    {coachProfile?.location ? (
                      <XStack ai="center" gap="$1">
                        <MapPin size={14} color="#6b7280" />
                        <Text fontSize="$3" color="$gray10">
                          {coachProfile.location}
                        </Text>
                      </XStack>
                    ) : null}

                    {coachProfile?.gender ? (
                      <Text fontSize="$3" color="$gray10">
                        {coachProfile.gender}
                      </Text>
                    ) : null}
                  </YStack>
                </XStack>

                {/* Biography */}
                {coachProfile?.biography ? (
                  <Text fontSize="$4" color="$gray11" lineHeight="$4">
                    {coachProfile.biography}
                  </Text>
                ) : null}

                {/* Quick links */}
                {(coachProfile?.instagram_handle || coachProfile?.website) ? (
                  <XStack gap="$2" flexWrap="wrap">
                    {coachProfile.instagram_handle ? (
                      <Button
                        size="$3"
                        chromeless
                        onPress={() => openMaybeUrl(`https://instagram.com/${coachProfile.instagram_handle}`)}
                        icon={<Instagram size={18} color="#7c3aed" />}
                        pressStyle={{ opacity: 0.7 }}
                      >
                        <Text color="#7c3aed">@{coachProfile.instagram_handle}</Text>
                      </Button>
                    ) : null}

                    {coachProfile.website ? (
                      <Button
                        size="$3"
                        chromeless
                        onPress={() => openMaybeUrl(coachProfile.website!)}
                        icon={<ExternalLink size={18} color="#7c3aed" />}
                        pressStyle={{ opacity: 0.7 }}
                      >
                        <Text color="#7c3aed">Website</Text>
                      </Button>
                    ) : null}
                  </XStack>
                ) : null}

                {/* Edit Profile Button */}
                <Button
                  size="$4"
                  backgroundColor="#7c3aed"
                  color="white"
                  onPress={handleEditProfile}
                  pressStyle={{ backgroundColor: '#6d28d9' }}
                  icon={Edit}
                >
                  Edit Profile
                </Button>
              </YStack>
            </Card>

            {/* Stats (optional) */}
            {stats ? (
              <YStack gap="$3">
                <Text fontSize="$5" fontWeight="bold" color="$gray12">
                  Coaching Stats
                </Text>

                <XStack gap="$3" flexWrap="wrap">
                  <Card elevate size="$4" p="$3" backgroundColor="white" f={1} minWidth={150}>
                    <YStack gap="$2">
                      <XStack ai="center" gap="$2">
                        <Users size={20} color="#7c3aed" />
                        <Text fontSize="$3" color="$gray10">
                          Athletes
                        </Text>
                      </XStack>
                      <Text fontSize="$7" fontWeight="bold" color="$gray12">
                        {stats.totalAthletes}
                      </Text>
                      <Text fontSize="$2" color="$gray10">
                        Active
                      </Text>
                    </YStack>
                  </Card>

                  <Card elevate size="$4" p="$3" backgroundColor="white" f={1} minWidth={150}>
                    <YStack gap="$2">
                      <XStack ai="center" gap="$2">
                        <BarChart3 size={20} color="#7c3aed" />
                        <Text fontSize="$3" color="$gray10">
                          Programs
                        </Text>
                      </XStack>
                      <Text fontSize="$7" fontWeight="bold" color="$gray12">
                        {stats.totalProgramsCreated}
                      </Text>
                      <Text fontSize="$2" color="$gray10">
                        Created
                      </Text>
                    </YStack>
                  </Card>
                </XStack>

                <XStack gap="$3" flexWrap="wrap">
                  <Card elevate size="$4" p="$3" backgroundColor="white" f={1} minWidth={150}>
                    <YStack gap="$2">
                      <XStack ai="center" gap="$2">
                        <Calendar size={20} color="#7c3aed" />
                        <Text fontSize="$3" color="$gray10">
                          Retention
                        </Text>
                      </XStack>
                      <Text fontSize="$5" fontWeight="bold" color="$gray12">
                        {stats.averageAthleteRetention}
                      </Text>
                      <Text fontSize="$2" color="$gray10">
                        Average
                      </Text>
                    </YStack>
                  </Card>

                  <Card elevate size="$4" p="$3" backgroundColor="white" f={1} minWidth={150}>
                    <YStack gap="$2">
                      <XStack ai="center" gap="$2">
                        <Trophy size={20} color="#7c3aed" />
                        <Text fontSize="$3" color="$gray10">
                          Success
                        </Text>
                      </XStack>
                      <Text fontSize="$7" fontWeight="bold" color="$gray12">
                        {stats.successStories}
                      </Text>
                      <Text fontSize="$2" color="$gray10">
                        Stories
                      </Text>
                    </YStack>
                  </Card>
                </XStack>
              </YStack>
            ) : null}

            {/* Coaching Details */}
            {coachProfile ? (
              <YStack gap="$3">
                <Text fontSize="$5" fontWeight="bold" color="$gray12">
                  Coaching Details
                </Text>

                <Card elevate size="$4" p="$4" backgroundColor="white">
                  <YStack gap="$3">
                    <XStack ai="center" jc="space-between">
                      <Text fontSize="$4" color="$gray11">
                        Experience
                      </Text>
                      <Text fontSize="$4" fontWeight="500" color="$gray12">
                        {coachProfile.years_coaching ?? 0} years
                      </Text>
                    </XStack>

                    <XStack ai="center" jc="space-between">
                      <Text fontSize="$4" color="$gray11">
                        Format
                      </Text>
                      <Text fontSize="$4" fontWeight="500" color="$gray12">
                        {getFormatDisplay(coachProfile.coaching_format)}
                      </Text>
                    </XStack>

                    <XStack ai="center" jc="space-between">
                      <Text fontSize="$4" color="$gray11">
                        Monthly Rate
                      </Text>
                      <Text fontSize="$4" fontWeight="500" color="$gray12">
                        {coachProfile.monthly_rate != null ? `$${coachProfile.monthly_rate}/month` : '—'}
                      </Text>
                    </XStack>

                    <XStack ai="center" jc="space-between">
                      <Text fontSize="$4" color="$gray11">
                        Accepting Athletes
                      </Text>
                      <Text
                        fontSize="$4"
                        fontWeight="500"
                        color={isAccepting ? '#10b981' : '#ef4444'}
                      >
                        {isAccepting ? 'Yes' : 'No'}
                      </Text>
                    </XStack>

                    {athleteLevels.length > 0 ? (
                      <YStack gap="$2" pt="$2">
                        <Text fontSize="$4" color="$gray11">
                          Athlete Levels
                        </Text>
                        <XStack gap="$2" flexWrap="wrap">
                          {athleteLevels.map((lvl, idx) => (
                            <XStack
                              key={`${lvl}-${idx}`}
                              backgroundColor="#f3f4f6"
                              px="$3"
                              py="$2"
                              borderRadius="$3"
                            >
                              <Text fontSize="$3" color="$gray12" fontWeight="600">
                                {lvl}
                              </Text>
                            </XStack>
                          ))}
                        </XStack>
                      </YStack>
                    ) : null}

                    {certificationList.length > 0 ? (
                      <YStack gap="$2" pt="$2">
                        <XStack ai="center" gap="$2">
                          <BadgeCheck size={18} color="#7c3aed" />
                          <Text fontSize="$4" color="$gray11">
                            Certifications
                          </Text>
                        </XStack>
                        <YStack gap="$2">
                          {certificationList.map((c, idx) => (
                            <Text key={`${c}-${idx}`} fontSize="$3" color="$gray12">
                              • {c}
                            </Text>
                          ))}
                        </YStack>
                      </YStack>
                    ) : null}
                  </YStack>
                </Card>
              </YStack>
            ) : null}

            {/* Specialties */}
            {specialties.length > 0 ? (
              <YStack gap="$3">
                <Text fontSize="$5" fontWeight="bold" color="$gray12">
                  Specialties
                </Text>
                <Card elevate size="$4" p="$4" backgroundColor="white">
                  <XStack gap="$2" flexWrap="wrap">
                    {specialties.map((specialty, index) => (
                      <XStack
                        key={`${specialty}-${index}`}
                        backgroundColor="#faf5ff"
                        px="$3"
                        py="$2"
                        borderRadius="$3"
                      >
                        <Text fontSize="$3" color="#7c3aed" fontWeight="600">
                          {getSpecialtyDisplay(specialty)}
                        </Text>
                      </XStack>
                    ))}
                  </XStack>
                </Card>
              </YStack>
            ) : null}

            {/* Achievements */}
            {achievements.length > 0 ? (
              <YStack gap="$3">
                <XStack ai="center" jc="space-between">
                  <Text fontSize="$5" fontWeight="bold" color="$gray12">
                    Achievements
                  </Text>
                  <Button
                    size="$2"
                    chromeless
                    onPress={handleViewAchievements}
                    pressStyle={{ opacity: 0.7 }}
                  >
                    <Text fontSize="$3" color="#7c3aed">
                      View All
                    </Text>
                  </Button>
                </XStack>

                <Card elevate size="$4" p="$4" backgroundColor="white">
                  <YStack gap="$3">
                    {achievements.slice(0, 3).map((achievement, index) => (
                      <XStack
                        key={achievement.id}
                        ai="center"
                        gap="$3"
                        pb="$3"
                        borderBottomWidth={index < Math.min(achievements.length - 1, 2) ? 1 : 0}
                        borderBottomColor="$gray5"
                      >
                        <YStack
                          w={36}
                          h={36}
                          borderRadius="$10"
                          backgroundColor="#fef3c7"
                          ai="center"
                          jc="center"
                        >
                          {getAchievementIcon(achievement.icon)}
                        </YStack>

                        <YStack f={1} gap="$1">
                          <Text fontSize="$4" fontWeight="600" color="$gray12">
                            {achievement.title}
                          </Text>
                          <Text fontSize="$2" color="$gray10">
                            {achievement.description}
                          </Text>
                        </YStack>
                      </XStack>
                    ))}
                  </YStack>
                </Card>
              </YStack>
            ) : null}

            <YStack h={20} />
          </YStack>
        </ScrollView>
      </YStack>
    </SafeAreaView>
  );
}
