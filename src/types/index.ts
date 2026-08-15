// ─── User / Auth ─────────────────────────────────────────────────────────────

export type UserRole = 'SUPER_ADMIN' | 'GYM_OWNER' | 'STAFF' | 'CLIENT';

export interface User {
  id: string;
  firstName?: string;
  lastName?: string;
  phone: string;
  email?: string;
  role: UserRole;
  tenantId?: string;
  phoneVerified: boolean;
  active: boolean;
  archived?: boolean;
  mustChangePassword?: boolean;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

// ─── Client ──────────────────────────────────────────────────────────────────

export interface Client {
  id: string;
  userId: string;
  tenantId: string;
  firstName: string;
  lastName: string;
  fullName: string;
  phone: string;
  email?: string;
  photoUrl?: string;
  status: 'ACTIVE' | 'SUSPENDED' | 'LEAVE_REQUESTED' | 'DELETED';
  referralCode?: string;
  /** Motif donné par le propriétaire à la dernière décision (départ validé/refusé). */
  lastDecisionReason?: string;
  createdAt: string;
}

export interface StreakStats {
  currentStreak: number;
  longestStreak: number;
  totalVisits: number;
  lastVisit?: string;
}

export interface ClientMeasurement {
  id: string;
  recordedAt: string;
  weightKg?: number;
  bodyFatPercent?: number;
  notes?: string;
}

// ─── Subscription ─────────────────────────────────────────────────────────────

export type SubscriptionStatus =
  | 'PENDING'
  | 'PENDING_VALIDATION'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'SUSPENDED'
  | 'CANCELLED';

export type PricingMode = 'FIXED' | 'PER_SESSION';

export interface SubscriptionPlan {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  durationDays: number;
  /** Pour un plan PER_SESSION : prix d'UNE séance (total facturé = priceFcfa × quantité choisie). */
  priceFcfa: number;
  maxSessions?: number;
  pricingMode?: PricingMode;
  accessHours?: string;
  benefits?: string[];
  active: boolean;
  createdAt: string;
}

export interface PlatformPlan {
  id: string;
  name: string;
  description?: string;
  monthlyPriceFcfa: number;
  features?: string[];
  active: boolean;
  createdAt: string;
}

export interface PlatformBillingPayment {
  id: string;
  status: 'UP_TO_DATE' | 'PENDING_VALIDATION' | 'LATE' | 'SUSPENDED';
  amountFcfa?: number;
  declaredAmountFcfa?: number;
  createdAt: string;
}

export interface Subscription {
  id: string;
  clientId: string;
  clientName?: string;
  planId: string;
  planName?: string;
  planPriceFcfa?: number;
  effectivePriceFcfa?: number;
  status: SubscriptionStatus;
  requestType?: 'NEW' | 'RENEW' | 'UPGRADE' | 'DOWNGRADE';
  startDate?: string;
  endDate?: string;
  totalDays?: number;
  remainingDays: number;
  sessionsUsed: number;
  sessionsLimit?: number;
  allowsEntry: boolean;
  autoRenewEnabled: boolean;
  paymentMethod?: string;
  paymentNote?: string;
  declaredAmountFcfa?: number;
  validatedByUserId?: string;
  validatedByName?: string;
  /** Motif donné par le propriétaire/staff à la validation ou au refus de cette demande. */
  decisionReason?: string;
  tenantId?: string;
  createdAt: string;
}

export interface UpgradePreview {
  remainingDays: number;
  daysToAdd: number;
  dailyRate: number;
  upgradeCost: number;
  newEndDate: string;
  newPlanId: string;
  newPlanName: string;
  newPlanPrice: number;
}

export interface DowngradePreview {
  remainingDays: number;
  daysUsed: number;
  currentDailyRate: number;
  refundAmount: number;
  refundEligible: boolean;
  refundPercent: number;
  maxDaysAfterStart: number;
  newPlanId: string;
  newPlanName: string;
  newPlanPrice: number;
}

// ─── CheckIn ─────────────────────────────────────────────────────────────────

export interface CheckIn {
  id: string;
  tenantId: string;
  clientId: string;
  clientName?: string;
  checkedInAt: string;
  accessGranted: boolean;
  denialReason?: string;
  processedByName?: string;
}

export interface CheckInRequest {
  clientId: string;
  tenantId: string;
}

export interface CheckInResponse {
  id: string;
  clientId?: string;
  clientName?: string;
  tenantId?: string;
  accessGranted: boolean;
  denialReason?: string;
  checkedInAt: string;
  /** Nom du staff qui a fait le scan manuel. Absent/null = badge en libre-service par le client. */
  processedByName?: string;
}

// ─── Payment ─────────────────────────────────────────────────────────────────

export type PaymentProvider = 'WAVE' | 'ORANGE_MONEY';
export type PaymentStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'REFUNDED';

export interface Payment {
  id: string;
  tenantId: string;
  clientId: string;
  clientName?: string;
  planId: string;
  planName?: string;
  amountFcfa: number;
  provider: PaymentProvider;
  status: PaymentStatus;
  paymentUrl?: string;
  providerRef?: string;
  createdAt: string;
  /** Motif donné par le propriétaire/staff à la confirmation ou au refus manuel. */
  reason?: string;
  /** Pour un plan à la séance : nombre de séances achetées. Absent pour un plan à prix fixe. */
  sessionsQuantity?: number;
}

export interface AuditLog {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorId: string;
  actorName?: string;
  actorRole?: string;
  tenantId?: string;
  description?: string;
  details?: string;
  createdAt: string;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  last: boolean;
}

export interface MonthlyRevenue {
  month: string; // "YYYY-MM"
  totalFcfa: number;
}

export interface PlanPopularity {
  planId: string;
  planName: string;
  activeCount: number;
}

export interface ChurnStats {
  expiredCount: number;
  cancelledCount: number;
  activeBaseline: number;
}

// ─── Tenant ───────────────────────────────────────────────────────────────────

export interface Tenant {
  id: string;
  name: string;
  slug: string;
  description?: string;
  ownerId: string;
  ownerEmail?: string;
  ownerFirstName?: string;
  ownerLastName?: string;
  ownerPhone?: string;
  address?: string;
  phone?: string;
  email?: string;
  logoUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  welcomeMessage?: string;
  openingHours: string;
  active: boolean;
  archived: boolean;
  qrCodeToken: string;
  platformPlan?: 'STARTER' | 'BASIC' | 'PRO' | 'ENTERPRISE';
  platformBillingStatus?: 'UP_TO_DATE' | 'PENDING_VALIDATION' | 'LATE' | 'SUSPENDED';
  platformNextBillingDate?: string;
  platformMonthlyFee?: number;
  platformDeclaredAmountFcfa?: number;
  disabledFeatures?: string[];
  createdAt: string;
  updatedAt: string;
}

/** Rôles pouvant être ciblés individuellement par un toggle de fonctionnalité. */
export type FeatureRole = 'GYM_OWNER' | 'STAFF' | 'CLIENT';

/** Clés de fonctionnalités pouvant être désactivées par le Super Admin, par salle et par rôle. */
export const FEATURE_KEYS: { key: string; label: string; roles: FeatureRole[] }[] = [
  { key: 'clients', label: 'Clients', roles: ['GYM_OWNER', 'STAFF'] },
  { key: 'subscriptions', label: 'Abonnements', roles: ['GYM_OWNER', 'STAFF'] },
  { key: 'checkin', label: 'Contrôle accès', roles: ['GYM_OWNER', 'STAFF'] },
  { key: 'classes', label: 'Cours collectifs', roles: ['GYM_OWNER', 'STAFF', 'CLIENT'] },
  { key: 'payments', label: 'Paiements', roles: ['GYM_OWNER', 'STAFF', 'CLIENT'] },
  { key: 'tenant_settings', label: 'Réglages de la salle', roles: ['GYM_OWNER'] },
  { key: 'client_qr', label: 'QR Code (client)', roles: ['CLIENT'] },
  { key: 'search_gym', label: 'Rejoindre une salle', roles: ['CLIENT'] },
  { key: 'progress', label: 'Ma progression', roles: ['CLIENT'] },
];

// ─── Cours collectifs (planning) ───────────────────────────────────────────────

export interface FitnessClass {
  id: string;
  tenantId: string;
  name: string;
  description?: string;
  coachName?: string;
  /** 1 = lundi ... 7 = dimanche */
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  capacity: number;
  active: boolean;
  createdAt: string;
}

export interface ClassOccurrence {
  classId: string;
  name: string;
  coachName?: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  capacity: number;
  bookedCount: number;
  waitlistCount: number;
  full: boolean;
}

export type BookingStatus = 'BOOKED' | 'CANCELLED' | 'ATTENDED';

export interface ClassBooking {
  id: string;
  classId: string;
  tenantId: string;
  clientId: string;
  sessionDate: string;
  status: BookingStatus;
  createdAt: string;
}

export interface BookingResult {
  outcome: 'BOOKED' | 'WAITLISTED';
  booking: ClassBooking | null;
  waitlistPosition: number | null;
}
