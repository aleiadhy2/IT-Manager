/**
 * IT Tech Support Operations - Data Types & Schema
 * Project: it_tech_supported
 */

export type UnitType = 'division' | 'department' | 'general_admin' | 'circle';

export interface OrganizationalUnit {
  id: string; // UUID v4
  name: string;
  parent_unit_id: string | null;
  unit_type: UnitType;
  notes?: string | null;
  is_active: boolean;
  created_at: number;
  updated_at: number;
  server_version: number;
  is_deleted: boolean;
}

export type JobType = 'administrative' | 'judicial' | 'technical';

export interface JobPosition {
  id: string; // UUID v4
  name: string;
  job_type: JobType;
  is_department_specific: boolean;
  organizational_unit_id?: string | null;
  notes?: string | null;
  is_active: boolean;
  created_at: number;
  updated_at: number;
  server_version: number;
  is_deleted: boolean;
}

export interface Employee {
  id: string; // UUID v4
  full_name: string;
  phone_number: string; // E.164 normalized
  employee_code: string;
  organizational_unit_id: string;
  job_position_id: string;
  notes?: string | null;
  allow_app_login?: boolean; // Controls whether this employee is permitted to log into the app
  is_active: boolean;
  created_at: number;
  updated_at: number;
  server_version: number;
  is_deleted: boolean;
}

export type UserRole =
  | 'system_admin'
  | 'network_engineer'
  | 'support_engineer'
  | 'specialist_employee'
  | 'approval_authority';

export interface User {
  id: string; // matches employee.id
  employee_id: string;
  role: UserRole;
  can_create_assets?: boolean; // Grants adding new assets and editing newly entered unsynced assets
  can_edit_existing_assets?: boolean; // Grants editing existing stored assets
  setup_code_hash?: string | null; // Argon2 / SHA-256 for setup code
  otp_code?: string | null; // One-time OTP code for first-time login
  otp_used?: boolean; // True once the OTP has been used to set permanent password
  is_first_login?: boolean; // True if user has never completed first login and password creation
  password?: string | null; // Permanent password created on first login
  allow_app_login?: boolean; // Whether the user is permitted to log in
  setup_expires_at?: number | null;
  failed_attempts: number;
  locked_until?: number | null;
  must_change_pwd: boolean;
  created_at: number;
  updated_at: number;
  server_version: number;
  is_deleted: boolean;
}

export interface AssetType {
  id: string;
  code: string; // e.g. 'COMPUTER', 'PRINTER', 'SWITCH'
  name_ar: string;
  icon_key: string;
  sort_order: number;
  is_active: boolean;
  created_at: number;
  updated_at: number;
  server_version: number;
  is_deleted: boolean;
}

export type AssetFieldDataType =
  | 'text'
  | 'long_text'
  | 'integer'
  | 'decimal'
  | 'boolean'
  | 'date'
  | 'single_select'
  | 'multi_select'
  | 'ip'
  | 'mac'
  | 'employee_ref'
  | 'unit_ref'
  | 'asset_ref';

export interface AssetFieldDefinition {
  id: string;
  asset_type_id: string;
  field_key: string;
  label_ar: string;
  data_type: AssetFieldDataType;
  is_required: boolean;
  is_searchable: boolean;
  is_filterable: boolean;
  is_visible_in_list: boolean;
  is_visible_in_details: boolean;
  default_value?: string | null;
  validation_json?: string | null;
  relation_target?: string | null;
  row_number?: number | null;
  condition_json?: string | null;
  sort_order: number;
  is_active: boolean;
  schema_version: number;
  created_at: number;
  updated_at: number;
  server_version: number;
  is_deleted: boolean;
}

export interface AssetFieldOption {
  id: string;
  field_definition_id: string;
  option_value: string;
  option_label_ar: string;
  sort_order: number;
  is_active: boolean;
  server_version: number;
}

export type AssetStatus =
  | 'excellent'
  | 'good'
  | 'acceptable'
  | 'needs_maintenance'
  | 'out_of_service';

