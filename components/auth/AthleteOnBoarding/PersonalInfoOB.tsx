import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import CountryPicker, {
    Country,
    CountryCode,
} from 'react-native-country-picker-modal';

import { Calendar } from "lucide-react-native";
import { useState } from "react";
import { Keyboard, Platform } from "react-native";
import { Button, Input, Text, XStack, YStack } from "tamagui";

type Gender = "Male" | "Female" | "Other" | "";
type WeightUnit = "kg" | "lbs";
type HeightUnit = "in" | "cm";

type PersonalInfoProps = {
    gender: Gender;
    height: string;
    weight: string;
    DoB: Date | null;
    country: string;
    weightUnit: WeightUnit;
    heightUnit: HeightUnit;
    setGender: (v: Gender) => void;
    setHeight: (n: string) => void;
    setWeight: (n: string) => void;
    setDoB: (v: Date) => void;
    setCountry: (v: string) => void;
    setWeightUnit: (v: WeightUnit) => void;
    setHeightUnit: (v: HeightUnit) => void;
}

export default function PersonalInfoOB(
    {
        gender,
        height,
        weight,
        DoB,
        country,
        weightUnit,
        heightUnit,
        setWeightUnit,
        setHeightUnit,
        setGender,
        setHeight,
        setWeight,
        setDoB,
        setCountry
    }: PersonalInfoProps
) {
    const [countryCode, setCountryCode] = useState<CountryCode>(
        (country as CountryCode) || 'CA' // default — you can change this
    );

    const handleSelectCountry = (selected: Country) => {
        setCountryCode(selected.cca2);  // for the picker
        setCountry(selected.cca2);      // store ISO code like "CA" / "US"
        // or: setCountry(selected.name); if you prefer the full name
    };

    const [showPicker, setShowPicker] = useState(false);

    const handleDateChange = (event: DateTimePickerEvent, selectedDate?: Date) => {
        if (Platform.OS === 'android') {
            setShowPicker(false);
        }
        if (event.type === 'set' && selectedDate) {
            setDoB(selectedDate);
        }
    };

    const formatDate = (date: Date | null) => {
        if (!date) return '';
        return date.toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
        });
    };

    return (
        <YStack gap="$4" onPress={() => {
            setShowPicker(false)
            Keyboard.dismiss()
        }}>
            <YStack ai="center" gap="$2" mb="$2">
                <Text fontSize="$8" fontWeight="bold" color="#7c3aed">
                    Let's Get Started
                </Text>
                <Text fontSize="$3" color="$gray10" textAlign="center">
                    Tell us a bit about yourself
                </Text>
            </YStack>

            <YStack gap="$2">
                <Text color="$gray11" fontSize="$3">
                    Date of Birth
                </Text>

                <Button
                    size="$4"
                    backgroundColor="white"                        // cleaner on white card
                    borderColor="#e9d5ff"
                    borderWidth={1}
                    borderRadius="$4"
                    justifyContent="flex-start"
                    pressStyle={{
                        borderColor: '#7c3aed',
                        backgroundColor: 'white',
                        opacity: 0.95,
                    }}
                    // toggle instead of only open
                    onPress={() => setShowPicker((prev) => !prev)}
                >
                    <XStack flex={1} alignItems="center" justifyContent="space-between">
                        <Text fontSize="$3" color={DoB ? '$color' : '$gray9'}>
                            {DoB ? formatDate(DoB) : 'Select date'}
                        </Text>
                        <Calendar
                            size={18}
                            // subtle icon color that works on white bg
                            color={DoB ? '#7c3aed' : '#9ca3af'}
                        />
                    </XStack>
                </Button>

                {showPicker && (
                    <DateTimePicker
                        value={DoB || new Date(2000, 0, 1)}
                        mode="date"
                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                        onChange={handleDateChange}
                        textColor='black'
                        maximumDate={new Date()}
                        minimumDate={new Date(1900, 0, 1)}
                        // center it under the "input"
                        style={{ alignSelf: 'center', marginTop: 8 }}
                    />
                )}
            </YStack>


            <YStack gap="$2">
                <Text color="$gray11" fontSize="$3">
                    Gender
                </Text>
                <XStack gap="$3">
                    <Button
                        f={1}
                        size="$4"
                        backgroundColor={gender === 'Male' ? '#7c3aed' : 'white'}
                        color={gender === 'Male' ? 'white' : '$gray11'}
                        borderColor="#e9d5ff"
                        borderWidth={1}
                        onPress={() => setGender('Male')}
                        pressStyle={{ opacity: 0.8 }}
                    >
                        Male
                    </Button>
                    <Button
                        f={1}
                        size="$4"
                        backgroundColor={gender === 'Female' ? '#7c3aed' : 'white'}
                        color={gender === 'Female' ? 'white' : '$gray11'}
                        borderColor="#e9d5ff"
                        borderWidth={1}
                        onPress={() => setGender('Female')}
                        pressStyle={{ opacity: 0.8 }}
                    >
                        Female
                    </Button>
                    <Button
                        f={1}
                        size="$4"
                        backgroundColor={gender === 'Other' ? '#7c3aed' : 'white'}
                        color={gender === 'Other' ? 'white' : '$gray11'}
                        borderColor="#e9d5ff"
                        borderWidth={1}
                        onPress={() => setGender('Other')}
                        pressStyle={{ opacity: 0.8 }}
                    >
                        Other
                    </Button>
                </XStack>
            </YStack>
            <YStack gap="$2">
                <Text color="$gray11" fontSize="$3">
                    Current Weight
                </Text>
                <XStack gap="$3">
                    <Input
                        f={1}
                        size="$4"
                        placeholder="185"
                        value={weight?.toString()}
                        onChangeText={setWeight}
                        keyboardType="decimal-pad"
                        borderColor="#e9d5ff"
                        focusStyle={{ borderColor: '#7c3aed' }}
                    />
                    <XStack gap="$2">
                        <Button
                            size="$4"
                            backgroundColor={weightUnit === 'lbs' ? '#7c3aed' : 'white'}
                            color={weightUnit === 'lbs' ? 'white' : '$gray11'}
                            borderColor="#e9d5ff"
                            borderWidth={1}
                            onPress={() => setWeightUnit('lbs')}
                            pressStyle={{ opacity: 0.8 }}
                        >
                            lbs
                        </Button>
                        <Button
                            size="$4"
                            backgroundColor={weightUnit === 'kg' ? '#7c3aed' : 'white'}
                            color={weightUnit === 'kg' ? 'white' : '$gray11'}
                            borderColor="#e9d5ff"
                            borderWidth={1}
                            onPress={() => setWeightUnit('kg')}
                            pressStyle={{ opacity: 0.8 }}
                        >
                            kg
                        </Button>
                    </XStack>
                </XStack>
            </YStack>
            <YStack gap="$2">
                <Text color="$gray11" fontSize="$3">
                    Height
                </Text>
                <XStack gap="$3">
                    <Input
                        f={1}
                        size="$4"
                        placeholder={heightUnit === 'in' ? '70' : '178'}
                        value={height}
                        onChangeText={setHeight}
                        keyboardType="decimal-pad"
                        borderColor="#e9d5ff"
                        focusStyle={{ borderColor: '#7c3aed' }}
                    />
                    <XStack gap="$2">
                        <Button
                            size="$4"
                            backgroundColor={heightUnit === 'in' ? '#7c3aed' : 'white'}
                            color={heightUnit === 'in' ? 'white' : '$gray11'}
                            borderColor="#e9d5ff"
                            borderWidth={1}
                            onPress={() => setHeightUnit('in')}
                            pressStyle={{ opacity: 0.8 }}
                        >
                            in
                        </Button>
                        <Button
                            size="$4"
                            backgroundColor={heightUnit === 'cm' ? '#7c3aed' : 'white'}
                            color={heightUnit === 'cm' ? 'white' : '$gray11'}
                            borderColor="#e9d5ff"
                            borderWidth={1}
                            onPress={() => setHeightUnit('cm')}
                            pressStyle={{ opacity: 0.8 }}
                        >
                            cm
                        </Button>
                    </XStack>
                </XStack>
            </YStack>
            <YStack gap="$2">
                <Text color="$gray11" fontSize="$3">
                    Country
                </Text>

                <CountryPicker
                    countryCode={countryCode}
                    withFlag
                    withFilter
                    withEmoji
                    withCountryNameButton
                    withCallingCodeButton={false}
                    onSelect={handleSelectCountry}
                    // make the trigger look like your other inputs
                    containerButtonStyle={{
                        borderWidth: 1,
                        borderColor: '#e9d5ff',
                        borderRadius: 12,
                        paddingHorizontal: 12,
                        paddingVertical: 8,
                        backgroundColor: '#f5f5f5',
                        alignSelf: 'stretch',
                    }}
                    preferredCountries={['CA', 'US', 'GB']} // optional, just for convenience
                />
            </YStack>
        </YStack>

    );
}