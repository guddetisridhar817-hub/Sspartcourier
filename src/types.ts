export type Language = 'te' | 'en';

export type ViewType = 'customer' | 'my-bookings' | 'profile' | 'admin' | 'login';

export type ServiceCategory = 'service' | 'courier';

export type CourierDeliveryMode = 'SpotDelivery' | 'Courier';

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
  courierMode?: CourierDeliveryMode;
  distanceKm?: number;
  estimatedAmount: number;
  timeSlot: string;
  notes?: string;
  type: ServiceCategory;
  status: BookingStatus;
  createdAt: string;
  createdAtMs?: number;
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
  defaultLocality: string;
}
