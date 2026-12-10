export type Language = 'te' | 'en';

export type ServiceCategory = 'service' | 'courier';

export type CourierDeliveryMode = 'SpotDelivery' | 'Courier' | 'SameDayDelivery';

export type BookingStatus =
  | 'pending'
  | 'searching_rider'
  | 'accepted'
  | 'picked_up'
  | 'delivered'
  | 'completed'
  | 'cancelled';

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
  pickupAddress?: string;
  dropAddress?: string;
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
  bookingEpoch?: number;
  sourceCollection?: 'bookings' | 'sspart_bookings';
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
  customerName?: string;
  customerPhone?: string;
  pickupAddress?: string;
  dropAddress?: string;
  pickupOtp?: string;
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
