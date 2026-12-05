/** Shared branch constants (server + client). Mirrors apps/studio/src/schemas/documents/branch.ts. */
export const ORDER_APPS = [
  { key: 'talabat', field: 'talabatUrl', label: 'Talabat' },
  { key: 'deliveroo', field: 'deliverooUrl', label: 'Deliveroo' },
  { key: 'careem', field: 'careemUrl', label: 'Careem' },
] as const;

export const SERVICE_LABELS: Record<string, [string, string, string]> = {
  'dine-in': ['Dine in', 'تناول في المكان', '🍽'],
  takeaway: ['Takeaway', 'سفري', '🥡'],
  'drive-through': ['Drive-through', 'خدمة السيارات', '🚗'],
  delivery: ['Delivery', 'توصيل', '🛵'],
  wifi: ['WiFi', 'واي فاي', '📶'],
  'prayer-room': ['Prayer room', 'مصلى', '🕌'],
  parking: ['Parking', 'مواقف', '🅿'],
  accessible: ['Accessible', 'مهيأ لذوي الهمم', '♿'],
};
