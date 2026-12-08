export type Language = 'te' | 'en';

export type ViewType =
  | 'customer'
  | 'technicians'
  | 'my-bookings'
  | 'profile'
  | 'partner'
  | 'admin'
  | 'login';

export type ServiceCategory = 'service' | 'courier';

export type CourierDeliveryMode = 'SpotDelivery' | 'Courier' | 'SameDayDelivery';

export type BookingStatus = 'pending' | 'accepted' | 'completed' | 'cancelled';

export interface ServiceItem {
  id: string;
  te: string;
  en: string;
  descTe: string;
  descEn: string;
  etaTe: string;
  etaEn: string;
  type: ServiceCategory;
}

export interface Booking {
  id: number;
  docId?: string;
  ownerUid?: string;
  serviceId: string;
  serviceTe: string;
  serviceEn: string;
  customer: string;
  phone: string;
  address: string;
  pickupLocality?: string;
  dropLocality?: string;
  pickupLat?: number;
  pickupLng?: number;
  dropLat?: number;
  dropLng?: number;
  pickupOtp?: string;
  courierMode?: CourierDeliveryMode;
  distanceKm?: number;
  estimatedAmount: number;
  timeSlot: string;
  notes?: string;
  type: ServiceCategory;
  status: BookingStatus;
  createdAt: string;
  createdAtMs?: number;
  acceptedByUid?: string;
  acceptedByPartnerId?: string;
  acceptedByName?: string;
  acceptedByPhone?: string;
  acceptedByBikeNumber?: string;
  rating?: number;
  ratingTags?: string[];
  ratingComment?: string;
  ratedAtMs?: number;
  bookingEpoch?: number;
}

export interface DeliveryPartner {
  uid: string;
  partnerId: string;
  name: string;
  phone: string;
  area: string;
  bikeNumber: string;
  status: 'pending' | 'approved' | 'rejected';
  isOnline?: boolean;
  lat?: number;
  lng?: number;
  lastLocationAtMs?: number;
  createdAtMs?: number;
}

export interface CourierDispatchOrder {
  docId?: string;
  bookingId: string;
  orderNumber: number;
  ownerUid: string;
  pickupLocality: string;
  dropLocality: string;
  pickupLat?: number;
  pickupLng?: number;
  dropLat?: number;
  dropLng?: number;
  courierMode: CourierDeliveryMode;
  distanceKm: number;
  estimatedAmount: number;
  itemSummary?: string;
  status: BookingStatus;
  createdAtLabel: string;
  acceptedByUid?: string;
  acceptedByPartnerId?: string;
  acceptedByName?: string;
  acceptedByPhone?: string;
  acceptedByBikeNumber?: string;
  createdAtMs?: number;
  bookingEpoch?: number;
}

export interface SavedAddress {
  id: string;
  labelTe: string;
  labelEn: string;
  locality: string;
  details: string;
}

export interface UserProfile {
  name: string;
  phone: string;
  email?: string;
  defaultLocality: string;
}

export interface CustomerRecord {
  uid: string;
  name: string;
  phone: string;
  email?: string;
  location: string;
  pickupAddress: string;
  lat?: number;
  lng?: number;
  source?: 'app_open' | 'gps' | 'login' | 'profile' | 'booking';
  createdAtLabel?: string;
  registeredAtMs?: number;
  lastActiveMs: number;
}

