import React, { useState } from 'react';
import {
    Alert,
    ActivityIndicator,
    Image,
    Linking,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { router } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import {
    CameraPlus,
    CarProfile,
    CheckCircle,
    ClockCounterClockwise,
    Eye,
    Heart,
    Plus,
} from 'phosphor-react-native';
import { supabase } from '../../src/lib/supabase';
import { useAuth } from '../../src/contexts/AuthContext';
import {
    CAR_MAKES,
    DAMAGE_TYPES,
    REPAIR_COMPLEXITIES,
    SA_PROVINCES,
    Listing,
} from '../../src/types';
import { borderRadius, colors, fontSize, shadows, spacing, typography } from '../../src/theme';
import Button from '../../src/components/Button';
import Input from '../../src/components/Input';

const STEPS = ['Photos', 'Vehicle', 'Damage', 'Pricing', 'Review'];

type SelectedPhoto = ImagePicker.ImagePickerAsset;

function formatPriceInput(value: string) {
    const digits = value.replace(/\D/g, '');
    if (!digits) return '';
    return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

function parsePriceInput(value: string) {
    const digits = value.replace(/\D/g, '');
    return digits ? parseInt(digits, 10) : 0;
}

function formatDisplayPrice(value: string) {
    const parsed = parsePriceInput(value);
    if (!parsed) return 'R 0';
    return `R ${parsed.toLocaleString('en-ZA')}`;
}

function formatModelName(value: string) {
    return value
        .trim()
        .replace(/\s+/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
        .join(' ');
}

function formatPublishedListingName(make: string, model: string, year: string) {
    return [make, formatModelName(model), year].filter(Boolean).join(' ');
}

function formatPrice(price: number) {
    return `R ${price.toLocaleString('en-ZA')}`;
}

function getDaysListed(createdAt: string) {
    const created = new Date(createdAt);
    const today = new Date();
    const diffMs = today.getTime() - created.getTime();
    const days = Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
    return days;
}

function base64ToArrayBuffer(base64: string) {
    const binaryString = globalThis.atob(base64);
    const bytes = Uint8Array.from(binaryString, (char) => char.charCodeAt(0));
    return bytes.buffer;
}

function getPhotoExtension(photo: SelectedPhoto) {
    const fileName = photo.fileName || '';
    const fileNameMatch = fileName.match(/\.([a-zA-Z0-9]+)$/);
    if (fileNameMatch?.[1]) return fileNameMatch[1].toLowerCase();

    const uriMatch = photo.uri.match(/\.([a-zA-Z0-9]+)(?:\?|$)/);
    if (uriMatch?.[1]) return uriMatch[1].toLowerCase();

    if (photo.mimeType === 'image/png') return 'png';
    if (photo.mimeType === 'image/heic' || photo.mimeType === 'image/heif') return 'heic';
    if (photo.mimeType === 'image/webp') return 'webp';
    return 'jpg';
}

function getPhotoMimeType(photo: SelectedPhoto, extension: string) {
    if (photo.mimeType) return photo.mimeType;
    if (extension === 'png') return 'image/png';
    if (extension === 'webp') return 'image/webp';
    if (extension === 'heic') return 'image/heic';
    return 'image/jpeg';
}

export default function SellScreen() {
    const { user, profile, refreshProfile } = useAuth();
    const [step, setStep] = useState(0);
    const [loading, setLoading] = useState(false);

    const [photos, setPhotos] = useState<SelectedPhoto[]>([]);
    const [make, setMake] = useState('');
    const [model, setModel] = useState('');
    const [year, setYear] = useState('');
    const [mileage, setMileage] = useState('');
    const [transmission, setTransmission] = useState('manual');
    const [fuelType, setFuelType] = useState('petrol');
    const [driveType, setDriveType] = useState('fwd');
    const [vin, setVin] = useState('');
    const [serviceHistory, setServiceHistory] = useState('unknown');

    const [damageType, setDamageType] = useState('');
    const [repairComplexity, setRepairComplexity] = useState('');
    const [damageDescription, setDamageDescription] = useState('');
    const [auctionOrigin, setAuctionOrigin] = useState(false);
    const [auctionHouse, setAuctionHouse] = useState('');

    const [price, setPrice] = useState('');
    const [negotiable, setNegotiable] = useState(false);
    const [province, setProvince] = useState('');
    const [city, setCity] = useState('');
    const [contactPreference, setContactPreference] = useState('both');
    const [whatsappNumber, setWhatsappNumber] = useState('');

    const [showMakePicker, setShowMakePicker] = useState(false);
    const [showProvincePicker, setShowProvincePicker] = useState(false);
    const [publishedListingId, setPublishedListingId] = useState<string | null>(null);
    const [publishedListingTitle, setPublishedListingTitle] = useState('');
    const [userListings, setUserListings] = useState<Listing[]>([]);
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [showCreationFlow, setShowCreationFlow] = useState(false);

    React.useEffect(() => {
        if (profile?.whatsapp_number) {
            setWhatsappNumber(profile.whatsapp_number);
        } else if (profile?.phone) {
            setWhatsappNumber(profile.phone);
        }
    }, [profile]);

    useFocusEffect(
        React.useCallback(() => {
            return () => {
                if (!publishedListingId) return;

                setPublishedListingId(null);
                setPublishedListingTitle('');
                setShowCreationFlow(false);
            };
        }, [publishedListingId])
    );

    React.useEffect(() => {
        if (!user) {
            setUserListings([]);
            setDashboardLoading(false);
            return;
        }

        let isMounted = true;

        async function fetchUserListings() {
            setDashboardLoading(true);

            const { data } = await supabase
                .from('listings')
                .select('*, photos:listing_photos(url, position)')
                .eq('user_id', user.id)
                .order('created_at', { ascending: false });

            if (!isMounted) return;

            const mapped =
                data?.map((item: any) => ({
                    ...item,
                    photos: item.photos?.sort((a: any, b: any) => a.position - b.position),
                })) || [];

            setUserListings(mapped as Listing[]);
            setDashboardLoading(false);
        }

        fetchUserListings();

        return () => {
            isMounted = false;
        };
    }, [publishedListingId, user]);

    if (!user) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.authPrompt}>
                    <CarProfile size={64} color={colors.primary} weight="duotone" />
                    <Text style={styles.authTitle}>List your car on Wreckd</Text>
                    <Text style={styles.authSubtitle}>
                        Create an account to start selling damaged and project cars to SA&apos;s
                        biggest salvage community.
                    </Text>
                    <Button
                        title="Sign Up to List"
                        onPress={() => router.push('/(auth)/signup')}
                        size="lg"
                        fullWidth
                    />
                    <Button
                        title="Log In"
                        onPress={() => router.push('/(auth)/login')}
                        variant="outline"
                        size="lg"
                        fullWidth
                    />
                </View>
            </SafeAreaView>
        );
    }

    const pickPhotos = async () => {
        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsMultipleSelection: true,
            quality: 0.7,
            selectionLimit: 15 - photos.length,
        });

        if (!result.canceled) {
            const newPhotos = result.assets;
            setPhotos([...photos, ...newPhotos].slice(0, 15));
        }
    };

    const removePhoto = (index: number) => {
        setPhotos(photos.filter((_, currentIndex) => currentIndex !== index));
    };

    const uploadPhotos = async (listingId: string) => {
        const urls: string[] = [];

        for (let i = 0; i < photos.length; i += 1) {
            const photo = photos[i];
            const ext = getPhotoExtension(photo);
            const contentType = getPhotoMimeType(photo, ext);
            const path = `${user.id}/${listingId}/${i}.${ext}`;
            const base64 = await FileSystem.readAsStringAsync(photo.uri, {
                encoding: FileSystem.EncodingType.Base64,
            });
            const fileData = base64ToArrayBuffer(base64);

            const { error } = await supabase.storage
                .from('listing-photos')
                .upload(path, fileData, { contentType });

            if (error) {
                throw error;
            }

            const { data } = supabase.storage.from('listing-photos').getPublicUrl(path);
            urls.push(data.publicUrl);
        }

        return urls;
    };

    const refreshUserListings = async () => {
        if (!user) return;

        const { data } = await supabase
            .from('listings')
            .select('*, photos:listing_photos(url, position)')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        const mapped =
            data?.map((item: any) => ({
                ...item,
                photos: item.photos?.sort((a: any, b: any) => a.position - b.position),
            })) || [];

        setUserListings(mapped as Listing[]);
    };

    const handleListingAction = async (listingId: string, action: 'sold' | 'delete') => {
        if (action === 'sold') {
            await supabase.from('listings').update({ status: 'sold' }).eq('id', listingId);
        } else {
            await supabase.from('listings').delete().eq('id', listingId);
        }

        await refreshUserListings();
    };

    const handlePublish = async () => {
        setLoading(true);

        try {
            const normalizedModel = formatModelName(model);
            const expiresAt = new Date();
            expiresAt.setDate(expiresAt.getDate() + 30);

            const { data: listing, error } = await supabase
                .from('listings')
                .insert({
                    user_id: user.id,
                    make,
                    model: normalizedModel,
                    year: parseInt(year, 10),
                    mileage: mileage ? parseInt(mileage, 10) : null,
                    transmission,
                    fuel_type: fuelType,
                    drive_type: driveType,
                    vin: vin || null,
                    service_history: serviceHistory,
                    damage_type: damageType,
                    repair_complexity: repairComplexity,
                    damage_description: damageDescription,
                    auction_origin: auctionOrigin,
                    auction_house: auctionOrigin ? auctionHouse : null,
                    price: parsePriceInput(price),
                    negotiable,
                    province,
                    city,
                    contact_preference: contactPreference,
                    status: 'active',
                    expires_at: expiresAt.toISOString(),
                })
                .select()
                .single();

            if (error) throw error;

            if (listing && photos.length > 0) {
                const urls = await uploadPhotos(listing.id);
                const photoInserts = urls.map((url, index) => ({
                    listing_id: listing.id,
                    url,
                    position: index,
                }));

                await supabase.from('listing_photos').insert(photoInserts);
            }

            if (
                (contactPreference === 'whatsapp' || contactPreference === 'both') &&
                whatsappNumber.trim()
            ) {
                await supabase
                    .from('profiles')
                    .update({ whatsapp_number: whatsappNumber.trim() })
                    .eq('id', user.id);
                refreshProfile();
            }

            setPublishedListingId(listing.id);
            setPublishedListingTitle(formatPublishedListingName(make, normalizedModel, year));
        } catch (err: any) {
            Alert.alert('Error', err.message || 'Failed to publish listing');
        }

        setLoading(false);
    };

    const canProceed = () => {
        switch (step) {
            case 0:
                return photos.length >= 3;
            case 1:
                return make && model && year && transmission && fuelType && driveType;
            case 2:
                return damageType && repairComplexity && damageDescription.length >= 50;
            case 3:
                if (!price || !province || !city) return false;
                if (
                    (contactPreference === 'whatsapp' || contactPreference === 'both') &&
                    !whatsappNumber.trim()
                ) {
                    return false;
                }
                return true;
            default:
                return true;
        }
    };

    const OptionButton = ({
        label,
        selected,
        onPress,
    }: {
        label: string;
        selected: boolean;
        onPress: () => void;
    }) => (
        <TouchableOpacity
            style={[styles.optionButton, selected && styles.optionButtonActive]}
            onPress={onPress}
        >
            <Text style={[styles.optionText, selected && styles.optionTextActive]}>{label}</Text>
        </TouchableOpacity>
    );

    const showDashboard = userListings.length > 0 && !showCreationFlow && !publishedListingId;

    if (dashboardLoading && !showCreationFlow && !publishedListingId) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.dashboardLoading}>
                    <ActivityIndicator size="large" color={colors.primary} />
                </View>
            </SafeAreaView>
        );
    }

    if (showDashboard) {
        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.dashboardHeader}>
                    <Text style={styles.dashboardTitle}>My Listings</Text>
                    <TouchableOpacity
                        style={styles.newListingButton}
                        onPress={() => {
                            setStep(0);
                            setShowCreationFlow(true);
                        }}
                    >
                        <Plus size={16} color={colors.textInverse} weight="bold" />
                        <Text style={styles.newListingButtonText}>New Listing</Text>
                    </TouchableOpacity>
                </View>

                <ScrollView
                    style={styles.dashboardScroll}
                    contentContainerStyle={styles.dashboardContent}
                    showsVerticalScrollIndicator={false}
                >
                    {userListings.map((item) => {
                        const photo = item.photos?.[0]?.url;
                        const daysListed = getDaysListed(item.created_at);
                        const badgeStyle =
                            item.status === 'active'
                                ? styles.statusBadgeActive
                                : item.status === 'sold'
                                  ? styles.statusBadgeSold
                                  : styles.statusBadgeExpired;
                        const badgeTextStyle =
                            item.status === 'active'
                                ? styles.statusBadgeTextActive
                                : item.status === 'sold'
                                  ? styles.statusBadgeTextSold
                                  : styles.statusBadgeTextExpired;

                        return (
                            <TouchableOpacity
                                key={item.id}
                                style={styles.dashboardCard}
                                activeOpacity={0.92}
                                onPress={() => router.push(`/profile/listing-management/${item.id}`)}
                            >
                                <View style={styles.dashboardCardTop}>
                                    <View style={styles.dashboardCardMain}>
                                        {photo ? (
                                            <Image
                                                source={{ uri: photo }}
                                                style={styles.dashboardThumb}
                                                resizeMode="cover"
                                            />
                                        ) : (
                                            <View
                                                style={[
                                                    styles.dashboardThumb,
                                                    styles.dashboardThumbPlaceholder,
                                                ]}
                                            >
                                                <CarProfile
                                                    size={24}
                                                    color={colors.textTertiary}
                                                    weight="duotone"
                                                />
                                            </View>
                                        )}

                                        <View style={styles.dashboardCardCopy}>
                                            <Text style={styles.dashboardCardTitle} numberOfLines={1}>
                                                {item.make} {item.model} {item.year}
                                            </Text>
                                            <Text style={styles.dashboardCardPrice}>
                                                {formatPrice(item.price)}
                                            </Text>
                                            <View style={styles.dashboardStatsRow}>
                                                <View style={styles.dashboardStatInline}>
                                                    <Eye
                                                        size={12}
                                                        color={colors.textTertiary}
                                                        weight="regular"
                                                    />
                                                    <Text style={styles.dashboardStatText}>
                                                        {item.views_count} views
                                                    </Text>
                                                </View>
                                                <View style={styles.dashboardStatInline}>
                                                    <Heart
                                                        size={12}
                                                        color={colors.textTertiary}
                                                        weight="regular"
                                                    />
                                                    <Text style={styles.dashboardStatText}>
                                                        {item.saves_count} saves
                                                    </Text>
                                                </View>
                                                <View style={styles.dashboardStatInline}>
                                                    <ClockCounterClockwise
                                                        size={12}
                                                        color={colors.textTertiary}
                                                        weight="regular"
                                                    />
                                                    <Text style={styles.dashboardStatText}>
                                                        {daysListed} day{daysListed === 1 ? '' : 's'} listed
                                                    </Text>
                                                </View>
                                            </View>
                                        </View>
                                    </View>

                                    <View style={[styles.statusBadge, badgeStyle]}>
                                        <Text style={[styles.statusBadgeText, badgeTextStyle]}>
                                            {item.status.charAt(0).toUpperCase() + item.status.slice(1)}
                                        </Text>
                                    </View>
                                </View>

                                <View style={styles.dashboardActions}>
                                    <TouchableOpacity
                                        onPress={() => router.push(`/profile/listing-management/${item.id}`)}
                                    >
                                        <Text style={styles.dashboardActionText}>Edit</Text>
                                    </TouchableOpacity>
                                    <Text style={styles.dashboardActionDot}>·</Text>
                                    <TouchableOpacity
                                        onPress={() => {
                                            if (item.status === 'sold') return;
                                            handleListingAction(item.id, 'sold');
                                        }}
                                    >
                                        <Text
                                            style={[
                                                styles.dashboardActionText,
                                                item.status === 'sold' && styles.dashboardActionDisabled,
                                            ]}
                                        >
                                            Mark as Sold
                                        </Text>
                                    </TouchableOpacity>
                                    <Text style={styles.dashboardActionDot}>·</Text>
                                    <TouchableOpacity
                                        onPress={() =>
                                            Alert.alert(
                                                'Delete listing',
                                                'Are you sure you want to delete this listing?',
                                                [
                                                    { text: 'Cancel', style: 'cancel' },
                                                    {
                                                        text: 'Delete',
                                                        style: 'destructive',
                                                        onPress: () => handleListingAction(item.id, 'delete'),
                                                    },
                                                ]
                                            )
                                        }
                                    >
                                        <Text style={styles.dashboardActionText}>Delete</Text>
                                    </TouchableOpacity>
                                </View>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            </SafeAreaView>
        );
    }

    if (publishedListingId) {
        const listingShareUrl = `https://wreckd.co.za/listing/${publishedListingId}`;
        const whatsappMessage = `Check out my ${publishedListingTitle} listed on Wreckd - ${listingShareUrl}`;

        return (
            <SafeAreaView style={styles.container}>
                <View style={styles.successScreen}>
                    <View style={styles.successIconWrap}>
                        <CheckCircle size={74} color={colors.primary} weight="fill" />
                    </View>
                    <Text style={styles.successTitle}>Your listing is live</Text>
                    <Text style={styles.successSubtitle}>
                        {publishedListingTitle} is now visible to Wreckd members across South Africa
                    </Text>
                    <Button
                        title="View My Listing"
                        onPress={() => router.push(`/profile/listing-management/${publishedListingId}`)}
                        size="lg"
                        fullWidth
                    />
                    <Button
                        title="Share on WhatsApp"
                        onPress={() =>
                            Linking.openURL(`https://wa.me/?text=${encodeURIComponent(whatsappMessage)}`)
                        }
                        variant="outline"
                        size="lg"
                        fullWidth
                    />
                    <Text style={styles.successHelper}>
                        Manage, edit, or mark as sold anytime under My Listings in your Profile
                    </Text>
                </View>
            </SafeAreaView>
        );
    }

    return (
        <SafeAreaView style={styles.container}>
            <View style={styles.stepBar}>
                <Text style={styles.stepTitle}>List Your Car</Text>
                <View style={styles.stepIndicator}>
                    {STEPS.map((stepName, index) => (
                        <View key={stepName} style={styles.stepItem}>
                            <View
                                style={[
                                    styles.stepDot,
                                    index <= step && styles.stepDotActive,
                                    index < step && styles.stepDotComplete,
                                ]}
                            >
                                <Text
                                    style={[
                                        styles.stepDotText,
                                        index <= step && styles.stepDotTextActive,
                                    ]}
                                >
                                    {index < step ? '✓' : index + 1}
                                </Text>
                            </View>
                            <Text
                                style={[
                                    styles.stepLabel,
                                    index <= step && styles.stepLabelActive,
                                ]}
                            >
                                {stepName}
                            </Text>
                        </View>
                    ))}
                </View>
            </View>

            <ScrollView
                style={styles.content}
                contentContainerStyle={styles.contentInner}
                keyboardShouldPersistTaps="handled"
                nestedScrollEnabled
            >
                {step === 0 ? (
                    <View>
                        <Text style={styles.sectionTitle}>Upload Photos</Text>
                        <Text style={styles.sectionSubtitle}>
                            Minimum 3 photos required. Include front, rear, sides, damage area,
                            interior, and engine bay.
                        </Text>

                        <TouchableOpacity style={styles.addPhotoButton} onPress={pickPhotos}>
                            <CameraPlus size={22} color={colors.textSecondary} weight="regular" />
                            <Text style={styles.addPhotoText}>Add Photos ({photos.length}/15)</Text>
                        </TouchableOpacity>

                        <View style={styles.photoGrid}>
                            {photos.map((uri, index) => (
                                <View key={`${uri.uri}-${index}`} style={styles.photoThumb}>
                                    <Image source={{ uri: uri.uri }} style={styles.photoThumbImage} />
                                    <TouchableOpacity
                                        style={styles.removePhotoButton}
                                        onPress={() => removePhoto(index)}
                                    >
                                        <Text style={styles.removePhotoText}>�</Text>
                                    </TouchableOpacity>
                                    {index === 0 ? (
                                        <View style={styles.coverBadge}>
                                            <Text style={styles.coverBadgeText}>Cover</Text>
                                        </View>
                                    ) : null}
                                </View>
                            ))}
                        </View>
                    </View>
                ) : null}

                {step === 1 ? (
                    <View>
                        <Text style={styles.sectionTitle}>Vehicle Details</Text>

                        <Text style={styles.fieldLabel}>MAKE *</Text>
                        <TouchableOpacity
                            style={styles.pickerButton}
                            onPress={() => setShowMakePicker((current) => !current)}
                        >
                            <Text style={[styles.pickerText, !make && styles.pickerPlaceholder]}>
                                {make || 'Select make'}
                            </Text>
                        </TouchableOpacity>

                        {showMakePicker ? (
                            <ScrollView
                                style={styles.pickerList}
                                nestedScrollEnabled
                                keyboardShouldPersistTaps="handled"
                            >
                                {CAR_MAKES.map((item) => (
                                    <TouchableOpacity
                                        key={item}
                                        style={[
                                            styles.pickerItem,
                                            make === item && styles.pickerItemActive,
                                        ]}
                                        onPress={() => {
                                            setMake(item);
                                            setShowMakePicker(false);
                                        }}
                                    >
                                        <Text
                                            style={[
                                                styles.pickerItemText,
                                                make === item && styles.pickerItemTextActive,
                                            ]}
                                        >
                                            {item}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        ) : null}

                        <Input
                            label="Model *"
                            value={model}
                            onChangeText={setModel}
                            placeholder="e.g. Polo Vivo"
                            autoCapitalize="words"
                        />
                        <Input
                            label="Year *"
                            value={year}
                            onChangeText={setYear}
                            placeholder="e.g. 2016"
                            keyboardType="number-pad"
                            maxLength={4}
                        />
                        <Input
                            label="Mileage"
                            value={mileage}
                            onChangeText={setMileage}
                            placeholder="e.g. 132000"
                            keyboardType="number-pad"
                        />

                        <Text style={styles.fieldLabel}>TRANSMISSION *</Text>
                        <View style={styles.optionRow}>
                            <OptionButton
                                label="Manual"
                                selected={transmission === 'manual'}
                                onPress={() => setTransmission('manual')}
                            />
                            <OptionButton
                                label="Automatic"
                                selected={transmission === 'automatic'}
                                onPress={() => setTransmission('automatic')}
                            />
                        </View>

                        <Text style={styles.fieldLabel}>FUEL TYPE *</Text>
                        <View style={styles.optionGrid}>
                            {['petrol', 'diesel', 'hybrid', 'electric'].map((item) => (
                                <OptionButton
                                    key={item}
                                    label={item.charAt(0).toUpperCase() + item.slice(1)}
                                    selected={fuelType === item}
                                    onPress={() => setFuelType(item)}
                                />
                            ))}
                        </View>

                        <Text style={styles.fieldLabel}>DRIVE TYPE *</Text>
                        <View style={styles.optionGrid}>
                            {[
                                { label: 'FWD', value: 'fwd' },
                                { label: 'RWD', value: 'rwd' },
                                { label: 'AWD', value: 'awd' },
                                { label: '4WD', value: '4wd' },
                            ].map((item) => (
                                <OptionButton
                                    key={item.value}
                                    label={item.label}
                                    selected={driveType === item.value}
                                    onPress={() => setDriveType(item.value)}
                                />
                            ))}
                        </View>

                        <Input
                            label="VIN"
                            value={vin}
                            onChangeText={setVin}
                            placeholder="Optional"
                            autoCapitalize="characters"
                        />

                        <Text style={styles.fieldLabel}>SERVICE HISTORY</Text>
                        <View style={styles.optionGrid}>
                            {[
                                { label: 'Yes', value: 'yes' },
                                { label: 'No', value: 'no' },
                                { label: 'Unknown', value: 'unknown' },
                            ].map((item) => (
                                <OptionButton
                                    key={item.value}
                                    label={item.label}
                                    selected={serviceHistory === item.value}
                                    onPress={() => setServiceHistory(item.value)}
                                />
                            ))}
                        </View>
                    </View>
                ) : null}

                {step === 2 ? (
                    <View>
                        <Text style={styles.sectionTitle}>Damage Details</Text>
                        <Text style={styles.sectionSubtitle}>
                            Help buyers understand the condition as clearly as possible.
                        </Text>

                        <Text style={styles.fieldLabel}>DAMAGE TYPE *</Text>
                        <View style={styles.optionGrid}>
                            {DAMAGE_TYPES.map((item) => (
                                <OptionButton
                                    key={item.value}
                                    label={item.label}
                                    selected={damageType === item.value}
                                    onPress={() => setDamageType(item.value)}
                                />
                            ))}
                        </View>

                        <Text style={styles.fieldLabel}>REPAIR COMPLEXITY *</Text>
                        <View style={styles.optionGrid}>
                            {REPAIR_COMPLEXITIES.map((item) => (
                                <OptionButton
                                    key={item.value}
                                    label={item.label}
                                    selected={repairComplexity === item.value}
                                    onPress={() => setRepairComplexity(item.value)}
                                />
                            ))}
                        </View>

                        <Text style={styles.fieldLabel}>DESCRIPTION *</Text>
                        <TextInput
                            value={damageDescription}
                            onChangeText={setDamageDescription}
                            placeholder="Describe the damage, missing parts, what still works, and anything buyers should know."
                            placeholderTextColor={colors.textTertiary}
                            multiline
                            style={styles.textArea}
                        />
                        <Text style={styles.charCount}>{damageDescription.length}/50 minimum</Text>

                        <View style={styles.toggleRow}>
                            <View style={styles.toggleInfo}>
                                <Text style={styles.toggleLabel}>Auction origin</Text>
                                <Text style={styles.fieldHint}>
                                    Toggle this on if the vehicle originally came from an auction.
                                </Text>
                            </View>
                            <Switch value={auctionOrigin} onValueChange={setAuctionOrigin} />
                        </View>

                        {auctionOrigin ? (
                            <Input
                                label="Auction house"
                                value={auctionHouse}
                                onChangeText={setAuctionHouse}
                                placeholder="e.g. Auction Nation"
                            />
                        ) : null}
                    </View>
                ) : null}

                {step === 3 ? (
                    <View>
                        <Text style={styles.sectionTitle}>Pricing & Contact</Text>
                        <Text style={styles.sectionSubtitle}>
                            Set your price and choose how buyers can reach you.
                        </Text>

                        <Input
                            label="Price *"
                            value={price}
                            onChangeText={(value) => setPrice(formatPriceInput(value))}
                            placeholder="R 0"
                            keyboardType="number-pad"
                        />

                        <View style={styles.toggleRow}>
                            <View style={styles.toggleInfo}>
                                <Text style={styles.toggleLabel}>Negotiable</Text>
                                <Text style={styles.fieldHint}>
                                    Let buyers know you are open to offers.
                                </Text>
                            </View>
                            <Switch value={negotiable} onValueChange={setNegotiable} />
                        </View>

                        <Text style={styles.fieldLabel}>PROVINCE *</Text>
                        <TouchableOpacity
                            style={styles.pickerButton}
                            onPress={() => setShowProvincePicker((current) => !current)}
                        >
                            <Text
                                style={[
                                    styles.pickerText,
                                    !province && styles.pickerPlaceholder,
                                ]}
                            >
                                {province || 'Select province'}
                            </Text>
                        </TouchableOpacity>

                        {showProvincePicker ? (
                            <ScrollView
                                style={styles.pickerList}
                                nestedScrollEnabled
                                keyboardShouldPersistTaps="handled"
                            >
                                {SA_PROVINCES.map((item) => (
                                    <TouchableOpacity
                                        key={item}
                                        style={[
                                            styles.pickerItem,
                                            province === item && styles.pickerItemActive,
                                        ]}
                                        onPress={() => {
                                            setProvince(item);
                                            setShowProvincePicker(false);
                                        }}
                                    >
                                        <Text
                                            style={[
                                                styles.pickerItemText,
                                                province === item && styles.pickerItemTextActive,
                                            ]}
                                        >
                                            {item}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        ) : null}

                        <Input
                            label="City *"
                            value={city}
                            onChangeText={setCity}
                            placeholder="e.g. Johannesburg"
                            autoCapitalize="words"
                        />

                        <Text style={styles.fieldLabel}>CONTACT PREFERENCE *</Text>
                        <View style={styles.optionGrid}>
                            {[
                                { label: 'WhatsApp', value: 'whatsapp' },
                                { label: 'Messages', value: 'messages' },
                                { label: 'Both', value: 'both' },
                            ].map((item) => (
                                <OptionButton
                                    key={item.value}
                                    label={item.label}
                                    selected={contactPreference === item.value}
                                    onPress={() => setContactPreference(item.value)}
                                />
                            ))}
                        </View>

                        {contactPreference === 'whatsapp' || contactPreference === 'both' ? (
                            <Input
                                label="WhatsApp number *"
                                value={whatsappNumber}
                                onChangeText={setWhatsappNumber}
                                placeholder="e.g. 0821234567"
                                keyboardType="phone-pad"
                            />
                        ) : null}
                    </View>
                ) : null}

                {step === 4 ? (
                    <View>
                        <Text style={styles.sectionTitle}>Review Your Listing</Text>

                        <View style={styles.reviewHeader}>
                            {photos.length > 0 ? (
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerStyle={styles.reviewPhotosRow}
                                >
                                    {photos.map((photo, index) => (
                                        <Image
                                            key={`${photo.uri}-${index}`}
                                            source={{ uri: photo.uri }}
                                            style={styles.reviewPhotoItem}
                                            resizeMode="cover"
                                        />
                                    ))}
                                </ScrollView>
                            ) : null}

                            <View style={styles.reviewTitleBlock}>
                                <Text style={styles.reviewListingTitle}>
                                    {year} {make} {formatModelName(model)}
                                </Text>
                                <Text style={styles.reviewListingPrice}>{formatDisplayPrice(price)}</Text>
                                {negotiable ? (
                                    <Text style={styles.reviewListingMeta}>Negotiable</Text>
                                ) : null}
                                {city && province ? (
                                    <Text style={styles.reviewListingMeta}>
                                        {city}, {province}
                                    </Text>
                                ) : null}
                            </View>
                        </View>

                        <Text style={styles.summaryTitle}>Listing Summary</Text>
                        <View style={styles.summaryCard}>
                            {damageType ? (
                                <>
                                    <View style={styles.summaryRow}>
                                        <Text style={styles.summaryLabel}>Damage</Text>
                                        <Text style={styles.summaryValue}>
                                            {DAMAGE_TYPES.find((item) => item.value === damageType)
                                                ?.label || damageType}
                                        </Text>
                                    </View>
                                    <View style={styles.summaryDivider} />
                                </>
                            ) : null}

                            {repairComplexity ? (
                                <>
                                    <View style={styles.summaryRow}>
                                        <Text style={styles.summaryLabel}>Complexity</Text>
                                        <Text style={styles.summaryValue}>
                                            {REPAIR_COMPLEXITIES.find(
                                                (item) => item.value === repairComplexity
                                            )?.label || repairComplexity}
                                        </Text>
                                    </View>
                                    <View style={styles.summaryDivider} />
                                </>
                            ) : null}

                            {mileage ? (
                                <>
                                    <View style={styles.summaryRow}>
                                        <Text style={styles.summaryLabel}>Mileage</Text>
                                        <Text style={styles.summaryValue}>
                                            {parseInt(mileage, 10).toLocaleString('en-ZA')} Km
                                        </Text>
                                    </View>
                                    <View style={styles.summaryDivider} />
                                </>
                            ) : null}

                            {transmission ? (
                                <>
                                    <View style={styles.summaryRow}>
                                        <Text style={styles.summaryLabel}>Transmission</Text>
                                        <Text
                                            style={[
                                                styles.summaryValue,
                                                { textTransform: 'capitalize' },
                                            ]}
                                        >
                                            {transmission}
                                        </Text>
                                    </View>
                                    <View style={styles.summaryDivider} />
                                </>
                            ) : null}

                            {fuelType ? (
                                <>
                                    <View style={styles.summaryRow}>
                                        <Text style={styles.summaryLabel}>Fuel</Text>
                                        <Text
                                            style={[
                                                styles.summaryValue,
                                                { textTransform: 'capitalize' },
                                            ]}
                                        >
                                            {fuelType}
                                        </Text>
                                    </View>
                                    <View style={styles.summaryDivider} />
                                </>
                            ) : null}

                            {driveType ? (
                                <>
                                    <View style={styles.summaryRow}>
                                        <Text style={styles.summaryLabel}>Drive</Text>
                                        <Text
                                            style={[
                                                styles.summaryValue,
                                                { textTransform: 'uppercase' },
                                            ]}
                                        >
                                            {driveType}
                                        </Text>
                                    </View>
                                    <View style={styles.summaryDivider} />
                                </>
                            ) : null}

                            {city && province ? (
                                <>
                                    <View style={styles.summaryRow}>
                                        <Text style={styles.summaryLabel}>Location</Text>
                                        <Text style={styles.summaryValue}>
                                            {city}, {province}
                                        </Text>
                                    </View>
                                    <View style={styles.summaryDivider} />
                                </>
                            ) : null}

                            {photos.length > 0 ? (
                                <>
                                    <View style={styles.summaryRow}>
                                        <Text style={styles.summaryLabel}>Photos</Text>
                                        <Text style={styles.summaryValue}>
                                            {photos.length} Photos
                                        </Text>
                                    </View>
                                    <View style={styles.summaryDivider} />
                                </>
                            ) : null}

                            {contactPreference ? (
                                <View style={styles.summaryRow}>
                                    <Text style={styles.summaryLabel}>Contact</Text>
                                    <Text style={styles.summaryValue}>
                                        {contactPreference === 'both'
                                            ? 'WhatsApp and Messages'
                                            : contactPreference === 'whatsapp'
                                              ? 'WhatsApp'
                                              : 'Messages'}
                                    </Text>
                                </View>
                            ) : null}
                        </View>

                        <View style={styles.editLinksWrapper}>
                            <TouchableOpacity onPress={() => setStep(0)}>
                                <Text style={styles.editLinkText}>Edit Photos</Text>
                            </TouchableOpacity>
                            <Text style={styles.editLinkDot}>�</Text>
                            <TouchableOpacity onPress={() => setStep(1)}>
                                <Text style={styles.editLinkText}>Edit Vehicle</Text>
                            </TouchableOpacity>
                            <Text style={styles.editLinkDot}>�</Text>
                            <TouchableOpacity onPress={() => setStep(2)}>
                                <Text style={styles.editLinkText}>Edit Damage</Text>
                            </TouchableOpacity>
                            <Text style={styles.editLinkDot}>�</Text>
                            <TouchableOpacity onPress={() => setStep(3)}>
                                <Text style={styles.editLinkText}>Edit Pricing</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                ) : null}
            </ScrollView>

            <View style={styles.bottomNav}>
                {step > 0 ? (
                    <Button
                        title="Back"
                        onPress={() => setStep((current) => Math.max(0, current - 1))}
                        variant="outline"
                        size="lg"
                        style={styles.navButton}
                    />
                ) : null}
                <Button
                    title={step === STEPS.length - 1 ? 'Publish Listing' : 'Continue'}
                    onPress={() => {
                        if (step === STEPS.length - 1) {
                            handlePublish();
                            return;
                        }

                        setStep((current) => Math.min(STEPS.length - 1, current + 1));
                    }}
                    disabled={!canProceed()}
                    loading={loading}
                    size="lg"
                    style={styles.navButton}
                    fullWidth={step === 0}
                />
            </View>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background,
    },
    authPrompt: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing['2xl'],
        gap: spacing.base,
    },
    authTitle: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.textPrimary,
        textAlign: 'center',
    },
    authSubtitle: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textSecondary,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: spacing.lg,
    },
    stepBar: {
        backgroundColor: colors.background,
        padding: spacing.base,
    },
    stepTitle: {
        ...typography.heading,
        fontSize: fontSize.xl,
        color: colors.textPrimary,
        marginBottom: spacing.md,
    },
    stepIndicator: {
        flexDirection: 'row',
        justifyContent: 'space-between',
    },
    stepItem: {
        alignItems: 'center',
        gap: spacing.xs,
    },
    stepDot: {
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: colors.surfaceMuted,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: colors.border,
    },
    stepDotActive: {
        borderColor: colors.primary,
        backgroundColor: colors.primaryLight,
    },
    stepDotComplete: {
        backgroundColor: colors.primary,
        borderColor: colors.primary,
    },
    stepDotText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
    },
    stepDotTextActive: {
        color: colors.primary,
    },
    stepLabel: {
        ...typography.body,
        fontSize: 10,
        color: colors.textTertiary,
    },
    stepLabelActive: {
        color: colors.primary,
    },
    content: {
        flex: 1,
    },
    contentInner: {
        padding: spacing.lg,
        paddingBottom: spacing['4xl'],
    },
    sectionTitle: {
        ...typography.heading,
        fontSize: fontSize.xl,
        color: colors.textPrimary,
        marginBottom: spacing.sm,
    },
    sectionSubtitle: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        lineHeight: 20,
        marginBottom: spacing.lg,
    },
    addPhotoButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        backgroundColor: colors.surfaceMuted,
        borderWidth: 2,
        borderColor: colors.border,
        borderStyle: 'dashed',
        borderRadius: borderRadius.md,
        paddingVertical: spacing['2xl'],
        marginBottom: spacing.base,
    },
    addPhotoText: {
        ...typography.bodyMedium,
        fontSize: fontSize.base,
        color: colors.textSecondary,
    },
    photoGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    photoThumb: {
        width: '31%',
        aspectRatio: 1,
        borderRadius: borderRadius.base,
        overflow: 'hidden',
        position: 'relative',
    },
    photoThumbImage: {
        width: '100%',
        height: '100%',
    },
    removePhotoButton: {
        position: 'absolute',
        top: 4,
        right: 4,
        width: 22,
        height: 22,
        borderRadius: 11,
        backgroundColor: 'rgba(0,0,0,0.5)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    removePhotoText: {
        color: '#fff',
        fontSize: 12,
    },
    coverBadge: {
        position: 'absolute',
        bottom: 4,
        left: 4,
        backgroundColor: colors.primary,
        paddingHorizontal: spacing.sm,
        paddingVertical: 2,
        borderRadius: borderRadius.full,
    },
    coverBadgeText: {
        ...typography.bodySemiBold,
        fontSize: 9,
        color: colors.textInverse,
    },
    fieldLabel: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        marginBottom: spacing.xs,
        marginTop: spacing.base,
        textTransform: 'uppercase',
        letterSpacing: 0.5,
    },
    optionRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    optionGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        marginBottom: spacing.md,
    },
    optionButton: {
        paddingHorizontal: spacing.base,
        paddingVertical: spacing.sm,
        borderRadius: borderRadius.full,
        backgroundColor: colors.surfaceMuted,
        borderWidth: 1.5,
        borderColor: colors.border,
    },
    optionButtonActive: {
        backgroundColor: colors.primaryLight,
        borderColor: colors.primary,
    },
    optionText: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    optionTextActive: {
        color: colors.primary,
    },
    pickerButton: {
        justifyContent: 'center',
        backgroundColor: colors.surfaceMuted,
        borderRadius: borderRadius.md,
        paddingHorizontal: spacing.base,
        height: 52,
        borderWidth: 1.5,
        borderColor: 'transparent',
        marginBottom: spacing.md,
    },
    pickerText: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    pickerPlaceholder: {
        color: colors.textTertiary,
    },
    pickerList: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        marginTop: -spacing.sm,
        marginBottom: spacing.md,
        borderWidth: 1,
        borderColor: colors.border,
        maxHeight: 200,
        overflow: 'hidden',
    },
    pickerItem: {
        paddingHorizontal: spacing.base,
        paddingVertical: spacing.md,
        borderBottomWidth: 1,
        borderBottomColor: colors.borderLight,
    },
    pickerItemActive: {
        backgroundColor: colors.primaryLight,
    },
    pickerItemText: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    pickerItemTextActive: {
        color: colors.primary,
    },
    fieldHint: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
        marginTop: spacing.xs,
        marginBottom: spacing.md,
    },
    textArea: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        backgroundColor: colors.surfaceMuted,
        borderWidth: 1.5,
        borderColor: 'transparent',
        borderRadius: borderRadius.md,
        padding: spacing.base,
        minHeight: 120,
        textAlignVertical: 'top',
    },
    charCount: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textTertiary,
        marginTop: spacing.xs,
        textAlign: 'right',
    },
    toggleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.base,
        paddingVertical: spacing.base,
        marginBottom: spacing.md,
    },
    toggleInfo: {
        flex: 1,
    },
    toggleLabel: {
        ...typography.bodyMedium,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    reviewHeader: {
        marginBottom: spacing.lg,
        gap: spacing.base,
    },
    reviewPhotosRow: {
        gap: spacing.sm,
        paddingRight: spacing.xs,
    },
    reviewPhotoItem: {
        width: 180,
        height: 140,
        borderRadius: borderRadius.md,
        backgroundColor: colors.surfaceMuted,
    },
    reviewTitleBlock: {
        gap: 4,
    },
    reviewListingTitle: {
        ...typography.heading,
        fontSize: fontSize.lg,
        color: colors.textPrimary,
    },
    reviewListingPrice: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.primary,
    },
    reviewListingMeta: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
    },
    summaryTitle: {
        ...typography.heading,
        fontSize: fontSize.base,
        color: colors.textPrimary,
        marginBottom: spacing.sm,
    },
    summaryCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        padding: spacing.md,
        marginBottom: spacing.lg,
        ...shadows.sm,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: spacing.base,
        paddingVertical: spacing.sm,
    },
    summaryLabel: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textSecondary,
        flex: 1,
    },
    summaryValue: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.primary,
        textAlign: 'right',
        flex: 2,
    },
    summaryDivider: {
        height: 1,
        backgroundColor: colors.borderLight,
        marginVertical: spacing.sm,
    },
    editLinksWrapper: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        flexWrap: 'wrap',
        marginBottom: spacing['2xl'],
    },
    editLinkText: {
        ...typography.bodyMedium,
        fontSize: fontSize.sm,
        color: colors.primary,
    },
    editLinkDot: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textTertiary,
        marginHorizontal: spacing.sm,
    },
    dashboardLoading: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dashboardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.base,
        paddingTop: spacing.base,
        paddingBottom: spacing.md,
        backgroundColor: colors.background,
    },
    dashboardTitle: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.textPrimary,
    },
    newListingButton: {
        height: 36,
        paddingHorizontal: spacing.md,
        borderRadius: borderRadius.full,
        backgroundColor: colors.primary,
        alignItems: 'center',
        justifyContent: 'center',
        flexDirection: 'row',
        gap: spacing.xs,
    },
    newListingButtonText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.sm,
        color: colors.textInverse,
    },
    dashboardScroll: {
        flex: 1,
    },
    dashboardContent: {
        paddingHorizontal: spacing.base,
        paddingBottom: spacing['4xl'],
        gap: spacing.base,
    },
    dashboardCard: {
        backgroundColor: colors.surface,
        borderRadius: borderRadius.md,
        padding: spacing.base,
        ...shadows.sm,
    },
    dashboardCardTop: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        justifyContent: 'space-between',
        gap: spacing.md,
    },
    dashboardCardMain: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        flex: 1,
    },
    dashboardThumb: {
        width: 80,
        height: 80,
        borderRadius: borderRadius.base,
        backgroundColor: colors.surfaceMuted,
    },
    dashboardThumbPlaceholder: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    dashboardCardCopy: {
        flex: 1,
        gap: 4,
    },
    dashboardCardTitle: {
        ...typography.bodySemiBold,
        fontSize: fontSize.base,
        color: colors.textPrimary,
    },
    dashboardCardPrice: {
        ...typography.heading,
        fontSize: fontSize.md,
        color: colors.primary,
    },
    dashboardStatsRow: {
        gap: spacing.xs,
        marginTop: spacing.xs,
    },
    dashboardStatInline: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.xs,
    },
    dashboardStatText: {
        ...typography.body,
        fontSize: fontSize.xs,
        color: colors.textSecondary,
    },
    statusBadge: {
        paddingHorizontal: spacing.sm,
        paddingVertical: 6,
        borderRadius: borderRadius.full,
    },
    statusBadgeActive: {
        backgroundColor: '#ECFDF5',
    },
    statusBadgeSold: {
        backgroundColor: '#F3F4F6',
    },
    statusBadgeExpired: {
        backgroundColor: '#FEF2F2',
    },
    statusBadgeText: {
        ...typography.bodySemiBold,
        fontSize: 10,
    },
    statusBadgeTextActive: {
        color: colors.success,
    },
    statusBadgeTextSold: {
        color: colors.textSecondary,
    },
    statusBadgeTextExpired: {
        color: colors.danger,
    },
    dashboardActions: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        marginTop: spacing.md,
    },
    dashboardActionText: {
        ...typography.bodySemiBold,
        fontSize: fontSize.xs,
        color: colors.primary,
    },
    dashboardActionDisabled: {
        opacity: 0.45,
    },
    dashboardActionDot: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textTertiary,
        marginHorizontal: spacing.sm,
    },
    successScreen: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: spacing['2xl'],
        gap: spacing.base,
    },
    successIconWrap: {
        width: 108,
        height: 108,
        borderRadius: 54,
        backgroundColor: colors.primaryLight,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.sm,
    },
    successTitle: {
        ...typography.heading,
        fontSize: fontSize['2xl'],
        color: colors.textPrimary,
        textAlign: 'center',
    },
    successSubtitle: {
        ...typography.body,
        fontSize: fontSize.base,
        color: colors.textSecondary,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: spacing.lg,
    },
    successHelper: {
        ...typography.body,
        fontSize: fontSize.sm,
        color: colors.textTertiary,
        textAlign: 'center',
        lineHeight: 20,
        marginTop: spacing.sm,
    },
    bottomNav: {
        flexDirection: 'row',
        gap: spacing.md,
        padding: spacing.base,
        paddingBottom: spacing['2xl'],
        backgroundColor: colors.background,
    },
    navButton: {
        flex: 1,
    },
});