export interface Asset {
  id: string;
  asset_type_id: string;
  asset_tag: string; // Barcode / Label e.g. AST-1002
  display_name: string;
  serial_number?: string | null;
  assigned_employee_id?: string | null;
  organizational_unit_id?: string | null;
  asset_status: AssetStatus;
  purchase_date?: number | null;
  warranty_end_date?: number | null;
  notes?: string | null;
  created_by_user_id?: string | null; // Tracks which user registered this asset
  is_synced?: boolean; // True once synced to cloud Firestore
  is_active: boolean;
  created_at: number;
  updated_at: number;
  server_version: number;
  is_deleted: boolean;
  // Dynamic fields key-value cache
  dynamic_values?: Record<string, any>;
}

export interface AssetFieldValue {
  id: string;
  asset_id: string;
  field_definition_id: string;
  value_text?: string | null;
  value_number?: number | null;
  value_boolean?: boolean | null;
  value_date?: number | null;
  value_json?: string | null;
  server_version: number;
}

export interface InventoryCategory {
  id: string;
  name_ar: string;
  parent_id?: string | null;
  sort_order: number;
  is_active: boolean;
  server_version: number;
  is_deleted: boolean;
}

export type TrackingMode = 'quantity' | 'serialized' | 'license';

export interface InventoryItem {
  id: string;
  sku: string;
  name_ar: string;
  category_id: string;
  tracking_mode: TrackingMode;
  manufacturer?: string | null;
  model?: string | null;
  description?: string | null;
  unit_of_measure: string;
  minimum_stock: number;
  is_active: boolean;
  created_at: number;
  updated_at: number;
  server_version: number;
  is_deleted: boolean;
}

export interface InventoryStockLocation {
  id: string;
  name_ar: string;
  is_active: boolean;
  server_version: number;
}

export interface InventoryBalance {
  item_id: string;
  location_id: string;
  quantity_on_hand: number;
  quantity_reserved: number;
  server_version: number;
}

export type TransactionType =
  | 'receipt'
  | 'issue'
  | 'reservation'
  | 'release'
  | 'return'
  | 'adjustment'
  | 'transfer';

export interface InventoryTransaction {
  id: string;
  item_id: string;
  location_id: string;
  transaction_type: TransactionType;
  quantity: number;
  reference_type?: string | null; // 'ticket', 'manual', 'license_assign'
  reference_id?: string | null;
  serial_unit_id?: string | null;
  notes?: string | null;
  created_by: string;
  created_at: number;
  server_version: number;
}

export type SerialUnitStatus = 'in_stock' | 'allocated' | 'consumed' | 'defective';

export interface InventorySerialUnit {
  id: string;
  item_id: string;
  serial: string;
  asset_id?: string | null;
  status: SerialUnitStatus;
  location_id?: string | null;
  server_version: number;
}

export type LicenseType = 'perpetual' | 'subscription' | 'seat';

export interface SoftwareLicense {
  id: string;
  inventory_item_id: string;
  license_type: LicenseType;
  total_seats: number;
  vendor?: string | null;
  purchase_date?: number | null;
  expiry_date?: number | null;
  notes?: string | null;
  server_version: number;
  is_deleted: boolean;
}

export interface LicenseKey {
  id: string;
  license_id: string;
  activation_key: string; // Encrypted / masked
  assigned_to?: string | null; // employee_id or asset_id
  assigned_at?: number | null;
  revoked_at?: number | null;
  server_version: number;
}

export type TicketPriority = 'low' | 'medium' | 'high' | 'critical';

export type TicketStatus =
  | 'draft'
  | 'submitted'
  | 'in_progress'
  | 'awaiting_parts_approval'
  | 'parts_approved'
  | 'parts_partially_approved'
  | 'parts_rejected'
  | 'completion_submitted'
  | 'completed'
  | 'returned_for_revision'
  | 'cancelled';

