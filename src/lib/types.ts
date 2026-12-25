export type CustomerStatus = "ilk_bakim" | "serviste" | "bakim_bekliyor" | "tamamlandi";
export type MaintAction = "Degisti" | "Yeni Parca" | "Temizlendi" | "Onarildi" | "Kontrol Edildi";

export type Customer = {
  id: string;
  full_name: string;
  phone: string | null;
  has_whatsapp: boolean;
  brand_model: string | null;
  plate: string | null;
  initial_km: number | null;
  last_km: number | null;
  status: CustomerStatus | null;
  notes: string | null;
  access_token: string | null;
  created_at?: string;
};

export type SelectedItem = { label: string; action: MaintAction; position?: string; detail?: string };

export type MaintenanceLog = {
  id: string;
  customer_id: string;
  km: number | null;
  service_date: string;
  service_time: string | null;
  selected_items: SelectedItem[];
  notes: string | null;
  motorcycle_model?: string | null;
  work_done?: string | null;
  remaining_balance?: number | null;
  created_at?: string;
 };

export type Reminder = {
  id: string;
  customer_id: string;
  reminder_type: string;
  title: string;
  last_km: number | null;
  interval_km: number | null;
  next_km: number | null;
  is_active: boolean;
  created_at?: string;
};

export type Campaign = {
  id: string;
  title: string;
  description: string | null;
  badge_text: string | null;
  image_url: string | null;
  is_active: boolean;
  sort_order: number | null;
  created_at?: string;
};

export type ShopSettings = {
  id?: number;
  shop_name: string | null;
  phone: string | null;
  whatsapp: string | null;
  address: string | null;
  maps_url: string | null;
  working_hours: string | null;
};

export type QuickItem = {
  id: string;
  category: string;
  label: string;
  default_action: MaintAction;
  has_detail_input: boolean;
  detail_placeholder: string | null;
  sort_order: number | null;
  is_active: boolean;
};

export type CustomerBundle = {
  customer: Customer;
  logs: MaintenanceLog[];
  reminders: Reminder[];
};

export type ProductCategory = "accessory" | "spare_part";

export type Product = {
  id: string;
  category: ProductCategory;
  title: string;
  description: string | null;
  price: number;
  images: string[];
  is_active: boolean;
  created_at?: string;
};
