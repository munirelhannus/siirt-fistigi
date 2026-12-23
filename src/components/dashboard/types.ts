export type RoleName = "Yonetici" | "MuhasebePersoneli" | "KantarPersoneli" | "KalitePersoneli" | "DepoSorumlusu";

export interface SessionUser {
  userId: number;
  username: string;
  fullName: string;
  role: RoleName;
}

export interface DashboardOverviewResponse {
  user: SessionUser;
  kpis: {
    totalProducers: number;
    producersDeltaPct: number;
    totalDeliveryKg: number;
    deliveryDeltaPct: number;
    totalPaymentsTl: number;
    paymentsDeltaPct: number;
    warehouseStockKg: number;
  };
  monthlySeries: Array<{
    month: string;
    purchaseKg: number;
    paymentTl: number;
  }>;
  qualityDistribution: Array<{
    label: string;
    percentage: number;
    color: string;
  }>;
  recentDeliveries: Array<{
    deliveryId: number;
    code: string;
    producerName: string;
    date: string;
    netWeightKg: number;
    qualityName: string;
    unitPriceTl: number;
    totalAmountTl: number;
    status: string;
  }>;
  unreadNotifications: number;
  lastLoginAt: string;
}

export const ROLE_NAV_ACCESS: Record<string, RoleName[]> = {
  dashboard: ["Yonetici", "KantarPersoneli", "MuhasebePersoneli", "KalitePersoneli", "DepoSorumlusu"],
  producers: ["Yonetici", "KantarPersoneli", "MuhasebePersoneli"],
  deliveries: ["Yonetici", "KantarPersoneli", "MuhasebePersoneli", "KalitePersoneli"],
  quality: ["Yonetici", "KalitePersoneli"],
  pricing: ["Yonetici", "MuhasebePersoneli"],
  payments: ["Yonetici", "MuhasebePersoneli"],
  warehouse: ["Yonetici", "DepoSorumlusu"],
  reports: ["Yonetici", "MuhasebePersoneli", "DepoSorumlusu"],
  users: ["Yonetici"],
  settings: ["Yonetici"],
};