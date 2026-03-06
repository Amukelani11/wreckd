// ─── Database Types ───────────────────────────────────────────────

export interface Profile {
    id: string;
    full_name: string;
    phone: string | null;
    whatsapp_number: string | null;
    province: string | null;
    avatar_url: string | null;
    created_at: string;
}

export interface Listing {
    id: string;
    user_id: string;
    make: string;
    model: string;
    year: number;
    mileage: number | null;
    transmission: 'manual' | 'automatic';
    fuel_type: 'petrol' | 'diesel' | 'electric' | 'hybrid';
    drive_type: 'rwd' | 'fwd' | 'awd' | '4wd';
    vin: string | null;
    service_history: 'yes' | 'no' | 'unknown';
    damage_type: DamageType;
    repair_complexity: RepairComplexity;
    damage_description: string;
    auction_origin: boolean;
    auction_house: string | null;
    price: number;
    negotiable: boolean;
    province: string;
    city: string;
    contact_preference: 'whatsapp' | 'messages' | 'both';
    status: 'active' | 'sold' | 'expired' | 'draft';
    views_count: number;
    saves_count: number;
    created_at: string;
    expires_at: string;
    // Joined relations
    photos?: ListingPhoto[];
    profile?: Profile;
    is_saved?: boolean;
}

export interface ListingPhoto {
    id: string;
    listing_id: string;
    url: string;
    position: number;
    created_at: string;
}

export interface SavedListing {
    id: string;
    user_id: string;
    listing_id: string;
    created_at: string;
    listing?: Listing;
}

export interface SavedSearch {
    id: string;
    user_id: string;
    criteria: FilterCriteria;
    notifications_enabled: boolean;
    created_at: string;
}

export interface Conversation {
    id: string;
    listing_id: string;
    buyer_id: string;
    seller_id: string;
    created_at: string;
    // Joined
    listing?: Listing;
    buyer?: Profile;
    seller?: Profile;
    last_message?: Message;
    unread_count?: number;
}

export interface Message {
    id: string;
    conversation_id: string;
    sender_id: string;
    content: string;
    read: boolean;
    created_at: string;
}

export interface AuctionLot {
    id: string;
    lot_id: string;
    source_id: string;
    source_url: string;
    make: string | null;
    model: string | null;
    year: number | null;
    mileage: number | null;
    transmission: string | null;
    fuel_type: string | null;
    drive_type: string | null;
    vehicle_code: string | null;
    has_keys: string | null;
    starts: string | null;
    has_battery: string | null;
    auction_house_name: string;
    auction_date: string | null;
    auction_time: string | null;
    auction_start_time?: string | null;
    auction_close_time?: string | null;
    auction_event_name?: string | null;
    auction_type?: 'timed' | 'live' | null;
    auction_location: string | null;
    auction_venue?: string | null;
    province: string | null;
    lot_number: string | null;
    photo_urls: string[];
    scraped_at: string;
    is_active: boolean;
    is_watched?: boolean | null;
    views_count?: number | null;
    saves_count?: number | null;
}

// ─── Enums / Constants ────────────────────────────────────────────

export type DamageType =
    | 'accident'
    | 'flood'
    | 'fire'
    | 'hail'
    | 'mechanical'
    | 'stripped'
    | 'project';

export type RepairComplexity =
    | 'cosmetic'
    | 'moderate'
    | 'major'
    | 'unknown';

export const DAMAGE_TYPES: { label: string; value: DamageType }[] = [
    { label: 'Accident', value: 'accident' },
    { label: 'Flood', value: 'flood' },
    { label: 'Fire', value: 'fire' },
    { label: 'Hail', value: 'hail' },
    { label: 'Mechanical', value: 'mechanical' },
    { label: 'Stripped', value: 'stripped' },
    { label: 'Project', value: 'project' },
];

export const REPAIR_COMPLEXITIES: { label: string; value: RepairComplexity }[] = [
    { label: 'Cosmetic', value: 'cosmetic' },
    { label: 'Moderate', value: 'moderate' },
    { label: 'Major', value: 'major' },
    { label: 'Unknown', value: 'unknown' },
];

export const SA_PROVINCES = [
    'Gauteng',
    'Western Cape',
    'KwaZulu-Natal',
    'Eastern Cape',
    'Limpopo',
    'Mpumalanga',
    'North West',
    'Free State',
    'Northern Cape',
] as const;

export type Province = typeof SA_PROVINCES[number];

export const CAR_MAKES = [
    'Toyota', 'BMW', 'VW', 'Mercedes-Benz', 'Ford',
    'Mazda', 'Honda', 'Nissan', 'Audi', 'Hyundai',
    'Kia', 'Chevrolet', 'Opel', 'Renault', 'Isuzu',
    'Suzuki', 'Mitsubishi', 'Jeep', 'Land Rover', 'Other',
] as const;

// ─── Filter Types ─────────────────────────────────────────────────

export interface FilterCriteria {
    provinces?: string[];
    make?: string;
    model?: string;
    yearMin?: number;
    yearMax?: number;
    priceMin?: number;
    priceMax?: number;
    damageTypes?: DamageType[];
    transmission?: 'manual' | 'automatic' | null;
    driveType?: string | null;
    sortBy?: 'newest' | 'price_asc' | 'price_desc' | 'most_saved';
}