export interface MaintenanceTicket {
  id: string;
  ticket_number: string; // e.g. TK-2026-00001
  requester_employee_id: string;
  asset_id?: string | null;
  subject: string;
  description: string;
  priority: TicketPriority;
  issue_category?: string | null;
  status: TicketStatus;
  assigned_technician_id?: string | null;
  assigned_technician_ids?: string[] | null;
  manager_notes?: string | null;
  completion_summary?: string | null;
  completion_rating?: number | null; // 0 to 10
  return_reason?: string | null;
  actual_reporter_name?: string | null;
  created_at: number;
  updated_at: number;
  server_version: number;
  is_deleted: boolean;
}

export interface TicketStatusHistory {
  id: string;
  ticket_id: string;
  from_status: TicketStatus | null;
  to_status: TicketStatus;
  action: string;
  comment?: string | null;
  actor_user_id: string;
  created_at: number;
}

export type PartRequestStatus = 'pending' | 'approved' | 'partially_approved' | 'rejected' | 'cancelled';

export interface TicketPartRequest {
  id: string;
  ticket_id: string;
  requested_by: string;
  status: PartRequestStatus;
  submitted_at: number;
  reviewed_by?: string | null;
  reviewed_at?: number | null;
  review_notes?: string | null;
  server_version: number;
  lines?: TicketPartRequestLine[];
}

export interface TicketPartRequestLine {
  id: string;
  request_id: string;
  inventory_item_id: string;
  quantity_requested: number;
  quantity_approved?: number | null;
  quantity_issued: number;
  notes?: string | null;
}

export type SyncStatus = 'pending' | 'syncing' | 'synced' | 'conflict' | 'failed';
export type SyncOperationType = 'create' | 'update' | 'soft_delete';

export interface SyncQueueItem {
  id: string;
  entity_type: string;
  entity_id: string;
  operation_type: SyncOperationType;
  payload_json: string;
  idempotency_key: string;
  base_server_version: number;
  status: SyncStatus;
  attempt_count: number;
  last_attempt_at?: number | null;
  last_error?: string | null;
  created_at_local: number;
  user_id?: string;
}

export interface AuditLog {
  id: string;
  actor_user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string;
  before_json?: string | null;
  after_json?: string | null;
  created_at: number;
}

export interface InAppNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  type: 'info' | 'success' | 'warning' | 'alert';
  is_read: boolean;
  reference_id?: string | null;
  created_at: number;
}

export type InvoiceCurrency = 'يمني' | 'سعودي' | 'دولار';
export type InvoiceStatus = 'إدخال أولي' | 'معتمدة' | 'ملغية';

export interface InventorySupplyInvoiceItem {
  id: string;
  invoice_id: string;
  inventory_item_id: string;
  unit_price: number;
  quantity: number;
  notes?: string | null;
}

export interface InventorySupplyInvoice {
  id: string;
  invoice_number: string;
  invoice_date: number;
  supplier: string;
  paid_amount: number;
  total_amount: number;
  approved_quote_price?: number;
  currency: InvoiceCurrency;
  responsible_employee_id: string;
  status: InvoiceStatus;
  official_request_id?: string | null;
  notes?: string | null;
  created_at: number;
  updated_at?: number;
  items?: InventorySupplyInvoiceItem[];
}

export type OfficialRequestType = 'قطع غيار' | 'برمجيات' | 'أجهزة' | 'أخرى';
export type OfficialRequestStatus = 'مسودة' | 'تم التقديم' | 'اعتماد' | 'ارجاع' | 'مؤجل' | 'مكتمل';

export interface OfficialRequestItem {
  id: string;
  request_id: string;
  item_description: string;
  quantity: number;
  notes?: string | null;
}

export interface OfficialRequest {
  id: string;
  request_number: string;
  request_date: number;
  submitted_to_employee_id: string;
  request_type: OfficialRequestType;
  status: OfficialRequestStatus;
  status_notes?: string | null;
  general_notes?: string | null;
  created_at: number;
  updated_at: number;
  lines?: OfficialRequestItem[];
}

export type MasterItemType = 'قطع غيار' | 'برمجيات' | 'أجهزة';

export interface ItemCatalog {
  id: string;
  name: string;
  item_type: MasterItemType;
  notes?: string | null;
  is_active: boolean;
  created_at: number;
  updated_at: number;
}
