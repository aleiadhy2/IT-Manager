/**
 * Local Database Engine & Repositories
 * Offline-first architecture conforming to Section 5, 6, 8, 9, 10 of plan.md
 */

import { db as firestoreDb } from '../firebaseConfig';
import firebaseConfig from '../../firebase-applet-config.json';
import { doc, setDoc, collection, getDocs } from 'firebase/firestore';
import {
  Asset,
  AssetFieldDefinition,
  AssetFieldOption,
  AssetType,
  AuditLog,
  Employee,
  InAppNotification,
  InventoryBalance,
  InventoryCategory,
  InventoryItem,
  InventoryStockLocation,
  InventorySupplyInvoice,
  InventorySupplyInvoiceItem,
  InvoiceStatus,
  InventoryTransaction,
  ItemCatalog,
  JobPosition,
  MaintenanceTicket,
  MasterItemType,
  OfficialRequest,
  OfficialRequestItem,
  OrganizationalUnit,
  SoftwareLicense,
  SyncQueueItem,
  SyncStatus,
  TicketPartRequest,
  TicketStatus,
  TicketStatusHistory,
  TransactionType,
  User,
  UserRole,
} from '../types';
import {
  INITIAL_ASSETS,
  INITIAL_ASSET_TYPES,
  INITIAL_BALANCES,
  INITIAL_EMPLOYEES,
  INITIAL_FIELD_DEFINITIONS,
  INITIAL_FIELD_OPTIONS,
  INITIAL_INVENTORY_CATEGORIES,
  INITIAL_INVENTORY_ITEMS,
  INITIAL_JOB_POSITIONS,
  INITIAL_LICENSES,
  INITIAL_LOCATIONS,
  INITIAL_ORG_UNITS,
  INITIAL_TICKETS,
  INITIAL_USERS,
} from './seedData';

const STORAGE_KEY_PREFIX = 'it_support_';

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export class LocalDatabase {
  private static instance: LocalDatabase;
  private listeners: Set<() => void> = new Set();

  private orgUnits: OrganizationalUnit[] = [];
  private jobPositions: JobPosition[] = [];
  private employees: Employee[] = [];
  private users: User[] = [];
  private assetTypes: AssetType[] = [];
  private fieldDefinitions: AssetFieldDefinition[] = [];
  private fieldOptions: AssetFieldOption[] = [];
  private assets: Asset[] = [];
  private inventoryCategories: InventoryCategory[] = [];
  private inventoryItems: InventoryItem[] = [];
  private stockLocations: InventoryStockLocation[] = [];
  private inventoryBalances: InventoryBalance[] = [];
  private inventoryTransactions: InventoryTransaction[] = [];
  private softwareLicenses: SoftwareLicense[] = [];
  private supplyInvoices: InventorySupplyInvoice[] = [];
  private officialRequests: OfficialRequest[] = [];
  private itemCatalogs: ItemCatalog[] = [];
  private tickets: MaintenanceTicket[] = [];
  private ticketHistories: TicketStatusHistory[] = [];
  private ticketPartRequests: TicketPartRequest[] = [];
  private syncQueue: SyncQueueItem[] = [];
  private auditLogs: AuditLog[] = [];
  private notifications: InAppNotification[] = [];
  private metadata: Record<string, string> = {};

  private currentUser: (User & { employee?: Employee }) | null = null;
  private forceOffline: boolean = false;

  public setNetworkSimulatedOffline(offline: boolean): void {
    this.forceOffline = offline;
    this.notify();
  }

  public isSimulatedOffline(): boolean {
    return this.forceOffline;
  }

  public isOnline(): boolean {
    if (this.forceOffline) return false;
    if (typeof navigator !== 'undefined' && 'onLine' in navigator) {
      return navigator.onLine;
    }
    return true;
  }

  public checkOnlineStatus(operationNameAr?: string): boolean {
    const isOnlineNow = this.isOnline();

    if (!isOnlineNow) {
      const message = `عفواً، لا يوجد اتصال بالإنترنت (Offline). عملية "${operationNameAr || 'تحديث البيانات'}" تتطلب وضع Online فقط ولا يمكن إجراؤها حالياً. العمليات المتاحة دون اتصال هي: إضافة أصول جديدة وإضافة موظفين جدد فقط.`;
      if (typeof window !== 'undefined' && window.alert) {
        window.alert(message);
      }
      return false;
    }
    return true;
  }

  public assertOnline(operationNameAr: string): void {
    if (!this.checkOnlineStatus(operationNameAr)) {
      throw new Error(
        `عملية "${operationNameAr}" تتطلب اتصالاً بالإنترنت (وضع Online). العمليات المسموح بها دون اتصال هي: إضافة أصول جديدة وإضافة موظفين جدد فقط.`
      );
    }
  }

  public logout(): void {
    this.currentUser = null;
    this.notify();
  }

  private constructor() {
    this.loadFromStorage();
  }

  public static getInstance(): LocalDatabase {
    if (!LocalDatabase.instance) {
      LocalDatabase.instance = new LocalDatabase();
    }
    return LocalDatabase.instance;
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    this.saveToStorage();
    this.listeners.forEach((l) => l());
  }

  private loadFromStorage() {
    try {
      const getStored = <T>(key: string, fallback: T): T => {
        const item = localStorage.getItem(STORAGE_KEY_PREFIX + key);
        if (!item) return fallback;
        try {
          return JSON.parse(item);
        } catch {
          return fallback;
        }
      };

      this.orgUnits = getStored('org_units', INITIAL_ORG_UNITS);
      this.jobPositions = getStored('job_positions', INITIAL_JOB_POSITIONS);
      this.employees = getStored('employees', INITIAL_EMPLOYEES);
      this.users = getStored('users', INITIAL_USERS);
      this.assetTypes = getStored('asset_types', INITIAL_ASSET_TYPES);
      this.fieldDefinitions = getStored('field_definitions', INITIAL_FIELD_DEFINITIONS);
      this.fieldOptions = getStored('field_options', INITIAL_FIELD_OPTIONS);
      this.assets = getStored('assets', INITIAL_ASSETS);
      this.inventoryCategories = getStored('inv_categories', INITIAL_INVENTORY_CATEGORIES);
      this.inventoryItems = getStored('inv_items', INITIAL_INVENTORY_ITEMS);
      this.stockLocations = getStored('stock_locations', INITIAL_LOCATIONS);
      this.inventoryBalances = getStored('inv_balances', INITIAL_BALANCES);
      this.inventoryTransactions = getStored('inv_transactions', []);
      this.softwareLicenses = getStored('software_licenses', INITIAL_LICENSES);
      this.supplyInvoices = getStored('supply_invoices', []);
      this.officialRequests = getStored('official_requests', []);
      this.itemCatalogs = getStored('item_catalogs', [
        { id: 'cat-item-1', name: 'ذاكرة وصول عشوائي RAM 16GB', item_type: 'قطع غيار', notes: 'أصلية ومتوافقة مع أجهزة الخوادم', is_active: true, created_at: Date.now(), updated_at: Date.now() },
        { id: 'cat-item-2', name: 'قرص تخزين SSD 1TB NVMe', item_type: 'قطع غيار', notes: 'سرعة عالية للقراءة والكتابة', is_active: true, created_at: Date.now(), updated_at: Date.now() },
        { id: 'cat-item-3', name: 'ترخيص نظام تشغيل Windows 11 Pro', item_type: 'برمجيات', notes: 'رخصة مؤسسية سنوية', is_active: true, created_at: Date.now(), updated_at: Date.now() },
        { id: 'cat-item-4', name: 'جهاز حاسوب محمول Dell Latitude', item_type: 'أجهزة', notes: 'جهاز للمهندسين والموظفين', is_active: true, created_at: Date.now(), updated_at: Date.now() },
      ]);
      this.tickets = getStored('tickets', INITIAL_TICKETS);
      this.ticketHistories = getStored('ticket_histories', []);
      this.ticketPartRequests = getStored('ticket_parts', []);
      this.syncQueue = getStored('sync_queue', []);
      this.auditLogs = getStored('audit_logs', []);
      this.notifications = getStored('notifications', []);
      this.metadata = getStored('metadata', {
        last_sync_at: new Date().toISOString(),
        device_id: 'dev-client-101',
      });

      // Purge any residual dummy records from previous runs to strictly honor: "لا تقم باضافة اي بيانات تجريبية"
      const hasDummyData =
        this.employees.some((e) => e.id.startsWith('emp-00')) ||
        this.tickets.some((t) => t.id.startsWith('tkt-00')) ||
        this.assets.some((a) => a.id.startsWith('ast-00')) ||
        this.inventoryItems.some((i) => i.id.startsWith('item-00')) ||
        this.orgUnits.some((u) => u.id.startsWith('ou-00'));

      if (hasDummyData) {
        this.employees = [];
        this.users = [];
        this.orgUnits = [];
        this.jobPositions = [];
        this.assets = [];
        this.inventoryItems = [];
        this.inventoryBalances = [];
        this.inventoryTransactions = [];
        this.softwareLicenses = [];
        this.tickets = [];
        this.ticketHistories = [];
        this.ticketPartRequests = [];
        this.syncQueue = [];
        this.saveToStorage();
      }

      // Default active user is System Admin with clean session
      const defaultAdminUser: User = {
        id: 'usr-admin-system',
        employee_id: 'emp-admin-system',
        role: 'system_admin',
        otp_code: '1234',
        otp_used: true,
        is_first_login: false,
        password: 'admin',
        allow_app_login: true,
        failed_attempts: 0,
        locked_until: null,
        must_change_pwd: false,
        created_at: Date.now(),
        updated_at: Date.now(),
        server_version: 1,
        is_deleted: false,
      };

      const defaultAdminEmp: Employee = {
        id: 'emp-admin-system',
        full_name: 'مدير النظام (المشرف العام)',
        phone_number: '',
        employee_code: 'ADMIN-01',
        organizational_unit_id: '',
        job_position_id: '',
        allow_app_login: true,
        is_active: true,
        created_at: Date.now(),
        updated_at: Date.now(),
        server_version: 1,
        is_deleted: false,
      };

      // Ensure all employees and users have valid login flags and OTP defaults
      this.employees.forEach((e) => {
        if (e.phone_number === '+966500000000') {
          e.phone_number = '';
        }
        if (e.allow_app_login === undefined) {
          e.allow_app_login = true;
        }
      });

      this.users.forEach((u) => {
        if (u.allow_app_login === undefined) {
          u.allow_app_login = true;
        }
        if (u.is_first_login === undefined) {
          u.is_first_login = u.must_change_pwd ?? (!u.password);
        }
        if (!u.otp_code && u.setup_code_hash) {
          u.otp_code = u.setup_code_hash;
        }
      });

      // Normalize all stored tickets to strip any accidentally persisted UI fields
      // and ensure assigned_technician_id matches assigned_technician_ids[0]
      this.tickets = this.tickets.map((t) => this.normalizeTicketRecord(t));

      const initialUser = this.users.find((u) => !u.is_deleted) || defaultAdminUser;
      const initialEmp = this.employees.find((e) => e.id === initialUser.employee_id) || defaultAdminEmp;
      this.currentUser = { ...initialUser, employee: initialEmp };

      // Automatically purge unlinked duplicate employee records on database initialization
      this.hardDeleteUnlinkedDuplicateEmployees();
    } catch (e) {
      console.error('Error loading local storage database', e);
    }
  }

  private saveToStorage() {
    try {
      const setStored = (key: string, data: any) => {
        localStorage.setItem(STORAGE_KEY_PREFIX + key, JSON.stringify(data));
      };
      setStored('org_units', this.orgUnits);
      setStored('job_positions', this.jobPositions);
      setStored('employees', this.employees);
      setStored('users', this.users);
      setStored('asset_types', this.assetTypes);
      setStored('field_definitions', this.fieldDefinitions);
      setStored('field_options', this.fieldOptions);
      setStored('assets', this.assets);
      setStored('inv_categories', this.inventoryCategories);
      setStored('inv_items', this.inventoryItems);
      setStored('stock_locations', this.stockLocations);
      setStored('inv_balances', this.inventoryBalances);
      setStored('inv_transactions', this.inventoryTransactions);
      setStored('software_licenses', this.softwareLicenses);
      setStored('supply_invoices', this.supplyInvoices);
      setStored('official_requests', this.officialRequests);
      setStored('item_catalogs', this.itemCatalogs);
      setStored('tickets', this.tickets);
      setStored('ticket_histories', this.ticketHistories);
      setStored('ticket_parts', this.ticketPartRequests);
      setStored('sync_queue', this.syncQueue);
      setStored('audit_logs', this.auditLogs);
      setStored('notifications', this.notifications);
      setStored('metadata', this.metadata);
    } catch (e) {
      console.warn('Storage limit or error', e);
    }
  }

  // --- Auth & User State ---
  public getCurrentUser(): (User & { employee?: Employee }) | null {
    return this.currentUser;
  }

  public setCurrentUserRole(role: UserRole) {
    const targetUser = this.users.find((u) => u.role === role && !u.is_deleted);
    if (targetUser) {
      const emp = this.employees.find((e) => e.id === targetUser.employee_id);
      this.currentUser = { ...targetUser, employee: emp };
    } else {
      const roleTitles: Record<UserRole, string> = {
        system_admin: 'مدير النظام (المشرف العام)',
        network_engineer: 'مهندس شبكات',
        support_engineer: 'مهندس دعم فني',
        specialist_employee: 'أخصائي مستفيد',
        approval_authority: 'سلطة الاعتماد والموافقة',
      };
      const empId = `emp-role-${role}`;
      let emp = this.employees.find((e) => e.id === empId);
      if (!emp) {
        emp = {
          id: empId,
          full_name: roleTitles[role] || 'مستخدم النظام',
          phone_number: '',
          employee_code: role.toUpperCase().slice(0, 8),
          organizational_unit_id: '',
          job_position_id: '',
          is_active: true,
          created_at: Date.now(),
          updated_at: Date.now(),
          server_version: 1,
          is_deleted: false,
        };
      }
      this.currentUser = {
        id: `usr-role-${role}`,
        employee_id: emp.id,
        role: role,
        failed_attempts: 0,
        locked_until: null,
        must_change_pwd: false,
        created_at: Date.now(),
        updated_at: Date.now(),
        server_version: 1,
        is_deleted: false,
        employee: emp,
      };
    }
    this.notify();
  }

  public setCurrentUserExplicit(user: User, employee?: Employee) {
    this.currentUser = { ...user, employee };
    this.notify();
  }

  public updateUserPassword(userId: string, newPasswordHash: string) {
    const usr = this.users.find((u) => u.id === userId);
    if (usr) {
      usr.password = newPasswordHash;
      usr.setup_code_hash = newPasswordHash;
      usr.must_change_pwd = false;
      usr.updated_at = Date.now();
      if (this.currentUser?.id === userId) {
        this.currentUser.password = newPasswordHash;
        this.currentUser.setup_code_hash = newPasswordHash;
        this.currentUser.must_change_pwd = false;
      }
      this.saveToStorage();
      this.notify();
    }
  }

  public setUserPasswordAndCompleteFirstLogin(userId: string, newPasswordPlain: string): boolean {
    const usr = this.users.find((u) => u.id === userId || u.employee_id === userId);
    if (!usr) return false;

    usr.password = newPasswordPlain;
    usr.setup_code_hash = newPasswordPlain;
    usr.is_first_login = false;
    usr.otp_used = true;
    usr.must_change_pwd = false;
    usr.updated_at = Date.now();

    if (this.currentUser && (this.currentUser.id === usr.id || this.currentUser.employee_id === usr.employee_id)) {
      this.currentUser = {
        ...this.currentUser,
        password: newPasswordPlain,
        setup_code_hash: newPasswordPlain,
        is_first_login: false,
        otp_used: true,
        must_change_pwd: false,
      };
    }

    this.logAudit('COMPLETE_FIRST_LOGIN_PWD', 'users', usr.id, null, { is_first_login: false, otp_used: true });
    this.saveToStorage();
    this.notify();
    return true;
  }

  public getUsers(): User[] {
    return this.users.filter((u) => !u.is_deleted);
  }

  public getInventoryBalances(): InventoryBalance[] {
    return this.inventoryBalances;
  }

  public getSoftwareLicenses(): SoftwareLicense[] {
    return this.softwareLicenses.filter((s) => !s.is_deleted);
  }

  public loginWithPhoneAndCode(phone: string, code: string): { success: boolean; message: string; user?: User } {
    const emp = this.employees.find((e) => e.phone_number.trim() === phone.trim() && !e.is_deleted);
    if (!emp) {
      return { success: false, message: 'رقم الهاتف غير مسجل في النظام' };
    }
    const usr = this.users.find((u) => u.employee_id === emp.id && !u.is_deleted);
    if (!usr) {
      return { success: false, message: 'لا يوجد حساب مستخدم مرتبط بهذا الموظف' };
    }
    
    // Strict verification
    if (usr.setup_code_hash === code) {
      this.currentUser = { ...usr, employee: emp };
      this.notify();
      return { success: true, message: 'تم تسجيل الدخول بنجاح', user: usr };
    }
    return { success: false, message: 'رمز الدخول غير صحيح' };
  }

  // --- Audit Logging & Sync Queue Helpers ---
  private logAudit(action: string, entity_type: string, entity_id: string, before?: any, after?: any) {
    const log: AuditLog = {
      id: generateUUID(),
      actor_user_id: this.currentUser?.id || null,
      action,
      entity_type,
      entity_id,
      before_json: before ? JSON.stringify(before) : null,
      after_json: after ? JSON.stringify(after) : null,
      created_at: Date.now(),
    };
    this.auditLogs.unshift(log);
    if (this.auditLogs.length > 500) this.auditLogs.pop();
  }

  private stripUndefinedDeep<T>(value: T): T {
    if (Array.isArray(value)) {
      return value
        .filter((v) => v !== undefined)
        .map((v) => this.stripUndefinedDeep(v)) as unknown as T;
    }
    if (value && typeof value === 'object') {
      const cleaned: Record<string, any> = {};
      for (const [k, v] of Object.entries(value as Record<string, any>)) {
        if (v !== undefined) {
          cleaned[k] = this.stripUndefinedDeep(v);
        }
      }
      return cleaned as T;
    }
    return value;
  }

  private normalizeTicketRecord(raw: any): MaintenanceTicket {
    const cleaned = { ...raw };
    delete cleaned.requester;
    delete cleaned.technician;
    delete cleaned.technicians;
    delete cleaned.asset;
    delete cleaned.partRequests;

    let techIds: string[];
    if (Array.isArray(cleaned.assigned_technician_ids)) {
      techIds = [];
      cleaned.assigned_technician_ids.forEach((id: any) => {
        if (typeof id === 'string') {
          const trimmed = id.trim();
          if (trimmed && !techIds.includes(trimmed)) {
            techIds.push(trimmed);
          }
        }
      });
    } else {
      techIds =
        typeof cleaned.assigned_technician_id === 'string' && cleaned.assigned_technician_id.trim()
          ? [cleaned.assigned_technician_id.trim()]
          : [];
    }

    cleaned.assigned_technician_ids = techIds;
    cleaned.assigned_technician_id = techIds[0] || null;
    return this.stripUndefinedDeep(cleaned) as MaintenanceTicket;
  }

  private enqueueSync(entity_type: string, entity_id: string, operation_type: 'create' | 'update' | 'soft_delete', payload: any, base_version: number = 0) {
    const currentUserId = this.currentUser?.id || this.currentUser?.employee_id || 'system_admin';
    const cleanPayload =
      entity_type === 'maintenance_tickets' && operation_type !== 'soft_delete'
        ? this.normalizeTicketRecord(payload)
        : this.stripUndefinedDeep(payload);
    const item: SyncQueueItem = {
      id: generateUUID(),
      entity_type,
      entity_id,
      operation_type,
      payload_json: JSON.stringify(cleanPayload),
      idempotency_key: `${entity_type}_${entity_id}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      base_server_version: base_version,
      status: 'pending',
      attempt_count: 0,
      last_attempt_at: null,
      last_error: null,
      created_at_local: Date.now(),
      user_id: currentUserId,
    };
    this.syncQueue.unshift(item);
  }

  // --- Organizational Units ---
  public getOrgUnits(): OrganizationalUnit[] {
    return this.orgUnits.filter((u) => !u.is_deleted);
  }

  public saveOrgUnit(unit: Partial<OrganizationalUnit>): OrganizationalUnit {
    this.assertOnline('إدارة الوحدات التنظيمية');
    const isNew = !unit.id;
    const now = Date.now();
    let saved: OrganizationalUnit;

    if (isNew) {
      saved = {
        id: generateUUID(),
        name: unit.name || 'وحدة جديدة',
        parent_unit_id: unit.parent_unit_id || null,
        unit_type: unit.unit_type || 'department',
        notes: unit.notes || null,
        is_active: unit.is_active ?? true,
        created_at: now,
        updated_at: now,
        server_version: 0, // local pending
        is_deleted: false,
      };
      this.orgUnits.push(saved);
      this.logAudit('CREATE', 'organizational_units', saved.id, null, saved);
      this.enqueueSync('organizational_units', saved.id, 'create', saved, 0);
    } else {
      const idx = this.orgUnits.findIndex((u) => u.id === unit.id);
      if (idx === -1) throw new Error('Unit not found');
      const old = this.orgUnits[idx];
      saved = {
        ...old,
        ...unit,
        updated_at: now,
      };
      this.orgUnits[idx] = saved;
      this.logAudit('UPDATE', 'organizational_units', saved.id, old, saved);
      this.enqueueSync('organizational_units', saved.id, 'update', saved, old.server_version);
    }
    this.notify();
    return saved;
  }

  public deleteOrgUnit(id: string): boolean {
    this.assertOnline('حذف الوحدة التنظيمية');
    const idx = this.orgUnits.findIndex((u) => u.id === id);
    if (idx === -1) return false;
    // Foreign key check: Check child units and employees
    const hasChildren = this.orgUnits.some((u) => u.parent_unit_id === id && !u.is_deleted);
    if (hasChildren) throw new Error('لا يمكن حذف الوحدة لأنها تحتوي على وحدات فرعية تابعة لها');
    const hasEmployees = this.employees.some((e) => e.organizational_unit_id === id && !e.is_deleted);
    if (hasEmployees) throw new Error('لا يمكن حذف الوحدة لأنها مرتبطة بموظفين حاليين');

    const old = this.orgUnits[idx];
    this.orgUnits[idx] = { ...old, is_deleted: true, updated_at: Date.now() };
    this.logAudit('DELETE', 'organizational_units', id, old, { is_deleted: true });
    this.enqueueSync('organizational_units', id, 'soft_delete', { id }, old.server_version);
    this.notify();
    return true;
  }

  // --- Job Positions ---
  public getJobPositions(): JobPosition[] {
    return this.jobPositions.filter((j) => !j.is_deleted);
  }

  public saveJobPosition(pos: Partial<JobPosition>): JobPosition {
    this.assertOnline('إدارة المسميات الوظيفية');
    const isNew = !pos.id;
    const now = Date.now();
    let saved: JobPosition;

    if (isNew) {
      saved = {
        id: generateUUID(),
        name: pos.name || 'مسمى وظيفي جديد',
        job_type: pos.job_type || 'technical',
        is_department_specific: pos.is_department_specific ?? false,
        organizational_unit_id: pos.organizational_unit_id || null,
        notes: pos.notes || null,
        is_active: pos.is_active ?? true,
        created_at: now,
        updated_at: now,
        server_version: 0,
        is_deleted: false,
      };
      this.jobPositions.push(saved);
      this.logAudit('CREATE', 'job_positions', saved.id, null, saved);
      this.enqueueSync('job_positions', saved.id, 'create', saved, 0);
    } else {
      const idx = this.jobPositions.findIndex((j) => j.id === pos.id);
      if (idx === -1) throw new Error('Job Position not found');
      const old = this.jobPositions[idx];
      saved = { ...old, ...pos, updated_at: now };
      this.jobPositions[idx] = saved;
      this.logAudit('UPDATE', 'job_positions', saved.id, old, saved);
      this.enqueueSync('job_positions', saved.id, 'update', saved, old.server_version);
    }
    this.notify();
    return saved;
  }

  public deleteJobPosition(id: string): boolean {
    this.assertOnline('حذف المسمى الوظيفي');
    const idx = this.jobPositions.findIndex((j) => j.id === id);
    if (idx === -1) return false;
    const hasEmployees = this.employees.some((e) => e.job_position_id === id && !e.is_deleted);
    if (hasEmployees) throw new Error('لا يمكن حذف المسمى الوظيفي لأنه مرتبط بموظفين حاليين');
    const old = this.jobPositions[idx];
    this.jobPositions[idx] = { ...old, is_deleted: true, updated_at: Date.now() };
    this.logAudit('DELETE', 'job_positions', id, old, { is_deleted: true });
    this.enqueueSync('job_positions', id, 'soft_delete', { id }, old.server_version);
    this.notify();
    return true;
  }

  // --- Employees ---
  public getEmployees(): (Employee & { unit?: OrganizationalUnit; position?: JobPosition; user?: User })[] {
    const activeEmps = this.employees.filter((e) => !e.is_deleted);
    const uniqueMap = new Map<string, Employee>();

    activeEmps.forEach((e) => {
      const cleanPhone = e.phone_number?.trim();
      const cleanCode = e.employee_code?.trim().toUpperCase();
      const cleanName = e.full_name?.trim();

      let key = e.id;
      if (cleanPhone && cleanPhone !== '+966500000000' && cleanPhone !== '+96650000000') {
        key = `phone_${cleanPhone}`;
      } else if (cleanCode) {
        key = `code_${cleanCode}`;
      } else if (cleanName) {
        key = `name_${cleanName}`;
      }

      const existing = uniqueMap.get(key);
      if (!existing || (e.updated_at || 0) > (existing.updated_at || 0)) {
        uniqueMap.set(key, e);
      }
    });

    const deduplicated = Array.from(uniqueMap.values());

    return deduplicated.map((e) => ({
      ...e,
      unit: this.orgUnits.find((u) => u.id === e.organizational_unit_id && !u.is_deleted),
      position: this.jobPositions.find((p) => p.id === e.job_position_id && !p.is_deleted),
      user: this.users.find((u) => (u.employee_id === e.id || u.id === e.id) && !u.is_deleted),
    }));
  }

  public saveEmployee(
    emp: Partial<Employee>,
    assignedRole: UserRole = 'specialist_employee',
    permissions?: { can_create_assets?: boolean; can_edit_existing_assets?: boolean; allow_app_login?: boolean }
  ): { employee: Employee; user: User; setupCode: string } {
    const now = Date.now();
    const setupCode = Math.floor(1000 + Math.random() * 9000).toString(); // 4 digits OTP setup code
    const allowLogin = permissions?.allow_app_login ?? (emp.allow_app_login ?? true);

    // Prevent duplicate records: check if an existing active employee matches code, phone, or name
    let targetEmpId = emp.id;
    if (!targetEmpId) {
      const cleanPhone = emp.phone_number?.trim();
      const cleanCode = emp.employee_code?.trim().toUpperCase();
      const cleanName = emp.full_name?.trim();

      const existingDuplicate = this.employees.find(
        (e) =>
          !e.is_deleted &&
          ((cleanPhone && e.phone_number?.trim() === cleanPhone && cleanPhone !== '+966500000000') ||
            (cleanCode && e.employee_code?.trim().toUpperCase() === cleanCode) ||
            (cleanName && e.full_name?.trim() === cleanName))
      );

      if (existingDuplicate) {
        targetEmpId = existingDuplicate.id;
      }
    }

    const isNew = !targetEmpId;
    if (!isNew) {
      // Modifying existing employees is strictly ONLINE
      this.assertOnline('تعديل بيانات الموظف');
    }

    let savedEmp: Employee;
    let savedUser: User;
    const finalEmpId = targetEmpId || generateUUID();

    if (isNew) {
      savedEmp = {
        id: finalEmpId,
        full_name: emp.full_name || '',
        phone_number: emp.phone_number || '',
        employee_code: emp.employee_code || `EMP-${Math.floor(1000 + Math.random() * 9000)}`,
        organizational_unit_id: emp.organizational_unit_id || this.orgUnits[0]?.id || '',
        job_position_id: emp.job_position_id || this.jobPositions[0]?.id || '',
        notes: emp.notes || null,
        allow_app_login: allowLogin,
        is_active: emp.is_active ?? true,
        created_at: now,
        updated_at: now,
        server_version: 0,
        is_deleted: false,
      };
      this.employees.push(savedEmp);

      // Automated User provisioning with OTP and first login requirement
      savedUser = {
        id: finalEmpId,
        employee_id: finalEmpId,
        role: assignedRole,
        can_create_assets: permissions?.can_create_assets ?? false,
        can_edit_existing_assets: permissions?.can_edit_existing_assets ?? false,
        otp_code: setupCode,
        otp_used: false,
        is_first_login: true,
        password: null,
        allow_app_login: allowLogin,
        setup_code_hash: setupCode,
        setup_expires_at: now + 86400000, // 24 hours
        failed_attempts: 0,
        locked_until: null,
        must_change_pwd: true,
        created_at: now,
        updated_at: now,
        server_version: 0,
        is_deleted: false,
      };
      this.users.push(savedUser);

      this.logAudit('CREATE', 'employees', savedEmp.id, null, savedEmp);
      this.logAudit('CREATE', 'users', savedUser.id, null, { ...savedUser, setup_code: '***' });
      this.enqueueSync('employees', savedEmp.id, 'create', savedEmp, 0);
      this.enqueueSync('users', savedUser.id, 'create', savedUser, 0);
    } else {
      const idx = this.employees.findIndex((e) => e.id === finalEmpId);
      if (idx === -1) throw new Error('الموظف غير موجود بالنظام');
      const old = this.employees[idx];
      const updatedAllowLogin = permissions?.allow_app_login !== undefined
        ? permissions.allow_app_login
        : (emp.allow_app_login !== undefined ? emp.allow_app_login : (old.allow_app_login ?? true));

      savedEmp = { ...old, ...emp, id: old.id, allow_app_login: updatedAllowLogin, updated_at: now, is_deleted: false };
      this.employees[idx] = savedEmp;

      const userIdx = this.users.findIndex((u) => u.employee_id === finalEmpId || u.id === finalEmpId);
      if (userIdx !== -1) {
        this.users[userIdx].role = assignedRole;
        this.users[userIdx].allow_app_login = updatedAllowLogin;
        this.users[userIdx].is_deleted = false;
        if (permissions !== undefined) {
          this.users[userIdx].can_create_assets = permissions.can_create_assets ?? false;
          this.users[userIdx].can_edit_existing_assets = permissions.can_edit_existing_assets ?? false;
        }
        if (this.users[userIdx].is_first_login === undefined) {
          this.users[userIdx].is_first_login = !this.users[userIdx].password;
        }
        if (!this.users[userIdx].otp_code && this.users[userIdx].setup_code_hash) {
          this.users[userIdx].otp_code = this.users[userIdx].setup_code_hash;
        }
        this.users[userIdx].updated_at = now;
        savedUser = this.users[userIdx];
      } else {
        savedUser = {
          id: finalEmpId,
          employee_id: finalEmpId,
          role: assignedRole,
          can_create_assets: permissions?.can_create_assets ?? false,
          can_edit_existing_assets: permissions?.can_edit_existing_assets ?? false,
          otp_code: setupCode,
          otp_used: false,
          is_first_login: true,
          password: null,
          allow_app_login: updatedAllowLogin,
          setup_code_hash: setupCode,
          failed_attempts: 0,
          locked_until: null,
          must_change_pwd: true,
          created_at: now,
          updated_at: now,
          server_version: 0,
          is_deleted: false,
        };
        this.users.push(savedUser);
      }

      // If the modified employee is the current logged-in user, keep currentUser state synced
      if (this.currentUser && (this.currentUser.employee_id === finalEmpId || this.currentUser.id === savedUser.id)) {
        this.currentUser = { ...this.currentUser, ...savedUser, employee: savedEmp };
      }

      this.logAudit('UPDATE', 'employees', savedEmp.id, old, savedEmp);
      this.enqueueSync('employees', savedEmp.id, 'update', savedEmp, old.server_version);
    }
    this.saveToStorage();
    this.notify();
    return { employee: savedEmp, user: savedUser, setupCode };
  }

  public resetEmployeePin(id: string): string {
    this.assertOnline('إعادة تعيين رمز الدخول للموظف');
    const user = this.users.find((u) => u.employee_id === id || u.id === id);
    if (!user) throw new Error('مستخدم غير موجود');
    const newPin = Math.floor(1000 + Math.random() * 9000).toString();
    user.otp_code = newPin;
    user.setup_code_hash = newPin;
    user.otp_used = false;
    user.is_first_login = true;
    user.password = null;
    user.must_change_pwd = true;
    user.updated_at = Date.now();
    this.saveToStorage();
    this.notify();
    return newPin;
  }

  public getEmployeeDeletionBlockReason(id: string): string | null {
    const primaryEmp = this.employees.find((e) => e.id === id && !e.is_deleted);
    if (!primaryEmp) return null;

    const targetPhone = primaryEmp.phone_number?.trim();
    const targetCode = primaryEmp.employee_code?.trim().toUpperCase();
    const targetName = primaryEmp.full_name?.trim();

    const matchedEmpIds = new Set<string>([id]);
    this.employees.forEach((e) => {
      if (e.is_deleted) return;
      const isMatch =
        e.id === id ||
        (targetPhone && e.phone_number?.trim() === targetPhone && targetPhone !== '+966500000000') ||
        (targetCode && e.employee_code?.trim().toUpperCase() === targetCode) ||
        (targetName && e.full_name?.trim() === targetName);
      if (isMatch) matchedEmpIds.add(e.id);
    });

    const matchedActorIds = new Set<string>(matchedEmpIds);
    this.users.forEach((u) => {
      if (matchedEmpIds.has(u.employee_id) || matchedEmpIds.has(u.id)) {
        matchedActorIds.add(u.id);
      }
    });

    if (
      this.currentUser &&
      (matchedEmpIds.has(this.currentUser.employee_id) || matchedActorIds.has(this.currentUser.id))
    ) {
      return `لا يمكن حذف الموظف "${primaryEmp.full_name}" لأنه الحساب المسجل دخوله حالياً للنظام.`;
    }

    const assetsCount = this.assets.filter(
      (a) => !a.is_deleted && a.assigned_employee_id && matchedEmpIds.has(a.assigned_employee_id)
    ).length;

    const ticketsCount = this.tickets.filter(
      (t) =>
        !t.is_deleted &&
        (matchedEmpIds.has(t.requester_employee_id) ||
          (t.assigned_technician_id && matchedEmpIds.has(t.assigned_technician_id)) ||
          (Array.isArray(t.assigned_technician_ids) &&
            t.assigned_technician_ids.some((tid) => matchedEmpIds.has(tid))))
    ).length;

    const invoicesCount = this.supplyInvoices.filter(
      (inv) => matchedEmpIds.has(inv.responsible_employee_id)
    ).length;

    const officialRequestsCount = this.officialRequests.filter(
      (req) => matchedEmpIds.has(req.submitted_to_employee_id)
    ).length;

    const partRequestsCount = this.ticketPartRequests.filter(
      (pr) =>
        matchedActorIds.has(pr.requested_by) ||
        (pr.reviewed_by ? matchedActorIds.has(pr.reviewed_by) : false)
    ).length;

    const transactionsCount = this.inventoryTransactions.filter(
      (tx) => matchedActorIds.has(tx.created_by)
    ).length;

    const reasons: string[] = [];
    if (assetsCount > 0) reasons.push(`${assetsCount} أصل في العهدة`);
    if (ticketsCount > 0) reasons.push(`${ticketsCount} تذكرة صيانة`);
    if (invoicesCount > 0) reasons.push(`${invoicesCount} فاتورة توريد`);
    if (officialRequestsCount > 0) reasons.push(`${officialRequestsCount} طلب رسمي`);
    if (partRequestsCount > 0) reasons.push(`${partRequestsCount} طلب قطع غيار`);
    if (transactionsCount > 0) reasons.push(`${transactionsCount} حركة مخزنية`);

    if (reasons.length > 0) {
      return `لا يمكن حذف الموظف "${primaryEmp.full_name}" لأنه مرتبط بسجلات أخرى (${reasons.join('، ')}). يرجى نقل العهد أو إلغاء الارتباط بهذه السجلات أولاً.`;
    }

    return null;
  }

  public deleteEmployee(id: string): boolean {
    this.assertOnline('حذف الموظف');
    const primaryEmp = this.employees.find((e) => e.id === id);
    if (!primaryEmp) return false;

    const blockReason = this.getEmployeeDeletionBlockReason(id);
    if (blockReason) {
      throw new Error(blockReason);
    }

    const targetPhone = primaryEmp.phone_number?.trim();
    const targetCode = primaryEmp.employee_code?.trim().toUpperCase();
    const targetName = primaryEmp.full_name?.trim();

    // Soft delete all employee records matching id, phone, code, or name to eliminate duplicates
    const empIdsToDelete = new Set<string>();
    this.employees.forEach((e) => {
      const isMatch =
        e.id === id ||
        (targetPhone && e.phone_number?.trim() === targetPhone && targetPhone !== '+966500000000') ||
        (targetCode && e.employee_code?.trim().toUpperCase() === targetCode) ||
        (targetName && e.full_name?.trim() === targetName);

      if (isMatch) {
        empIdsToDelete.add(e.id);
        const old = { ...e };
        e.is_deleted = true;
        e.updated_at = Date.now();
        this.logAudit('DELETE', 'employees', e.id, old, { is_deleted: true });
        this.enqueueSync('employees', e.id, 'soft_delete', { id: e.id }, e.server_version);
      }
    });

    // Soft delete all user accounts corresponding to these employee IDs
    this.users.forEach((u) => {
      if (empIdsToDelete.has(u.employee_id) || empIdsToDelete.has(u.id)) {
        const oldUser = { ...u };
        u.is_deleted = true;
        u.updated_at = Date.now();
        this.logAudit('DELETE', 'users', u.id, oldUser, { is_deleted: true });
        this.enqueueSync('users', u.id, 'soft_delete', { id: u.id }, u.server_version);
      }
    });

    this.saveToStorage();
    this.notify();
    return true;
  }

  /**
   * Hard deletes any duplicate employee record matching by name that is NOT linked to ANY existing ticket (or asset).
   * Permanently removes duplicate records from memory and local storage.
   */
  public hardDeleteUnlinkedDuplicateEmployees(): { removedEmployeesCount: number; removedUsersCount: number; details: string[] } {
    // 1. Identify all employee IDs referenced in tickets, assets, or ticket histories
    const linkedEmpIds = new Set<string>();

    this.tickets.forEach((t) => {
      if (t.requester_employee_id) linkedEmpIds.add(t.requester_employee_id);
      if (t.assigned_technician_id) linkedEmpIds.add(t.assigned_technician_id);
      if (Array.isArray(t.assigned_technician_ids)) {
        t.assigned_technician_ids.forEach((id) => {
          if (id) linkedEmpIds.add(id);
        });
      }
    });

    this.assets.forEach((a) => {
      if (a.assigned_employee_id) linkedEmpIds.add(a.assigned_employee_id);
    });

    this.ticketHistories.forEach((h) => {
      if (h.actor_user_id) {
        linkedEmpIds.add(h.actor_user_id);
        const u = this.users.find((usr) => usr.id === h.actor_user_id);
        if (u) linkedEmpIds.add(u.employee_id);
      }
    });

    this.ticketPartRequests.forEach((pr) => {
      if (pr.requested_by) {
        linkedEmpIds.add(pr.requested_by);
        const u = this.users.find((usr) => usr.id === pr.requested_by);
        if (u) linkedEmpIds.add(u.employee_id);
      }
      if (pr.reviewed_by) {
        linkedEmpIds.add(pr.reviewed_by);
        const u = this.users.find((usr) => usr.id === pr.reviewed_by);
        if (u) linkedEmpIds.add(u.employee_id);
      }
    });

    // 2. Group employees by normalized full_name
    const nameGroups = new Map<string, Employee[]>();
    this.employees.forEach((emp) => {
      const normName = emp.full_name?.trim().toLowerCase();
      if (!normName) return;
      if (!nameGroups.has(normName)) {
        nameGroups.set(normName, []);
      }
      nameGroups.get(normName)!.push(emp);
    });

    const empIdsToHardDelete = new Set<string>();
    const details: string[] = [];

    // 3. For each name group with > 1 employees, keep 1 primary and mark unlinked duplicates for HARD DELETE
    nameGroups.forEach((group) => {
      if (group.length <= 1) return; // No duplicates for this name

      // Sort group: linked employees first, active non-deleted first, then highest updated_at
      group.sort((a, b) => {
        const aLinked = linkedEmpIds.has(a.id);
        const bLinked = linkedEmpIds.has(b.id);
        if (aLinked !== bLinked) return aLinked ? -1 : 1;

        const aActive = !a.is_deleted;
        const bActive = !b.is_deleted;
        if (aActive !== bActive) return aActive ? -1 : 1;

        return (b.updated_at || 0) - (a.updated_at || 0);
      });

      // Keep primary record (group[0]). Inspect remaining duplicates:
      for (let i = 1; i < group.length; i++) {
        const candidate = group[i];
        const isLinkedToTicket = linkedEmpIds.has(candidate.id);
        if (!isLinkedToTicket) {
          empIdsToHardDelete.add(candidate.id);
          details.push(
            `تم الحذف النهائي للموظف المكرر: "${candidate.full_name}" (الكود: ${candidate.employee_code}, المعرف: ${candidate.id}) - غير مرتبط بأي تذكرة`
          );
        }
      }
    });

    if (empIdsToHardDelete.size === 0) {
      return {
        removedEmployeesCount: 0,
        removedUsersCount: 0,
        details: ['لم يتم العثور على أي سجلات موظفين مكررة غير مرتبطة بتذاكر.'],
      };
    }

    // 4. Hard Delete permanently from this.employees
    const oldEmpCount = this.employees.length;
    this.employees = this.employees.filter((e) => !empIdsToHardDelete.has(e.id));
    const removedEmployeesCount = oldEmpCount - this.employees.length;

    // Hard Delete corresponding user accounts
    const oldUsersCount = this.users.length;
    this.users = this.users.filter((u) => !empIdsToHardDelete.has(u.employee_id) && !empIdsToHardDelete.has(u.id));
    const removedUsersCount = oldUsersCount - this.users.length;

    this.saveToStorage();
    this.notify();

    return { removedEmployeesCount, removedUsersCount, details };
  }

  // --- Dynamic Asset Types & Form Engine ---
  public getAssetTypes(activeOnly: boolean = false): AssetType[] {
    return this.assetTypes.filter((t) => !t.is_deleted && (!activeOnly || t.is_active));
  }

  public saveAssetType(type: Partial<AssetType>): AssetType {
    this.assertOnline('إدارة نماذج الأصول');
    const isNew = !type.id;
    const now = Date.now();
    let saved: AssetType;

    if (isNew) {
      saved = {
        id: generateUUID(),
        code: (type.code || 'CUSTOM_' + Date.now()).toUpperCase().replace(/\s+/g, '_'),
        name_ar: type.name_ar || 'نوع أصل جديد',
        icon_key: type.icon_key || 'Server',
        sort_order: type.sort_order ?? this.assetTypes.length + 1,
        is_active: type.is_active ?? true,
        created_at: now,
        updated_at: now,
        server_version: 0,
        is_deleted: false,
      };
      this.assetTypes.push(saved);
      this.logAudit('CREATE', 'asset_types', saved.id, null, saved);
      this.enqueueSync('asset_types', saved.id, 'create', saved, 0);
    } else {
      const idx = this.assetTypes.findIndex((t) => t.id === type.id);
      if (idx === -1) throw new Error('Asset type not found');
      const old = this.assetTypes[idx];
      saved = { ...old, ...type, updated_at: now };
      this.assetTypes[idx] = saved;
      this.logAudit('UPDATE', 'asset_types', saved.id, old, saved);
      this.enqueueSync('asset_types', saved.id, 'update', saved, old.server_version);
    }
    this.notify();
    return saved;
  }

  public getFieldDefinitions(assetTypeId?: string): (AssetFieldDefinition & { options?: AssetFieldOption[] })[] {
    let list = this.fieldDefinitions.filter((f) => !f.is_deleted);
    if (assetTypeId) {
      list = list.filter((f) => f.asset_type_id === assetTypeId);
    }
    return list.map((field) => ({
      ...field,
      options: this.fieldOptions.filter((opt) => opt.field_definition_id === field.id && opt.is_active),
    }));
  }

  public saveFieldDefinition(field: Partial<AssetFieldDefinition>, options?: string[]): AssetFieldDefinition {
    this.assertOnline('إدارة حقول النماذج');
    const isNew = !field.id;
    const now = Date.now();
    let saved: AssetFieldDefinition;

    if (isNew) {
      saved = {
        id: generateUUID(),
        asset_type_id: field.asset_type_id!,
        field_key: field.field_key || 'field_' + Math.random().toString(36).substring(2, 6),
        label_ar: field.label_ar || 'حقل جديد',
        data_type: field.data_type || 'text',
        is_required: field.is_required ?? false,
        is_searchable: field.is_searchable ?? false,
        is_filterable: field.is_filterable ?? true,
        is_visible_in_list: field.is_visible_in_list ?? false,
        is_visible_in_details: field.is_visible_in_details ?? true,
        default_value: field.default_value || null,
        validation_json: field.validation_json || null,
        relation_target: field.relation_target || null,
        row_number: field.row_number ?? 1,
        condition_json: field.condition_json || null,
        sort_order: field.sort_order ?? 99,
        is_active: field.is_active ?? true,
        schema_version: 1,
        created_at: now,
        updated_at: now,
        server_version: 0,
        is_deleted: false,
      };
      this.fieldDefinitions.push(saved);
      this.logAudit('CREATE', 'asset_field_definitions', saved.id, null, saved);
      this.enqueueSync('asset_field_definitions', saved.id, 'create', saved, 0);

      // Save options if select field
      if (options && options.length > 0) {
        options.forEach((optLabel, i) => {
          const opt: AssetFieldOption = {
            id: generateUUID(),
            field_definition_id: saved.id,
            option_value: optLabel.toLowerCase().replace(/\s+/g, '_'),
            option_label_ar: optLabel,
            sort_order: i + 1,
            is_active: true,
            server_version: 0,
          };
          this.fieldOptions.push(opt);
          this.enqueueSync('asset_field_options', opt.id, 'create', opt, 0);
        });
      }
    } else {
      const idx = this.fieldDefinitions.findIndex((f) => f.id === field.id);
      if (idx === -1) throw new Error('Field not found');
      const old = this.fieldDefinitions[idx];
      saved = { ...old, ...field, schema_version: old.schema_version + 1, updated_at: now };
      this.fieldDefinitions[idx] = saved;
      this.logAudit('UPDATE', 'asset_field_definitions', saved.id, old, saved);
      this.enqueueSync('asset_field_definitions', saved.id, 'update', saved, old.server_version);
    }
    this.notify();
    return saved;
  }

  public deleteAssetType(id: string): boolean {
    this.assertOnline('حذف نوع الأصل');
    const idx = this.assetTypes.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    const hasAssets = this.assets.some((a) => a.asset_type_id === id && !a.is_deleted);
    if (hasAssets) throw new Error('لا يمكن حذف نوع الأصل لوجود أصول مسجلة تابعة له');
    const old = this.assetTypes[idx];
    this.assetTypes[idx] = { ...old, is_deleted: true, updated_at: Date.now() };
    this.logAudit('DELETE', 'asset_types', id, old, { is_deleted: true });
    this.enqueueSync('asset_types', id, 'soft_delete', { id }, old.server_version);
    this.notify();
    return true;
  }

  public deleteFieldDefinition(id: string): boolean {
    this.assertOnline('حذف حقل النموذج');
    const idx = this.fieldDefinitions.findIndex((f) => f.id === id);
    if (idx === -1) return false;
    const old = this.fieldDefinitions[idx];
    this.fieldDefinitions[idx] = { ...old, is_deleted: true, updated_at: Date.now() };
    this.logAudit('DELETE', 'asset_field_definitions', id, old, { is_deleted: true });
    this.enqueueSync('asset_field_definitions', id, 'soft_delete', { id }, old.server_version);
    this.notify();
    return true;
  }

  // --- Assets ---
  public getAssets(): (Asset & { assetType?: AssetType; employee?: Employee; unit?: OrganizationalUnit })[] {
    return this.assets
      .filter((a) => !a.is_deleted)
      .map((a) => ({
        ...a,
        assetType: this.assetTypes.find((t) => t.id === a.asset_type_id),
        employee: this.employees.find((e) => e.id === a.assigned_employee_id),
        unit: this.orgUnits.find((u) => u.id === a.organizational_unit_id),
      }));
  }

  public saveAsset(asset: Partial<Asset>): Asset {
    const isNew = !asset.id;
    if (!isNew) {
      // Modifying existing assets is strictly ONLINE
      this.assertOnline('تعديل الأصل');
    }
    const now = Date.now();
    let saved: Asset;

    if (isNew) {
      saved = {
        id: generateUUID(),
        asset_type_id: asset.asset_type_id!,
        asset_tag: asset.asset_tag || `AST-${now.toString().slice(-5)}`,
        display_name: asset.display_name || 'أصل جديد',
        serial_number: asset.serial_number || null,
        assigned_employee_id: asset.assigned_employee_id || null,
        organizational_unit_id: asset.organizational_unit_id || null,
        asset_status: asset.asset_status || 'excellent',
        purchase_date: asset.purchase_date || null,
        warranty_end_date: asset.warranty_end_date || null,
        notes: asset.notes || null,
        created_by_user_id: this.currentUser?.id || null,
        is_synced: false,
        is_active: asset.is_active ?? true,
        created_at: now,
        updated_at: now,
        server_version: 0,
        is_deleted: false,
        dynamic_values: asset.dynamic_values || {},
      };
      this.assets.push(saved);
      this.logAudit('CREATE', 'assets', saved.id, null, saved);
      this.enqueueSync('assets', saved.id, 'create', saved, 0);
    } else {
      const idx = this.assets.findIndex((a) => a.id === asset.id);
      if (idx === -1) throw new Error('Asset not found');
      const old = this.assets[idx];
      saved = {
        ...old,
        ...asset,
        dynamic_values: { ...old.dynamic_values, ...asset.dynamic_values },
        updated_at: now,
      };
      this.assets[idx] = saved;
      this.logAudit('UPDATE', 'assets', saved.id, old, saved);
      this.enqueueSync('assets', saved.id, 'update', saved, old.server_version);
    }
    this.saveToStorage();
    this.notify();
    return saved;
  }

  /**
   * Checks if an asset was newly created by the active user and has not been synced yet
   */
  public isAssetUnsyncedByCurrentUser(asset: Asset): boolean {
    if (!this.currentUser) return false;
    const isMine =
      asset.created_by_user_id === this.currentUser.id ||
      asset.created_by_user_id === this.currentUser.employee_id;
    if (!isMine) return false;
    const hasPendingSync = this.syncQueue.some(
      (q) => q.entity_type === 'assets' && q.entity_id === asset.id && q.status === 'pending'
    );
    return asset.is_synced === false || asset.server_version === 0 || hasPendingSync;
  }

  /**
   * Marks asset as synced to cloud Firestore
   */
  public markAssetAsSynced(assetId: string): void {
    const idx = this.assets.findIndex((a) => a.id === assetId);
    if (idx !== -1) {
      this.assets[idx].is_synced = true;
      this.assets[idx].server_version = Math.max(1, this.assets[idx].server_version + 1);
      this.saveToStorage();
    }
  }

  public deleteAsset(id: string): boolean {
    this.assertOnline('حذف الأصل');
    const idx = this.assets.findIndex((a) => a.id === id);
    if (idx === -1) return false;
    const old = this.assets[idx];
    this.assets[idx] = { ...old, is_deleted: true, updated_at: Date.now() };
    this.logAudit('DELETE', 'assets', id, old, { is_deleted: true });
    this.enqueueSync('assets', id, 'soft_delete', { id }, old.server_version);
    this.notify();
    return true;
  }

  // --- Inventory & Software Licenses ---
  public getInventoryCategories(): InventoryCategory[] {
    return this.inventoryCategories.filter((c) => !c.is_deleted);
  }

  public cleanupDuplicateInventoryItems(): void {
    const active = this.inventoryItems.filter((i) => !i.is_deleted);
    const seenNames = new Map<string, InventoryItem>();
    let modified = false;

    for (const item of active) {
      const normName = item.name_ar.trim().toLowerCase();
      if (!seenNames.has(normName)) {
        seenNames.set(normName, item);
      } else {
        const primary = seenNames.get(normName)!;

        // Merge balances
        const dupBalances = this.inventoryBalances.filter((b) => b.item_id === item.id);
        dupBalances.forEach((dupBal) => {
          let primBal = this.inventoryBalances.find(
            (b) => b.item_id === primary.id && b.location_id === dupBal.location_id
          );
          if (!primBal) {
            primBal = {
              item_id: primary.id,
              location_id: dupBal.location_id,
              quantity_on_hand: 0,
              quantity_reserved: 0,
              server_version: 0,
            };
            this.inventoryBalances.push(primBal);
          }
          primBal.quantity_on_hand += dupBal.quantity_on_hand;
          primBal.quantity_reserved += dupBal.quantity_reserved;
        });
        this.inventoryBalances = this.inventoryBalances.filter((b) => b.item_id !== item.id);

        // Re-assign transactions
        this.inventoryTransactions.forEach((tx) => {
          if (tx.item_id === item.id) {
            tx.item_id = primary.id;
          }
        });

        // Re-assign supply invoices items
        this.supplyInvoices.forEach((inv) => {
          inv.items?.forEach((li) => {
            if (li.inventory_item_id === item.id) {
              li.inventory_item_id = primary.id;
            }
          });
        });

        // Re-assign ticket part requests
        this.ticketPartRequests.forEach((pr) => {
          pr.lines?.forEach((l) => {
            if (l.inventory_item_id === item.id) {
              l.inventory_item_id = primary.id;
            }
          });
        });

        // Mark duplicate as deleted
        item.is_deleted = true;
        item.updated_at = Date.now();
        modified = true;
      }
    }

    if (modified) {
      this.saveToStorage();
    }
  }

  public getInventoryItems(): (InventoryItem & {
    category?: InventoryCategory;
    balance?: { onHand: number; reserved: number };
    license?: SoftwareLicense;
  })[] {
    this.cleanupDuplicateInventoryItems();
    return this.inventoryItems
      .filter((i) => !i.is_deleted)
      .map((item) => {
        const cat = this.inventoryCategories.find((c) => c.id === item.category_id);
        const balances = this.inventoryBalances.filter((b) => b.item_id === item.id);
        const onHand = balances.reduce((sum, b) => sum + b.quantity_on_hand, 0);
        const reserved = balances.reduce((sum, b) => sum + b.quantity_reserved, 0);
        const license = this.softwareLicenses.find((l) => l.inventory_item_id === item.id && !l.is_deleted);
        return {
          ...item,
          category: cat,
          balance: { onHand, reserved },
          license,
        };
      });
  }

  public getStockLocations(): InventoryStockLocation[] {
    return this.stockLocations.filter((l) => l.is_active);
  }

  public saveInventoryItem(item: Partial<InventoryItem>, initialQty: number = 0, licenseDetails?: Partial<SoftwareLicense>): InventoryItem {
    this.assertOnline('إدارة أصناف المخزون');
    const isNew = !item.id;
    const now = Date.now();
    let saved: InventoryItem;

    if (isNew) {
      const existingByName = item.name_ar
        ? this.inventoryItems.find(
            (i) => !i.is_deleted && i.name_ar.trim().toLowerCase() === item.name_ar!.trim().toLowerCase()
          )
        : null;

      if (existingByName) {
        saved = { ...existingByName, ...item, updated_at: now };
        const eIdx = this.inventoryItems.findIndex((i) => i.id === existingByName.id);
        this.inventoryItems[eIdx] = saved;

        if (initialQty > 0) {
          const defaultLoc = this.stockLocations[0]?.id || 'loc-001';
          this.recordTransaction({
            item_id: saved.id,
            location_id: defaultLoc,
            transaction_type: 'receipt',
            quantity: initialQty,
            notes: 'إضافة كمية جديدة إلى رصيد الصنف الموجود مسبقاً',
            created_by: this.currentUser?.id || 'admin',
          });
        }
        this.saveToStorage();
        this.notify();
        return saved;
      }

      saved = {
        id: generateUUID(),
        sku: item.sku || `SKU-${Date.now().toString().slice(-6)}`,
        name_ar: item.name_ar || 'صنف جديد',
        category_id: item.category_id || this.inventoryCategories[0]?.id || 'cat-001',
        tracking_mode: item.tracking_mode || 'quantity',
        manufacturer: item.manufacturer || null,
        model: item.model || null,
        description: item.description || null,
        unit_of_measure: item.unit_of_measure || 'قطعة',
        minimum_stock: item.minimum_stock ?? 5,
        is_active: item.is_active ?? true,
        created_at: now,
        updated_at: now,
        server_version: 0,
        is_deleted: false,
      };
      this.inventoryItems.push(saved);
      this.logAudit('CREATE', 'inventory_items', saved.id, null, saved);
      this.enqueueSync('inventory_items', saved.id, 'create', saved, 0);

      // Create initial stock balance if quantity provided
      const defaultLoc = this.stockLocations[0]?.id || 'loc-001';
      this.inventoryBalances.push({
        item_id: saved.id,
        location_id: defaultLoc,
        quantity_on_hand: 0,
        quantity_reserved: 0,
        server_version: 0,
      });

      if (initialQty > 0) {
        this.recordTransaction({
          item_id: saved.id,
          location_id: defaultLoc,
          transaction_type: 'receipt',
          quantity: initialQty,
          notes: 'رصيد افتتاحي أولي',
          created_by: this.currentUser?.id || 'admin',
        });
      }

      // If software license
      if (item.tracking_mode === 'license' && licenseDetails) {
        const lic: SoftwareLicense = {
          id: generateUUID(),
          inventory_item_id: saved.id,
          license_type: licenseDetails.license_type || 'subscription',
          total_seats: licenseDetails.total_seats || initialQty || 10,
          vendor: licenseDetails.vendor || item.manufacturer || null,
          purchase_date: licenseDetails.purchase_date || now,
          expiry_date: licenseDetails.expiry_date || now + 31536000000,
          notes: licenseDetails.notes || null,
          server_version: 0,
          is_deleted: false,
        };
        this.softwareLicenses.push(lic);
        this.enqueueSync('software_licenses', lic.id, 'create', lic, 0);
      }
    } else {
      const idx = this.inventoryItems.findIndex((i) => i.id === item.id);
      if (idx === -1) throw new Error('Inventory item not found');
      const old = this.inventoryItems[idx];
      saved = { ...old, ...item, updated_at: now };
      this.inventoryItems[idx] = saved;
      this.logAudit('UPDATE', 'inventory_items', saved.id, old, saved);
      this.enqueueSync('inventory_items', saved.id, 'update', saved, old.server_version);
    }
    this.notify();
    return saved;
  }

  public deleteInventoryItem(id: string): boolean {
    this.assertOnline('حذف صنف من المخزون');
    const idx = this.inventoryItems.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    const old = this.inventoryItems[idx];
    this.inventoryItems[idx] = { ...old, is_deleted: true, updated_at: Date.now() };
    this.logAudit('DELETE', 'inventory_items', id, old, { is_deleted: true });
    this.enqueueSync('inventory_items', id, 'soft_delete', { id }, old.server_version);
    this.notify();
    return true;
  }

  public saveInventoryCategory(cat: Partial<InventoryCategory>): InventoryCategory {
    this.assertOnline('إدارة تصنيفات المخزون');
    const isNew = !cat.id;
    let saved: InventoryCategory;
    if (isNew) {
      saved = {
        id: generateUUID(),
        name_ar: cat.name_ar || 'تصنيف جديد',
        parent_id: cat.parent_id || null,
        sort_order: cat.sort_order ?? this.inventoryCategories.length + 1,
        is_active: true,
        server_version: 0,
        is_deleted: false,
      };
      this.inventoryCategories.push(saved);
      this.logAudit('CREATE', 'inventory_categories', saved.id, null, saved);
    } else {
      const idx = this.inventoryCategories.findIndex((c) => c.id === cat.id);
      if (idx === -1) throw new Error('Category not found');
      saved = { ...this.inventoryCategories[idx], ...cat };
      this.inventoryCategories[idx] = saved;
      this.logAudit('UPDATE', 'inventory_categories', saved.id, null, saved);
    }
    this.notify();
    return saved;
  }

  public deleteInventoryCategory(id: string): boolean {
    this.assertOnline('حذف تصنيف المخزون');
    const idx = this.inventoryCategories.findIndex((c) => c.id === id);
    if (idx === -1) return false;
    const hasItems = this.inventoryItems.some((i) => i.category_id === id && !i.is_deleted);
    if (hasItems) throw new Error('لا يمكن حذف التصنيف لأنه يحتوي على أصناف مخزنية مرتبطة');
    this.inventoryCategories[idx].is_deleted = true;
    this.notify();
    return true;
  }

  public saveStockLocation(loc: Partial<InventoryStockLocation>): InventoryStockLocation {
    this.assertOnline('إدارة مواقع التخزين والمستودعات');
    const isNew = !loc.id;
    let saved: InventoryStockLocation;
    if (isNew) {
      saved = {
        id: generateUUID(),
        name_ar: loc.name_ar || 'موقع جديد',
        is_active: true,
        server_version: 0,
      };
      this.stockLocations.push(saved);
      this.logAudit('CREATE', 'stock_locations', saved.id, null, saved);
    } else {
      const idx = this.stockLocations.findIndex((l) => l.id === loc.id);
      if (idx === -1) throw new Error('Location not found');
      saved = { ...this.stockLocations[idx], ...loc };
      this.stockLocations[idx] = saved;
      this.logAudit('UPDATE', 'stock_locations', saved.id, null, saved);
    }
    this.notify();
    return saved;
  }

  public saveSoftwareLicense(lic: Partial<SoftwareLicense>): SoftwareLicense {
    this.assertOnline('إدارة تراخيص البرامج');
    const isNew = !lic.id;
    let saved: SoftwareLicense;
    if (isNew) {
      saved = {
        id: generateUUID(),
        inventory_item_id: lic.inventory_item_id || '',
        license_type: lic.license_type || 'subscription',
        total_seats: lic.total_seats || 10,
        vendor: lic.vendor || null,
        purchase_date: lic.purchase_date || Date.now(),
        expiry_date: lic.expiry_date || Date.now() + 31536000000,
        notes: lic.notes || null,
        server_version: 0,
        is_deleted: false,
      };
      this.softwareLicenses.push(saved);
      this.logAudit('CREATE', 'software_licenses', saved.id, null, saved);
    } else {
      const idx = this.softwareLicenses.findIndex((l) => l.id === lic.id);
      if (idx === -1) throw new Error('License not found');
      saved = { ...this.softwareLicenses[idx], ...lic };
      this.softwareLicenses[idx] = saved;
      this.logAudit('UPDATE', 'software_licenses', saved.id, null, saved);
    }
    this.notify();
    return saved;
  }

  public deleteSoftwareLicense(id: string): boolean {
    this.assertOnline('حذف ترخيص البرامج');
    const idx = this.softwareLicenses.findIndex((l) => l.id === id);
    if (idx === -1) return false;
    this.softwareLicenses[idx].is_deleted = true;
    this.notify();
    return true;
  }

  public recordTransaction(tx: Omit<InventoryTransaction, 'id' | 'created_at' | 'server_version'>): InventoryTransaction {
    this.assertOnline('تسجيل حركة مخزنية');
    if (tx.quantity <= 0) throw new Error('كمية العملية يجب أن تكون أكبر من صفر');

    // Balance mutation rules
    const balance = this.inventoryBalances.find((b) => b.item_id === tx.item_id && b.location_id === tx.location_id);
    if (!balance) {
      this.inventoryBalances.push({
        item_id: tx.item_id,
        location_id: tx.location_id,
        quantity_on_hand: 0,
        quantity_reserved: 0,
        server_version: 0,
      });
    }
    const bal = this.inventoryBalances.find((b) => b.item_id === tx.item_id && b.location_id === tx.location_id)!;

    if (tx.transaction_type === 'issue') {
      if (bal.quantity_on_hand < tx.quantity) {
        throw new Error(`الكمية المتوفرة بالمخزن (${bal.quantity_on_hand}) غير كافية لصرف ${tx.quantity}`);
      }
      bal.quantity_on_hand -= tx.quantity;
      if (bal.quantity_reserved >= tx.quantity) {
        bal.quantity_reserved -= tx.quantity;
      }
    } else if (tx.transaction_type === 'receipt' || tx.transaction_type === 'return') {
      bal.quantity_on_hand += tx.quantity;
    } else if (tx.transaction_type === 'reservation') {
      if (bal.quantity_on_hand - bal.quantity_reserved < tx.quantity) {
        throw new Error('الرصيد المتاح غير كافٍ للحجز');
      }
      bal.quantity_reserved += tx.quantity;
    } else if (tx.transaction_type === 'release') {
      bal.quantity_reserved = Math.max(0, bal.quantity_reserved - tx.quantity);
    } else if (tx.transaction_type === 'adjustment') {
      bal.quantity_on_hand = tx.quantity;
    }

    const newTx: InventoryTransaction = {
      ...tx,
      id: generateUUID(),
      created_at: Date.now(),
      server_version: 0,
    };
    this.inventoryTransactions.unshift(newTx);
    this.logAudit('TRANSACTION', 'inventory_transactions', newTx.id, null, newTx);
    this.enqueueSync('inventory_transactions', newTx.id, 'create', newTx, 0);
    this.notify();
    return newTx;
  }

  public getTransactions(itemId?: string): (InventoryTransaction & {
    item?: InventoryItem;
    user?: Employee;
    invoice?: InventorySupplyInvoice;
    ticket?: MaintenanceTicket;
  })[] {
    let list = this.inventoryTransactions;
    if (itemId) {
      list = list.filter((t) => t.item_id === itemId);
    }
    return list.map((tx) => {
      const itm = this.inventoryItems.find((i) => i.id === tx.item_id);
      const user = this.employees.find((e) => e.id === tx.created_by) || this.employees[0];
      const invoice =
        tx.reference_type === 'supply_invoice' && tx.reference_id
          ? this.supplyInvoices.find((inv) => inv.id === tx.reference_id)
          : undefined;
      const ticket =
        tx.reference_type === 'ticket' && tx.reference_id
          ? this.tickets.find((t) => t.id === tx.reference_id)
          : undefined;

      return {
        ...tx,
        item: itm,
        user,
        invoice,
        ticket,
      };
    });
  }

  // --- Warehouse Supply Invoices (عمليات التوريد المخزني) ---
  public saveSupplyInvoice(
    invoice: Partial<InventorySupplyInvoice>,
    items: { inventory_item_id: string; unit_price: number; quantity: number; notes?: string }[]
  ): InventorySupplyInvoice {
    this.assertOnline('إدارة فواتير التوريد');
    const isNew = !invoice.id;
    const now = Date.now();
    let saved: InventorySupplyInvoice;

    const invoiceId = invoice.id || generateUUID();
    const invoiceItems: InventorySupplyInvoiceItem[] = items.map((l) => ({
      id: generateUUID(),
      invoice_id: invoiceId,
      inventory_item_id: l.inventory_item_id,
      unit_price: l.unit_price,
      quantity: l.quantity,
      notes: l.notes || null,
    }));

    if (isNew) {
      saved = {
        id: invoiceId,
        invoice_number: invoice.invoice_number || `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        invoice_date: invoice.invoice_date || now,
        supplier: invoice.supplier || 'مورد عام',
        paid_amount: invoice.paid_amount || 0,
        total_amount: invoice.total_amount || 0,
        approved_quote_price: invoice.approved_quote_price || 0,
        currency: invoice.currency || 'يمني',
        responsible_employee_id: invoice.responsible_employee_id || this.employees[0]?.id || '',
        status: invoice.status || 'إدخال أولي',
        official_request_id: invoice.official_request_id || null,
        notes: invoice.notes || null,
        created_at: now,
        items: invoiceItems,
      };
      this.supplyInvoices.unshift(saved);
      this.logAudit('CREATE', 'inventory_supply_invoices', saved.id, null, saved);
    } else {
      const idx = this.supplyInvoices.findIndex((i) => i.id === invoice.id);
      if (idx === -1) throw new Error('فاتورة التوريد غير موجودة');
      const old = this.supplyInvoices[idx];

      if (old.status === 'معتمدة' || old.status === 'ملغية') {
        throw new Error('لا يمكن تعديل بيانات الفاتورة أو الأصناف عندما تكون الفاتورة معتمدة أو ملغية. يجب إعادتها لحالة إدخال أولي للتعديل.');
      }

      saved = {
        ...old,
        ...invoice,
        updated_at: now,
        items: invoiceItems,
      };
      this.supplyInvoices[idx] = saved;
      this.logAudit('UPDATE', 'inventory_supply_invoices', saved.id, old, saved);
    }

    // Stock balance is NOT added in "إدخال أولي".
    // Stock is only added when System Admin approves the invoice (status = 'معتمدة').

    this.notify();
    return saved;
  }

  public updateSupplyInvoiceStatus(id: string, newStatus: InvoiceStatus): InventorySupplyInvoice {
    this.assertOnline('تغيير حالة فاتورة التوريد');
    const idx = this.supplyInvoices.findIndex((i) => i.id === id);
    if (idx === -1) throw new Error('فاتورة التوريد غير موجودة');
    const old = this.supplyInvoices[idx];

    if (this.currentUser?.role !== 'system_admin') {
      throw new Error('تحديث حالة الفاتورة مقصور على مدير النظام فقط (System Admin)');
    }

    // When approving invoice ("معتمدة"): add items to inventory stock and mark linked official request as 'مكتمل'!
    if (newStatus === 'معتمدة' && old.status !== 'معتمدة') {
      if (old.official_request_id) {
        const reqIdx = this.officialRequests.findIndex((r) => r.id === old.official_request_id);
        if (reqIdx !== -1) {
          this.officialRequests[reqIdx].status = 'مكتمل';
          this.officialRequests[reqIdx].updated_at = Date.now();
        }
      }

      const defaultLoc = this.stockLocations[0]?.id || 'loc-001';
      if (old.items && old.items.length > 0) {
        old.items.forEach((li) => {
          if (li.quantity > 0) {
            let targetItemId = li.inventory_item_id;
            const master = this.itemCatalogs.find((m) => m.id === targetItemId || m.name === targetItemId);
            const itemName = (master ? master.name : targetItemId).trim();

            let matchedInvItem = this.inventoryItems.find(
              (i) =>
                !i.is_deleted &&
                (i.id === targetItemId ||
                  i.name_ar.trim().toLowerCase() === itemName.toLowerCase() ||
                  (master && i.name_ar.trim().toLowerCase() === master.name.trim().toLowerCase()))
            );

            if (!matchedInvItem) {
              const itemMode = master?.item_type === 'برمجيات' ? 'license' : 'quantity';
              matchedInvItem = this.saveInventoryItem(
                {
                  name_ar: itemName,
                  tracking_mode: itemMode,
                  category_id: this.inventoryCategories[0]?.id || 'cat-001',
                  unit_of_measure: 'قطعة',
                  minimum_stock: 5,
                },
                0
              );
            }
            targetItemId = matchedInvItem.id;
            li.inventory_item_id = targetItemId;

            try {
              this.recordTransaction({
                item_id: targetItemId,
                location_id: defaultLoc,
                transaction_type: 'receipt',
                quantity: li.quantity,
                reference_type: 'supply_invoice',
                reference_id: old.id,
                notes: `توريد مخزني (اعتماد فاتورة رقم ${old.invoice_number}) - المورد: ${old.supplier} - سعر الوحدة: ${li.unit_price} ${old.currency}`,
                created_by: this.currentUser?.id || 'admin',
              });
            } catch (e) {
              console.warn('Supply invoice balance update warning:', e);
            }
          }
        });
      }
    }

    const updated: InventorySupplyInvoice = {
      ...old,
      status: newStatus,
      updated_at: Date.now(),
    };

    this.supplyInvoices[idx] = updated;
    this.logAudit('UPDATE_STATUS', 'inventory_supply_invoices', id, old, updated);
    this.notify();
    return updated;
  }

  public deleteSupplyInvoice(id: string): boolean {
    this.assertOnline('حذف فاتورة التوريد');
    const idx = this.supplyInvoices.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    const old = this.supplyInvoices[idx];

    if (old.status === 'معتمدة') {
      throw new Error('لا يمكن حذف فاتورة معتمدة تم توريد أصنافها للمخزون');
    }

    this.supplyInvoices.splice(idx, 1);
    this.logAudit('DELETE', 'inventory_supply_invoices', id, old, null);
    this.notify();
    return true;
  }

  public getSupplyInvoices(): InventorySupplyInvoice[] {
    return this.supplyInvoices;
  }

  // --- Official Requests (الطلبات الرسمية) ---
  public saveOfficialRequest(
    req: Partial<OfficialRequest>,
    lines: { item_description: string; quantity: number; notes?: string }[]
  ): OfficialRequest {
    this.assertOnline('إدارة الطلبات الرسمية');
    const isNew = !req.id;
    const now = Date.now();
    let saved: OfficialRequest;

    const reqId = req.id || generateUUID();
    const reqLines: OfficialRequestItem[] = lines.map((l) => ({
      id: generateUUID(),
      request_id: reqId,
      item_description: l.item_description,
      quantity: l.quantity,
      notes: l.notes || null,
    }));

    if (isNew) {
      saved = {
        id: reqId,
        request_number: req.request_number || `REQ-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`,
        request_date: req.request_date || now,
        submitted_to_employee_id: req.submitted_to_employee_id || this.employees[0]?.id || '',
        request_type: req.request_type || 'قطع غيار',
        status: req.status || 'تم التقديم',
        status_notes: req.status_notes || null,
        general_notes: req.general_notes || null,
        created_at: now,
        updated_at: now,
        lines: reqLines,
      };
      this.officialRequests.unshift(saved);
      this.logAudit('CREATE', 'official_requests', saved.id, null, saved);
    } else {
      const idx = this.officialRequests.findIndex((r) => r.id === req.id);
      if (idx === -1) throw new Error('الطلب الرسمي غير موجود');
      const old = this.officialRequests[idx];
      if (old.status === 'اعتماد' || old.status === 'مكتمل') {
        throw new Error('لا يمكن تعديل طلب رسمي حالته معتمدة أو مكتملة.');
      }
      saved = {
        ...old,
        ...req,
        updated_at: now,
        lines: reqLines,
      };
      this.officialRequests[idx] = saved;
      this.logAudit('UPDATE', 'official_requests', saved.id, old, saved);
    }

    this.notify();
    return saved;
  }

  public getOfficialRequests(): OfficialRequest[] {
    return this.officialRequests;
  }

  public deleteOfficialRequest(id: string): boolean {
    this.assertOnline('حذف الطلب الرسمي');
    const idx = this.officialRequests.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    const old = this.officialRequests[idx];
    if (old.status === 'اعتماد' || old.status === 'مكتمل') {
      throw new Error('لا يمكن حذف طلب رسمي معتمد أو مكتمل.');
    }
    this.officialRequests.splice(idx, 1);
    this.logAudit('DELETE', 'official_requests', id, old, null);
    this.notify();
    return true;
  }

  // --- Item Catalogs / Master Parts (إدارة وتهيئة القطع والأصناف الأساسية) ---
  public getItemCatalogs(): ItemCatalog[] {
    return this.itemCatalogs;
  }

  public saveItemCatalog(item: Partial<ItemCatalog>): ItemCatalog {
    this.assertOnline('إدارة دليـل الأصناف والقطع');
    const isNew = !item.id;
    const now = Date.now();
    let saved: ItemCatalog;

    if (isNew) {
      saved = {
        id: generateUUID(),
        name: item.name || 'قطعة أو صنف جديد',
        item_type: item.item_type || 'قطع غيار',
        notes: item.notes || null,
        is_active: item.is_active ?? true,
        created_at: now,
        updated_at: now,
      };
      this.itemCatalogs.push(saved);
      this.logAudit('CREATE', 'item_catalogs', saved.id, null, saved);
    } else {
      const idx = this.itemCatalogs.findIndex((i) => i.id === item.id);
      if (idx === -1) throw new Error('القطعة غير موجودة');
      const old = this.itemCatalogs[idx];
      saved = {
        ...old,
        ...item,
        updated_at: now,
      };
      this.itemCatalogs[idx] = saved;
      this.logAudit('UPDATE', 'item_catalogs', saved.id, old, saved);
    }

    this.notify();
    return saved;
  }

  public deleteItemCatalog(id: string): boolean {
    this.assertOnline('حذف قطعة من دليل الأصناف');
    const idx = this.itemCatalogs.findIndex((i) => i.id === id);
    if (idx === -1) return false;
    const old = this.itemCatalogs[idx];
    this.itemCatalogs.splice(idx, 1);
    this.logAudit('DELETE', 'item_catalogs', id, old, null);
    this.notify();
    return true;
  }

  // --- Maintenance Tickets & State Machine ---
  private getTicketTechnicianIds(
    t: Pick<MaintenanceTicket, 'assigned_technician_id' | 'assigned_technician_ids'>
  ): string[] {
    if (Array.isArray(t.assigned_technician_ids)) {
      const raw: string[] = [];
      t.assigned_technician_ids.forEach((id) => {
        if (typeof id === 'string') {
          const trimmed = id.trim();
          if (trimmed && !raw.includes(trimmed)) raw.push(trimmed);
        }
      });
      return raw;
    }
    return t.assigned_technician_id ? [t.assigned_technician_id] : [];
  }

  public getRawTickets(): MaintenanceTicket[] {
    return this.tickets
      .filter((t) => !t.is_deleted)
      .map((t) => this.normalizeTicketRecord(t));
  }

  public getTicketPartRequests(ticketId?: string): TicketPartRequest[] {
    return this.ticketPartRequests.filter((pr) => (!ticketId || pr.ticket_id === ticketId));
  }

  public getTickets(): (MaintenanceTicket & {
    requester?: Employee;
    technician?: Employee;
    technicians?: Employee[];
    asset?: Asset;
    partRequests?: TicketPartRequest[];
  })[] {
    return this.tickets
      .filter((t) => !t.is_deleted)
      .map((t) => {
        const techIds = this.getTicketTechnicianIds(t);
        const leaderId = techIds[0] || null;
        const technicians = techIds
          .map((id) => this.employees.find((e) => e.id === id))
          .filter((e): e is Employee => Boolean(e));
        return {
          ...t,
          assigned_technician_id: leaderId,
          assigned_technician_ids: techIds,
          requester: this.employees.find((e) => e.id === t.requester_employee_id),
          technician: leaderId ? this.employees.find((e) => e.id === leaderId) : undefined,
          technicians,
          asset: this.assets.find((a) => a.id === t.asset_id),
          partRequests: this.ticketPartRequests.filter(
            (pr) => pr.ticket_id === t.id && pr.status !== 'cancelled'
          ),
        };
      });
  }

  public getTicketById(id: string): (MaintenanceTicket & {
    requester?: Employee;
    technician?: Employee;
    technicians?: Employee[];
    asset?: Asset;
    partRequests?: TicketPartRequest[];
  }) | null {
    const list = this.getTickets();
    return list.find((t) => t.id === id) || null;
  }

  public assignTicket(
    ticketId: string,
    technicianIdOrIds: string | string[] | null,
    note?: string
  ): MaintenanceTicket & {
    requester?: Employee;
    technician?: Employee;
    technicians?: Employee[];
    asset?: Asset;
    partRequests?: TicketPartRequest[];
  } {
    this.assertOnline('إحالة وتعيين المهندس للبلاغ');
    const idx = this.tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) throw new Error('تذكرة الصيانة غير موجودة');
    const old = this.tickets[idx];
    const role = this.currentUser?.role || 'system_admin';

    const ids: string[] = [];
    if (Array.isArray(technicianIdOrIds)) {
      technicianIdOrIds.forEach((id) => {
        if (id && !ids.includes(id)) ids.push(id);
      });
    } else if (technicianIdOrIds) {
      ids.push(technicianIdOrIds);
    }

    const oldIds = this.getTicketTechnicianIds(old);
    const isUnassigning = oldIds.length > 0 && ids.length === 0;

    if (ids.length > 1 && role !== 'system_admin') {
      throw new Error('تعيين أكثر من مهندس (فريق عمل) مقتصر حصرياً على صلاحية مدير النظام');
    }

    if (isUnassigning && role !== 'system_admin' && role !== 'approval_authority') {
      throw new Error('إلغاء تعيين المهندس مقتصر على مدير النظام فقط');
    }

    if (ids.length > 0 && oldIds.length > 0) {
      throw new Error('التذكرة معينة بالفعل؛ يجب إلغاء التعيين أولاً لتصبح شاغرة قبل تعيين مهندس أو فريق آخر');
    }

    if (ids.length > 0 && (role === 'network_engineer' || role === 'support_engineer')) {
      const myIds = new Set([this.currentUser?.employee_id, this.currentUser?.id].filter(Boolean));
      if (ids.length !== 1 || !myIds.has(ids[0])) {
        throw new Error('يمكن للمهندس استلام التذكرة الشاغرة باسمه فقط');
      }
    }

    const leaderId = ids[0] || null;
    const leaderTech = leaderId ? this.employees.find((e) => e.id === leaderId) : null;
    const memberNames = ids
      .slice(1)
      .map((id) => this.employees.find((e) => e.id === id)?.full_name)
      .filter(Boolean)
      .join('، ');

    const nextStatus: TicketStatus = isUnassigning ? 'submitted' : old.status;
    const actionDesc =
      ids.length > 1
        ? `تعيين فريق صيانة (${ids.length} مهندسين) - قائد الفريق: ${leaderTech?.full_name || leaderId}`
        : leaderTech
        ? `تعيين المهندس: ${leaderTech.full_name}`
        : isUnassigning
        ? 'إلغاء تعيين المهندس وإعادة الحالة إلى مقدمة'
        : 'إلغاء تعيين المهندس';
    const historyNote =
      note ||
      (ids.length > 1 && memberNames
        ? `قائد الفريق: ${leaderTech?.full_name || ''} | الأعضاء (قراءة فقط): ${memberNames}`
        : isUnassigning
        ? 'تم إلغاء تعيين المهندس وإعادة التذكرة لحالة مقدمة'
        : actionDesc);
    const now = Date.now();

    if (isUnassigning) {
      // Cancel all unapproved part requests; preserve previously approved part requests & their reservations
      this.ticketPartRequests.forEach((pr) => {
        if (pr.ticket_id !== ticketId) return;
        if (pr.status !== 'approved' && pr.status !== 'partially_approved' && pr.status !== 'cancelled') {
          pr.status = 'cancelled';
          pr.reviewed_by = this.currentUser?.id || 'admin';
          pr.reviewed_at = now;
          pr.review_notes = 'تم إلغاء طلب قطع الغيار تلقائياً لإلغاء تعيين المهندس';
          this.enqueueSync('ticket_part_requests', pr.id, 'update', pr, pr.server_version);
        }
      });
    }

    const updated: MaintenanceTicket = {
      ...old,
      assigned_technician_id: leaderId,
      assigned_technician_ids: ids,
      status: nextStatus,
      ...(isUnassigning ? { completion_rating: null, return_reason: null } : {}),
      updated_at: now,
    };
    this.tickets[idx] = updated;
    this.addTicketHistory(ticketId, old.status, nextStatus, actionDesc, historyNote);
    this.logAudit('UPDATE', 'maintenance_tickets', ticketId, old, updated);
    this.enqueueSync('maintenance_tickets', ticketId, 'update', updated, old.server_version);
    this.notify();
    return this.getTicketById(ticketId)!;
  }

  public saveTicket(ticket: Partial<MaintenanceTicket>): MaintenanceTicket {
    const isNew = !ticket.id;
    this.assertOnline(isNew ? 'فتح بلاغ صيانة جديد' : 'تعديل بيانات البلاغ');
    const now = Date.now();
    let saved: MaintenanceTicket;

    if (isNew) {
      const explicitTechIds = this.getTicketTechnicianIds({
        assigned_technician_id: ticket.assigned_technician_id || null,
        assigned_technician_ids: ticket.assigned_technician_ids || null,
      });
      const creatorRole = this.currentUser?.role;
      const isEngineerCreator =
        creatorRole === 'network_engineer' || creatorRole === 'support_engineer';
      const creatorEmpId = this.currentUser?.employee_id || this.currentUser?.id || null;
      const initTechIds =
        explicitTechIds.length > 0
          ? explicitTechIds
          : isEngineerCreator && creatorEmpId
          ? [creatorEmpId]
          : [];
      const autoAcceptedByEngineer = isEngineerCreator && initTechIds.length > 0;
      const initialStatus: TicketStatus = autoAcceptedByEngineer ? 'in_progress' : 'submitted';
      const ticketNum = `TK-${new Date().getFullYear()}-${(this.tickets.length + 1).toString().padStart(5, '0')}`;
      saved = {
        id: generateUUID(),
        ticket_number: ticketNum,
        requester_employee_id: ticket.requester_employee_id || this.currentUser?.employee_id || 'emp-004',
        asset_id: ticket.asset_id || null,
        subject: ticket.subject || 'بلاغ صيانة جديد',
        description: ticket.description || '',
        priority: ticket.priority || 'medium',
        issue_category: ticket.issue_category || 'أجهزة وطرفيات',
        status: initialStatus,
        assigned_technician_id: initTechIds[0] || null,
        assigned_technician_ids: initTechIds,
        manager_notes: ticket.manager_notes || null,
        completion_summary: null,
        completion_rating: null,
        return_reason: null,
        actual_reporter_name: ticket.actual_reporter_name || null,
        created_at: now,
        updated_at: now,
        server_version: 0,
        is_deleted: false,
      };
      this.tickets.unshift(saved);
      this.addTicketHistory(saved.id, null, 'submitted', 'إنشاء البلاغ وتقديمه للمتابعة');
      if (autoAcceptedByEngineer) {
        this.addTicketHistory(
          saved.id,
          'submitted',
          'in_progress',
          'تم التعيين والقبول التلقائي ومباشرة البلاغ بواسطة المهندس المنشئ'
        );
      }
      this.logAudit('CREATE', 'maintenance_tickets', saved.id, null, saved);
      this.enqueueSync('maintenance_tickets', saved.id, 'create', saved, 0);

      // Notification to support engineers
      this.addNotification({
        user_id: 'emp-003',
        title: `تذكرة صيانة جديدة: ${saved.ticket_number}`,
        message: `${saved.subject} - الأولوية: ${saved.priority}`,
        type: 'info',
        reference_id: saved.id,
      });
    } else {
      const idx = this.tickets.findIndex((t) => t.id === ticket.id);
      if (idx === -1) throw new Error('Ticket not found');
      const old = this.tickets[idx];

      const currentRole = this.currentUser?.role;
      // 1. Engineers and technicians can NEVER edit the ticket itself
      if (currentRole === 'network_engineer' || currentRole === 'support_engineer') {
        throw new Error('لا تملك صلاحية المهندس أو الفني تعديل بيانات بلاغ الصيانة الأساسية');
      }
      // 2. The specialist employee (requester) cannot edit after ticket has been accepted or assigned
      if (currentRole === 'specialist_employee') {
        if (old.assigned_technician_id || old.status !== 'submitted') {
          throw new Error('لا يمكن للموظف صاحب البلاغ تعديله بعد قبوله أو إحالته لمهندس أو فني الصيانة');
        }
      }

      const oldIds = this.getTicketTechnicianIds(old);
      const incomingTechProvided =
        ticket.assigned_technician_ids !== undefined || ticket.assigned_technician_id !== undefined;
      const incomingIds = incomingTechProvided
        ? this.getTicketTechnicianIds({
            assigned_technician_id:
              ticket.assigned_technician_ids !== undefined
                ? ticket.assigned_technician_ids?.[0] || null
                : ticket.assigned_technician_id ?? null,
            assigned_technician_ids: ticket.assigned_technician_ids,
          })
        : oldIds;

      if (incomingIds.length > 1 && currentRole !== 'system_admin') {
        throw new Error('تعيين أكثر من مهندس (فريق عمل) مقتصر حصرياً على صلاحية مدير النظام');
      }

      const isUnassigning = oldIds.length > 0 && incomingTechProvided && incomingIds.length === 0;
      const sameAssignment =
        incomingIds.length === oldIds.length && incomingIds.every((id, i) => id === oldIds[i]);
      if (incomingTechProvided && incomingIds.length > 0 && oldIds.length > 0 && !sameAssignment) {
        throw new Error('التذكرة معينة بالفعل لمهندس؛ يجب إلغاء التعيين أولاً لتصبح شاغرة قبل تعيين مهندس أو فريق آخر');
      }

      if (isUnassigning) {
        this.ticketPartRequests.forEach((pr) => {
          if (pr.ticket_id !== old.id) return;
          if (pr.status !== 'approved' && pr.status !== 'partially_approved' && pr.status !== 'cancelled') {
            pr.status = 'cancelled';
            pr.reviewed_by = this.currentUser?.id || 'admin';
            pr.reviewed_at = now;
            pr.review_notes = 'تم إلغاء طلب قطع الغيار تلقائياً لإلغاء تعيين المهندس';
            this.enqueueSync('ticket_part_requests', pr.id, 'update', pr, pr.server_version);
          }
        });
      }

      saved = {
        ...old,
        ...ticket,
        assigned_technician_id: incomingIds[0] || null,
        assigned_technician_ids: incomingIds,
        status: isUnassigning ? 'submitted' : old.status,
        ...(isUnassigning ? { completion_rating: null, return_reason: null } : {}),
        updated_at: now,
      };
      this.tickets[idx] = saved;
      if (isUnassigning) {
        this.addTicketHistory(
          saved.id,
          old.status,
          'submitted',
          'إلغاء تعيين المهندس وإعادة الحالة إلى مقدمة',
          'تم إلغاء تعيين المهندس وإعادة التذكرة لحالة مقدمة'
        );
      }
      this.logAudit('UPDATE', 'maintenance_tickets', saved.id, old, saved);
      this.enqueueSync('maintenance_tickets', saved.id, 'update', saved, old.server_version);
    }
    this.notify();
    return saved;
  }

  public deleteTicket(id: string): boolean {
    this.assertOnline('حذف بلاغ صيانة');
    const idx = this.tickets.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    const old = this.tickets[idx];
    this.tickets[idx] = { ...old, is_deleted: true, updated_at: Date.now() };
    this.logAudit('DELETE', 'maintenance_tickets', id, old, { is_deleted: true });
    this.enqueueSync('maintenance_tickets', id, 'soft_delete', { id }, old.server_version);
    this.notify();
    return true;
  }

  // Guarded State Machine Transitions from plan.md Section 10
  public transitionTicket(
    ticketId: string,
    action: 'accept' | 'request_parts' | 'approve_parts' | 'partial_approve_parts' | 'reject_parts' | 'submit_completion' | 'approve_completion' | 'return_for_revision' | 'cancel' | 'resubmit',
    payload: {
      comment?: string;
      technicianId?: string;
      rating?: number;
      returnReason?: string;
      completionSummary?: string;
      partLines?: { itemId: string; requestedQty: number; approvedQty?: number }[];
    } = {}
  ): MaintenanceTicket {
    this.assertOnline('متابعة وتحديث حالة البلاغ');
    const idx = this.tickets.findIndex((t) => t.id === ticketId);
    if (idx === -1) throw new Error('Ticket not found');
    const ticket = this.tickets[idx];
    const fromStatus = ticket.status;
    let toStatus: TicketStatus = ticket.status;
    const now = Date.now();

    // Guard rules based on role and transitions
    const role = this.currentUser?.role || 'system_admin';
    const myActorIds = new Set([this.currentUser?.employee_id, this.currentUser?.id].filter(Boolean));
    const isEngineerRole = role === 'support_engineer' || role === 'network_engineer';
    const assignedIds = this.getTicketTechnicianIds(ticket);
    const leaderId = assignedIds[0] || ticket.assigned_technician_id || null;
    const isLeaderActor = Boolean(leaderId && myActorIds.has(leaderId));
    const isMemberOnly = Boolean(leaderId && !isLeaderActor && assignedIds.some((id) => myActorIds.has(id)));

    switch (action) {
      case 'accept':
        if (!isEngineerRole) {
          throw new Error('لا يملك مدير النظام صلاحية تغيير حالة التذكرة إلى قيد التنفيذ؛ المهندس فقط يقوم بذلك');
        }
        if (leaderId && !isLeaderActor) {
          if (isMemberOnly) {
            throw new Error('أنت معين كعضو في الفريق (للقراءة فقط)؛ قبول التذكرة وتعديل حالتها مقتصر على قائد الفريق فقط');
          }
          throw new Error('هذه التذكرة معينة لمهندس آخر ولا يمكنك قبولها');
        }
        toStatus = 'in_progress';
        if (!leaderId) {
          const claimedId = payload.technicianId || this.currentUser?.employee_id || this.currentUser?.id || null;
          ticket.assigned_technician_id = claimedId;
          ticket.assigned_technician_ids = claimedId ? [claimedId] : [];
        }
        break;

      case 'request_parts':
        if (!isEngineerRole) {
          throw new Error('طلب قطع الغيار مقتصر على المهندس المعين فقط');
        }
        if (leaderId && !isLeaderActor) {
          throw new Error('صلاحية طلب قطع الغيار والتعديل مقتصرة على قائد الفريق فقط (التذكرة للقراءة فقط لباقي أعضاء الفريق)');
        }
        toStatus = 'awaiting_parts_approval';
        if (payload.partLines && payload.partLines.length > 0) {
          const mergedMap = new Map<string, number>();
          payload.partLines.forEach((l) => {
            if (!l.itemId) return;
            const prev = mergedMap.get(l.itemId) || 0;
            mergedMap.set(l.itemId, prev + Math.max(1, Number(l.requestedQty) || 1));
          });
          const mergedLines = Array.from(mergedMap.entries()).map(([itemId, requestedQty]) => ({
            itemId,
            requestedQty,
          }));

          const existingPending = this.ticketPartRequests.find(
            (pr) => pr.ticket_id === ticketId && pr.status === 'pending'
          );

          if (existingPending) {
            existingPending.lines = mergedLines.map((l) => ({
              id: generateUUID(),
              request_id: existingPending.id,
              inventory_item_id: l.itemId,
              quantity_requested: l.requestedQty,
              quantity_approved: null,
              quantity_issued: 0,
            }));
            this.enqueueSync(
              'ticket_part_requests',
              existingPending.id,
              'update',
              existingPending,
              existingPending.server_version
            );
          } else {
            const reqId = generateUUID();
            const partReq: TicketPartRequest = {
              id: reqId,
              ticket_id: ticketId,
              requested_by: this.currentUser?.id || 'tech',
              status: 'pending',
              submitted_at: now,
              server_version: 0,
              lines: mergedLines.map((l) => ({
                id: generateUUID(),
                request_id: reqId,
                inventory_item_id: l.itemId,
                quantity_requested: l.requestedQty,
                quantity_approved: null,
                quantity_issued: 0,
              })),
            };
            this.ticketPartRequests.push(partReq);
            this.enqueueSync('ticket_part_requests', reqId, 'create', partReq, 0);

            // Alert approval authority
            this.addNotification({
              user_id: 'emp-005',
              title: `طلب قطع غيار للتذكرة ${ticket.ticket_number}`,
              message: `طلب مهندس الصيانة قطع غيار بحاجة لاعتمادك.`,
              type: 'warning',
              reference_id: ticketId,
            });
          }
        }
        break;

      case 'approve_parts':
      case 'partial_approve_parts':
        if (role !== 'system_admin') {
          throw new Error('فقط مدير النظام (System Admin) يملك صلاحية اعتماد قطع الغيار');
        }
        toStatus = action === 'approve_parts' ? 'parts_approved' : 'parts_partially_approved';

        // Auto-reserve approved items in inventory as per plan.md section 10.1
        const pendingReq = this.ticketPartRequests.find((pr) => pr.ticket_id === ticketId && pr.status === 'pending');
        if (pendingReq) {
          pendingReq.status = action === 'approve_parts' ? 'approved' : 'partially_approved';
          pendingReq.reviewed_by = this.currentUser?.id || 'admin';
          pendingReq.reviewed_at = now;
          pendingReq.review_notes = payload.comment || (action === 'approve_parts' ? 'تم الاعتماد الكامل لقطع الغيار' : 'تم الاعتماد الجزئي لقطع الغيار');

          pendingReq.lines?.forEach((line) => {
            const matchedParam = payload.partLines?.find((p) => p.itemId === line.inventory_item_id);
            const approvedQty = matchedParam?.approvedQty !== undefined
              ? matchedParam.approvedQty
              : (action === 'approve_parts' ? line.quantity_requested : line.quantity_requested);
            line.quantity_approved = approvedQty;
            if (approvedQty > 0) {
              const defaultLoc = this.stockLocations[0]?.id || 'loc-001';
              try {
                this.recordTransaction({
                  item_id: line.inventory_item_id,
                  location_id: defaultLoc,
                  transaction_type: 'reservation',
                  quantity: approvedQty,
                  reference_type: 'ticket',
                  reference_id: ticketId,
                  notes: `حجز لتذكرة صيانة ${ticket.ticket_number}`,
                  created_by: this.currentUser?.id || 'admin',
                });
              } catch (e) {
                console.warn('Reservation warning:', e);
              }
            }
          });
          this.enqueueSync('ticket_part_requests', pendingReq.id, 'update', pendingReq, pendingReq.server_version);
        }
        break;

      case 'reject_parts':
        if (role !== 'system_admin') {
          throw new Error('فقط مدير النظام (System Admin) يملك صلاحية إرجاع أو رفض طلب قطع الغيار');
        }
        toStatus = 'parts_rejected';
        const pendingReqReject = this.ticketPartRequests.find((pr) => pr.ticket_id === ticketId && pr.status === 'pending');
        if (pendingReqReject) {
          pendingReqReject.status = 'rejected';
          pendingReqReject.reviewed_by = this.currentUser?.id || 'admin';
          pendingReqReject.reviewed_at = now;
          pendingReqReject.review_notes = payload.returnReason || payload.comment || 'تم إرجاع طلب قطع الغيار للمراجعة من قبل مدير النظام';
          this.enqueueSync('ticket_part_requests', pendingReqReject.id, 'update', pendingReqReject, pendingReqReject.server_version);
        }
        ticket.return_reason = payload.returnReason || payload.comment || 'تم إرجاع طلب قطع الغيار للمراجعة والتعديل';
        break;

      case 'submit_completion':
        if (!isEngineerRole) {
          throw new Error('تقديم إشعار انتهاء الصيانة مقتصر على المهندس المعين فقط');
        }
        if (leaderId && !isLeaderActor) {
          throw new Error('تقديم إشعار انتهاء الصيانة مقتصر على قائد الفريق فقط (التذكرة للقراءة فقط لباقي أعضاء الفريق)');
        }
        toStatus = 'completion_submitted';
        ticket.completion_summary = payload.completionSummary || payload.comment || 'تم الانتهاء من أعمال الصيانة بنجاح';
        // Issue all unissued approved reserved parts permanently from stock
        const approvedReqs = this.ticketPartRequests.filter(
          (pr) => pr.ticket_id === ticketId && (pr.status === 'approved' || pr.status === 'partially_approved')
        );
        if (approvedReqs.length > 0) {
          const defaultLoc = this.stockLocations[0]?.id || 'loc-001';
          approvedReqs.forEach((approvedReq) => {
            approvedReq.lines?.forEach((l) => {
              const qty = l.quantity_approved || 0;
              const remainingQty = Math.max(0, qty - (l.quantity_issued || 0));
              if (remainingQty > 0) {
                try {
                  this.recordTransaction({
                    item_id: l.inventory_item_id,
                    location_id: defaultLoc,
                    transaction_type: 'issue',
                    quantity: remainingQty,
                    reference_type: 'ticket',
                    reference_id: ticketId,
                    notes: `صرف فعلي لقطع صيانة التذكرة ${ticket.ticket_number}`,
                    created_by: this.currentUser?.id || 'tech',
                  });
                  l.quantity_issued = qty;
                } catch (e) {
                  console.warn('Issue tx warning', e);
                }
              }
            });
          });
        }
        break;

      case 'approve_completion':
        if (role !== 'system_admin' && role !== 'approval_authority') {
          throw new Error('فقط صاحب صلاحية الاعتماد أو مدير النظام يمكنه إغلاق التذكرة وتقييم جودة الإنجاز');
        }
        if (payload.rating === undefined || payload.rating < 0 || payload.rating > 10) {
          throw new Error('التقييم إلزامي لإغلاق التذكرة ويجب أن يكون بين 0 و 10 نقاط');
        }
        toStatus = 'completed';
        ticket.completion_rating = payload.rating;
        // In-App Notification to requester as per Section 10.2
        this.addNotification({
          user_id: ticket.requester_employee_id,
          title: `تم إغلاق البلاغ بنجاح: ${ticket.ticket_number}`,
          message: `تم اعتماد إنجاز البلاغ بنجاح بتقييم ${payload.rating}/10. شكراً لتعاونكم.`,
          type: 'success',
          reference_id: ticket.id,
        });
        break;

      case 'return_for_revision':
        if (role !== 'system_admin' && role !== 'approval_authority') {
          throw new Error('فقط صاحب صلاحية الاعتماد يمكنه إعادة التذكرة للمراجعة واستكمال الملاحظات');
        }
        if (!payload.returnReason || payload.returnReason.trim() === '') {
          throw new Error('سبب الإرجاع إلزامي لتوجيه المهندس بما يلزم');
        }
        toStatus = 'returned_for_revision';
        ticket.return_reason = payload.returnReason;
        break;

      case 'cancel':
        if (role !== 'system_admin') {
          throw new Error('إلغاء العملية مقصور على صلاحية مدير النظام فقط');
        }
        toStatus = 'cancelled';
        // Release any unissued reserved inventory parts if cancellation happens after approval
        const reservedReqs = this.ticketPartRequests.filter(
          (pr) => pr.ticket_id === ticketId && (pr.status === 'approved' || pr.status === 'partially_approved')
        );
        reservedReqs.forEach((reservedReq) => {
          reservedReq.lines?.forEach((line) => {
            const unissuedQty = Math.max(0, (line.quantity_approved || 0) - (line.quantity_issued || 0));
            if (unissuedQty > 0) {
              const bal = this.inventoryBalances.find((b) => b.item_id === line.inventory_item_id);
              if (bal) {
                bal.quantity_reserved = Math.max(0, bal.quantity_reserved - unissuedQty);
              }
            }
          });
        });
        break;

      case 'resubmit':
        if (!isEngineerRole) {
          throw new Error('لا يملك مدير النظام صلاحية إعادة التذكرة إلى قيد التنفيذ؛ المهندس فقط يقوم بذلك');
        }
        if (leaderId && !isLeaderActor) {
          throw new Error('استئناف العمل مقتصر على قائد الفريق فقط (التذكرة للقراءة فقط لباقي أعضاء الفريق)');
        }
        toStatus = 'in_progress';
        break;
    }

    ticket.status = toStatus;
    ticket.updated_at = now;

    this.addTicketHistory(ticketId, fromStatus, toStatus, action, payload.comment || payload.returnReason || 'تغيير حالة التذكرة');
    this.logAudit('TRANSITION', 'maintenance_tickets', ticketId, { status: fromStatus }, { status: toStatus, action });
    this.enqueueSync('maintenance_tickets', ticketId, 'update', ticket, ticket.server_version);
    this.notify();
    return ticket;
  }

  public updatePendingPartRequest(
    ticketId: string,
    partLines: { itemId: string; requestedQty: number }[]
  ): MaintenanceTicket {
    this.assertOnline('تعديل طلب قطع الغيار المعلق');
    const ticket = this.tickets.find((t) => t.id === ticketId);
    if (!ticket) throw new Error('التذكرة غير موجودة');

    if (ticket.status !== 'awaiting_parts_approval') {
      throw new Error('لا يمكن تعديل طلب قطع الغيار بعد اعتماد المدير للطلب أو تغيير حالة التذكرة');
    }

    const role = this.currentUser?.role || 'system_admin';
    const isEngineerRole = role === 'network_engineer' || role === 'support_engineer';
    if (!isEngineerRole) {
      throw new Error('تعديل وإضافة أصناف طلب قطع الغيار المعلق مقتصر على المهندس المعين فقط');
    }

    const actorIds = new Set(
      [this.currentUser?.employee_id, this.currentUser?.id].filter(Boolean) as string[]
    );
    const techIds = this.getTicketTechnicianIds(ticket);
    const leaderId = techIds[0] || null;
    if (leaderId && !actorIds.has(leaderId)) {
      throw new Error('صلاحية تعديل طلب قطع الغيار مقتصرة على قائد الفريق المعين فقط');
    }

    const pendingReq = this.ticketPartRequests.find(
      (pr) => pr.ticket_id === ticketId && pr.status === 'pending'
    );
    if (!pendingReq) {
      throw new Error('لا يوجد طلب قطع غيار معلق قيد انتظار الاعتماد حالياً');
    }

    const mergedMap = new Map<string, number>();
    partLines.forEach((l) => {
      if (!l.itemId) return;
      const prev = mergedMap.get(l.itemId) || 0;
      mergedMap.set(l.itemId, prev + Math.max(1, Number(l.requestedQty) || 1));
    });
    const mergedLines = Array.from(mergedMap.entries()).map(([itemId, requestedQty]) => ({
      itemId,
      requestedQty,
    }));

    if (mergedLines.length === 0) {
      throw new Error('يجب أن يحتوي طلب قطع الغيار على صنف واحد على الأقل');
    }

    const now = Date.now();
    pendingReq.lines = mergedLines.map((l) => ({
      id: generateUUID(),
      request_id: pendingReq.id,
      inventory_item_id: l.itemId,
      quantity_requested: l.requestedQty,
      quantity_approved: null,
      quantity_issued: 0,
    }));

    ticket.updated_at = now;
    this.addTicketHistory(
      ticketId,
      'awaiting_parts_approval',
      'awaiting_parts_approval',
      'update_pending_parts',
      `تعديل وتحديث أصناف طلب قطع الغيار المعلق (${mergedLines.length} أصناف) قبل اعتماد المدير`
    );
    this.logAudit('UPDATE', 'ticket_part_requests', pendingReq.id, null, pendingReq);
    this.enqueueSync(
      'ticket_part_requests',
      pendingReq.id,
      'update',
      pendingReq,
      pendingReq.server_version
    );
    this.enqueueSync('maintenance_tickets', ticketId, 'update', ticket, ticket.server_version);
    this.notify();
    return this.getTicketById(ticketId) || ticket;
  }

  public addTicketHistory(ticketId: string, from_status: TicketStatus | null, to_status: TicketStatus, action: string, comment?: string) {
    const hist: TicketStatusHistory = {
      id: generateUUID(),
      ticket_id: ticketId,
      from_status,
      to_status,
      action,
      comment: comment || null,
      actor_user_id: this.currentUser?.id || 'admin',
      created_at: Date.now(),
    };
    this.ticketHistories.unshift(hist);
  }

  public getTicketHistories(ticketId: string): TicketStatusHistory[] {
    return this.ticketHistories.filter((h) => h.ticket_id === ticketId);
  }

  // --- Notifications ---
  public getNotifications(): InAppNotification[] {
    return this.notifications;
  }

  public addNotification(notif: Omit<InAppNotification, 'id' | 'is_read' | 'created_at'>) {
    const item: InAppNotification = {
      ...notif,
      id: generateUUID(),
      is_read: false,
      created_at: Date.now(),
    };
    this.notifications.unshift(item);
    this.notify();
  }

  public markNotificationAsRead(id: string) {
    const n = this.notifications.find((i) => i.id === id);
    if (n) {
      n.is_read = true;
      this.notify();
    }
  }

  // --- Sync Operations & Queue (Section 6 & 10) ---
  /**
   * Returns sync queue isolated strictly for the current logged-in user
   * so multiple users sharing the same phone do not see each other's operations.
   */
  private isQueueItemForCurrentUser(q: SyncQueueItem): boolean {
    if (!this.currentUser) return false;
    if (!q.user_id) return true; // Legacy fallback
    const myId = this.currentUser.id;
    const myEmpId = this.currentUser.employee_id;
    if (q.user_id === myId || q.user_id === myEmpId) return true;
    if (
      this.currentUser.role === 'system_admin' &&
      (q.user_id === 'usr-admin-system' ||
        q.user_id === 'emp-admin-system' ||
        q.user_id === 'system_admin' ||
        q.user_id === 'admin')
    ) {
      return true;
    }
    return false;
  }

  public getSyncQueue(): SyncQueueItem[] {
    if (!this.currentUser) return [];
    return this.syncQueue.filter((q) => this.isQueueItemForCurrentUser(q));
  }

  public getSyncStats(): { pending: number; syncing: number; synced: number; conflict: number; failed: number; lastSyncAt: string } {
    const userQueue = this.getSyncQueue();
    return {
      pending: userQueue.filter((q) => q.status === 'pending').length,
      syncing: userQueue.filter((q) => q.status === 'syncing').length,
      synced: userQueue.filter((q) => q.status === 'synced').length,
      conflict: userQueue.filter((q) => q.status === 'conflict').length,
      failed: userQueue.filter((q) => q.status === 'failed').length,
      lastSyncAt: this.metadata.last_sync_at || 'لم تتم المزامنة بعد',
    };
  }

  public clearSyncedQueue() {
    this.syncQueue = this.syncQueue.filter((q) => {
      if (this.isQueueItemForCurrentUser(q) && q.status === 'synced') return false;
      return true;
    });
    this.notify();
  }

  public retryQueueItem(id: string) {
    const item = this.syncQueue.find((q) => q.id === id);
    if (item) {
      item.status = 'pending';
      item.attempt_count = 0;
      item.last_error = null;
      this.notify();
    }
  }

  public discardQueueItem(id: string) {
    const idx = this.syncQueue.findIndex((q) => q.id === id);
    if (idx !== -1) {
      this.logAudit('DISCARD_SYNC_OP', 'sync_queue', id, this.syncQueue[idx], null);
      this.syncQueue.splice(idx, 1);
      this.notify();
    }
  }

  public resolveConflict(queueId: string, choice: 'keep_mine' | 'keep_server' | 'manual', manualPayload?: any) {
    const item = this.syncQueue.find((q) => q.id === queueId);
    if (!item) return;

    if (choice === 'keep_mine') {
      item.status = 'pending';
      item.base_server_version += 1;
    } else if (choice === 'keep_server') {
      item.status = 'synced';
    } else if (choice === 'manual' && manualPayload) {
      item.payload_json = JSON.stringify(manualPayload);
      item.status = 'pending';
      item.base_server_version += 1;
    }
    this.notify();
  }

  /**
   * One-way Server -> Phone download sync for all system data.
   * Can be invoked automatically during login / splash screen, or manually from the top bar.
   */
  public async syncFromServerToPhone(): Promise<{
    success: boolean;
    pulled: number;
    details: Record<string, number>;
    errors?: string[];
    error?: string;
  }> {
    if (!this.isOnline()) {
      return { success: false, pulled: 0, details: {}, error: 'الجهاز في وضع عدم الاتصال (Offline)' };
    }

    let pulledCount = 0;
    const details: Record<string, number> = {};
    const errors: string[] = [];

    try {
      const getProtectedIds = (entityType: string): Set<string> => {
        return new Set(
          this.syncQueue
            .filter(
              (q) =>
                q.entity_type === entityType &&
                (q.status === 'pending' || q.status === 'syncing' || q.status === 'conflict')
            )
            .map((q) => q.entity_id)
        );
      };

      const collectionsToPull: Array<{
        name: string;
        label: string;
        handler: (docs: any[]) => void;
      }> = [
        {
          name: 'organizational_units',
          label: 'الوحدات التنظيمية',
          handler: (docs) => {
            const protectedIds = getProtectedIds('organizational_units');
            docs.forEach((serverDoc) => {
              if (protectedIds.has(serverDoc.id)) return;
              const idx = this.orgUnits.findIndex((u) => u.id === serverDoc.id);
              if (idx !== -1) {
                if ((this.orgUnits[idx].updated_at || 0) > (serverDoc.updated_at || 0)) return;
                this.orgUnits[idx] = { ...this.orgUnits[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.orgUnits.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'job_positions',
          label: 'المسميات الوظيفية',
          handler: (docs) => {
            const protectedIds = getProtectedIds('job_positions');
            docs.forEach((serverDoc) => {
              if (protectedIds.has(serverDoc.id)) return;
              const idx = this.jobPositions.findIndex((p) => p.id === serverDoc.id);
              if (idx !== -1) {
                if ((this.jobPositions[idx].updated_at || 0) > (serverDoc.updated_at || 0)) return;
                this.jobPositions[idx] = { ...this.jobPositions[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.jobPositions.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'employees',
          label: 'بيانات الموظفين',
          handler: (docs) => {
            const pendingEmpIds = getProtectedIds('employees');
            docs.forEach((serverDoc) => {
              if (pendingEmpIds.has(serverDoc.id)) return;
              let idx = this.employees.findIndex((e) => e.id === serverDoc.id);

              if (idx === -1) {
                const sPhone = serverDoc.phone_number?.trim();
                const sCode = serverDoc.employee_code?.trim().toUpperCase();
                const sName = serverDoc.full_name?.trim();

                idx = this.employees.findIndex(
                  (e) =>
                    (sPhone && e.phone_number?.trim() === sPhone && sPhone !== '+966500000000' && sPhone !== '+96650000000') ||
                    (sCode && e.employee_code?.trim().toUpperCase() === sCode) ||
                    (sName && e.full_name?.trim() === sName)
                );
              }

              if (idx !== -1) {
                if (pendingEmpIds.has(this.employees[idx].id)) return;
                if ((this.employees[idx].updated_at || 0) > (serverDoc.updated_at || 0)) return;
                this.employees[idx] = { ...this.employees[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.employees.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'users',
          label: 'حسابات المستخدمين',
          handler: (docs) => {
            const protectedIds = getProtectedIds('users');
            docs.forEach((serverDoc) => {
              if (protectedIds.has(serverDoc.id)) return;
              let idx = this.users.findIndex((u) => u.id === serverDoc.id || u.employee_id === serverDoc.employee_id);
              if (idx !== -1) {
                if (protectedIds.has(this.users[idx].id)) return;
                if ((this.users[idx].updated_at || 0) > (serverDoc.updated_at || 0)) return;
                this.users[idx] = { ...this.users[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.users.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'asset_types',
          label: 'أنواع الأصول',
          handler: (docs) => {
            const protectedIds = getProtectedIds('asset_types');
            docs.forEach((serverDoc) => {
              if (protectedIds.has(serverDoc.id)) return;
              const idx = this.assetTypes.findIndex((t) => t.id === serverDoc.id);
              if (idx !== -1) {
                this.assetTypes[idx] = { ...this.assetTypes[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.assetTypes.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'asset_field_definitions',
          label: 'تعريفات حقول الأصول',
          handler: (docs) => {
            const protectedIds = getProtectedIds('asset_field_definitions');
            docs.forEach((serverDoc) => {
              if (protectedIds.has(serverDoc.id)) return;
              const idx = this.fieldDefinitions.findIndex((f) => f.id === serverDoc.id);
              if (idx !== -1) {
                this.fieldDefinitions[idx] = { ...this.fieldDefinitions[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.fieldDefinitions.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'asset_field_options',
          label: 'خيارات حقول الأصول',
          handler: (docs) => {
            const protectedIds = getProtectedIds('asset_field_options');
            docs.forEach((serverDoc) => {
              if (protectedIds.has(serverDoc.id)) return;
              const idx = this.fieldOptions.findIndex((o) => o.id === serverDoc.id);
              if (idx !== -1) {
                this.fieldOptions[idx] = { ...this.fieldOptions[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.fieldOptions.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'assets',
          label: 'العهدة والأصول التقنية',
          handler: (docs) => {
            const pendingAssetIds = getProtectedIds('assets');
            docs.forEach((serverDoc) => {
              if (pendingAssetIds.has(serverDoc.id)) return;
              const idx = this.assets.findIndex((a) => a.id === serverDoc.id);
              if (idx !== -1) {
                if ((this.assets[idx].updated_at || 0) > (serverDoc.updated_at || 0)) return;
                this.assets[idx] = { ...this.assets[idx], ...serverDoc, is_synced: true };
              } else if (!serverDoc.is_deleted) {
                this.assets.push({ ...serverDoc, is_synced: true });
              }
            });
          },
        },
        {
          name: 'maintenance_tickets',
          label: 'تذاكر وبلاغات الصيانة',
          handler: (docs) => {
            const pendingTicketIds = getProtectedIds('maintenance_tickets');
            docs.forEach((serverDoc) => {
              if (pendingTicketIds.has(serverDoc.id)) return;
              const cleanServer = this.normalizeTicketRecord(serverDoc);
              const idx = this.tickets.findIndex((t) => t.id === cleanServer.id);
              if (idx !== -1) {
                const localTicket = this.tickets[idx];
                if ((localTicket.updated_at || 0) > (cleanServer.updated_at || 0)) return;
                // Strictly replace assignment fields from server snapshot so local and server halves NEVER mix
                this.tickets[idx] = this.normalizeTicketRecord({
                  ...localTicket,
                  ...cleanServer,
                  assigned_technician_id: cleanServer.assigned_technician_id,
                  assigned_technician_ids: cleanServer.assigned_technician_ids,
                });
              } else if (!cleanServer.is_deleted) {
                this.tickets.push(cleanServer);
              }
            });
          },
        },
        {
          name: 'ticket_histories',
          label: 'سجلات تحديثات البلاغات',
          handler: (docs) => {
            docs.forEach((serverDoc) => {
              const idx = this.ticketHistories.findIndex((h) => h.id === serverDoc.id);
              if (idx !== -1) {
                this.ticketHistories[idx] = { ...this.ticketHistories[idx], ...serverDoc };
              } else {
                this.ticketHistories.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'ticket_part_requests',
          label: 'طلبات قطع الغيار للبلاغات',
          handler: (docs) => {
            const pendingPartIds = getProtectedIds('ticket_part_requests');
            docs.forEach((serverDoc) => {
              if (pendingPartIds.has(serverDoc.id)) return;
              const idx = this.ticketPartRequests.findIndex((p) => p.id === serverDoc.id);
              if (idx !== -1) {
                const localPr = this.ticketPartRequests[idx];
                const localTs = localPr.reviewed_at || localPr.submitted_at || 0;
                const serverTs = serverDoc.reviewed_at || serverDoc.submitted_at || 0;
                if (localTs > serverTs) return;
                this.ticketPartRequests[idx] = { ...localPr, ...serverDoc };
              } else {
                this.ticketPartRequests.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'inventory_categories',
          label: 'تصنيفات المخزون',
          handler: (docs) => {
            docs.forEach((serverDoc) => {
              const idx = this.inventoryCategories.findIndex((c) => c.id === serverDoc.id);
              if (idx !== -1) {
                this.inventoryCategories[idx] = { ...this.inventoryCategories[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.inventoryCategories.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'inventory_items',
          label: 'أصناف وقطع المخزون',
          handler: (docs) => {
            docs.forEach((serverDoc) => {
              const idx = this.inventoryItems.findIndex((i) => i.id === serverDoc.id);
              if (idx !== -1) {
                this.inventoryItems[idx] = { ...this.inventoryItems[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.inventoryItems.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'inventory_stock_locations',
          label: 'مستودعات ومواقع التخزين',
          handler: (docs) => {
            docs.forEach((serverDoc) => {
              const idx = this.stockLocations.findIndex((l) => l.id === serverDoc.id);
              if (idx !== -1) {
                this.stockLocations[idx] = { ...this.stockLocations[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.stockLocations.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'inventory_balances',
          label: 'أرصدة المخزون',
          handler: (docs) => {
            docs.forEach((serverDoc) => {
              const idx = this.inventoryBalances.findIndex(
                (b) => b.item_id === serverDoc.item_id && b.location_id === serverDoc.location_id
              );
              if (idx !== -1) {
                this.inventoryBalances[idx] = { ...this.inventoryBalances[idx], ...serverDoc };
              } else {
                this.inventoryBalances.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'inventory_transactions',
          label: 'حركات وسجلات المخزون',
          handler: (docs) => {
            docs.forEach((serverDoc) => {
              const idx = this.inventoryTransactions.findIndex((tx) => tx.id === serverDoc.id);
              if (idx !== -1) {
                this.inventoryTransactions[idx] = { ...this.inventoryTransactions[idx], ...serverDoc };
              } else {
                this.inventoryTransactions.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'software_licenses',
          label: 'تراخيص البرمجيات',
          handler: (docs) => {
            docs.forEach((serverDoc) => {
              const idx = this.softwareLicenses.findIndex((s) => s.id === serverDoc.id);
              if (idx !== -1) {
                this.softwareLicenses[idx] = { ...this.softwareLicenses[idx], ...serverDoc };
              } else if (!serverDoc.is_deleted) {
                this.softwareLicenses.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'audit_logs',
          label: 'سجلات التدقيق والعمليات',
          handler: (docs) => {
            docs.forEach((serverDoc) => {
              const idx = this.auditLogs.findIndex((l) => l.id === serverDoc.id);
              if (idx !== -1) {
                this.auditLogs[idx] = { ...this.auditLogs[idx], ...serverDoc };
              } else {
                this.auditLogs.push(serverDoc);
              }
            });
          },
        },
        {
          name: 'in_app_notifications',
          label: 'التنبيهات والإشعارات',
          handler: (docs) => {
            docs.forEach((serverDoc) => {
              const idx = this.notifications.findIndex((n) => n.id === serverDoc.id);
              if (idx !== -1) {
                this.notifications[idx] = { ...this.notifications[idx], ...serverDoc };
              } else {
                this.notifications.push(serverDoc);
              }
            });
          },
        },
      ];

      const restEndpoint = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents:runQuery?key=${firebaseConfig.apiKey}`;

      const decodeFirestoreVal = (val: any): any => {
        if (!val) return null;
        if ('stringValue' in val) return val.stringValue;
        if ('integerValue' in val) return Number(val.integerValue);
        if ('doubleValue' in val) return Number(val.doubleValue);
        if ('booleanValue' in val) return val.booleanValue;
        if ('nullValue' in val) return null;
        if ('timestampValue' in val) return val.timestampValue;
        if ('arrayValue' in val) return (val.arrayValue.values || []).map(decodeFirestoreVal);
        if ('mapValue' in val) {
          const res: Record<string, any> = {};
          for (const [k, v] of Object.entries(val.mapValue.fields || {})) {
            res[k] = decodeFirestoreVal(v);
          }
          return res;
        }
        return val;
      };

      const decodeDoc = (docData: any): any => {
        const id = docData.name.split('/').pop();
        const res: Record<string, any> = { id };
        if (docData.fields) {
          for (const [k, v] of Object.entries(docData.fields)) {
            res[k] = decodeFirestoreVal(v);
          }
        }
        return res;
      };

      const fetchCollectionDocs = async (item: (typeof collectionsToPull)[0]) => {
        try {
          let docs: any[] = [];
          let restSucceeded = false;

          // Primary Strategy: Ultra-fast Firestore REST Query (100% CORS-friendly, zero SDK hanging)
          try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 10000);
            const response = await fetch(restEndpoint, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                structuredQuery: {
                  from: [{ collectionId: item.name }],
                },
              }),
              signal: controller.signal,
            });
            clearTimeout(timeoutId);

            if (response.ok) {
              restSucceeded = true;
              const data = await response.json();
              if (Array.isArray(data)) {
                docs = data
                  .filter((d: any) => d.document && !d.document.name.split('/').pop().startsWith('_schema_init'))
                  .map((d: any) => decodeDoc(d.document));
              }
            } else {
              console.warn(`[Sync REST] non-200 for ${item.name}:`, response.status);
            }
          } catch (restErr) {
            console.warn(`[Sync REST] error for ${item.name}:`, restErr);
          }

          // Secondary Fallback: Firebase SDK getDocs only if REST request failed
          if (!restSucceeded) {
            try {
              const colRef = collection(firestoreDb, item.name);
              const snap = await getDocs(colRef);
              if (snap && !snap.empty) {
                snap.forEach((d: any) => {
                  if (!d.id.startsWith('_schema_init')) {
                    docs.push({ ...d.data(), id: d.id });
                  }
                });
              }
            } catch (sdkErr: any) {
              console.warn(`[Sync SDK] error for ${item.name}:`, sdkErr);
            }
          }

          if (docs.length > 0) {
            item.handler(docs);
            details[item.label] = docs.length;
            pulledCount += docs.length;
            console.log(`[Sync] Successfully pulled ${docs.length} docs from ${item.name} (${item.label})`);
          }
        } catch (colErr: any) {
          console.warn(`[Sync] Could not pull collection ${item.name}:`, colErr);
          errors.push(`${item.label}: ${colErr.message || 'فشل الجلب'}`);
        }
      };

      // Execute collections in controlled sequence to prevent watch stream congestion
      for (const item of collectionsToPull) {
        await fetchCollectionDocs(item);
      }

      // Re-hydrate currentUser profile if updated from server
      if (this.currentUser) {
        const refreshedUser =
          this.users.find((u) => u.id === this.currentUser!.id) ||
          this.users.find((u) => u.employee_id === this.currentUser!.employee_id) ||
          (this.currentUser.role === 'system_admin'
            ? this.users.find((u) => u.role === 'system_admin' && !u.is_deleted)
            : undefined);
        if (refreshedUser) {
          const emp = this.employees.find(
            (e) => e.id === (refreshedUser.employee_id || this.currentUser!.employee_id)
          );
          this.currentUser = { ...refreshedUser, employee: emp || this.currentUser.employee };
        }
      }

      this.metadata.last_sync_at = new Date().toISOString();
      this.saveToStorage();
      this.notify();
      return {
        success: pulledCount > 0,
        pulled: pulledCount,
        details,
        errors: errors.length > 0 ? errors : undefined,
        error:
          pulledCount === 0
            ? errors.length > 0
              ? errors.join(', ')
              : 'لم يتم العثور على سجلات في السيرفر السحابي'
            : undefined,
      };
    } catch (err: any) {
      console.warn('Server to phone sync error:', err);
      return { success: false, pulled: pulledCount, details, error: err.message };
    }
  }

  /**
   * Sync Cycle triggered from Top Navbar or Sync Dashboard:
   * 1. Push (Two-Way): Pushes pending mutations created/modified by active user to server.
   * 2. Pull (Server -> Phone): Downloads all collections from server to update local database.
   */
  public async syncNow(): Promise<{
    success: boolean;
    pushed: number;
    pulled: number;
    conflicts: number;
    details?: Record<string, number>;
    error?: string;
  }> {
    if (!this.isOnline()) {
      return {
        success: false,
        pushed: 0,
        pulled: 0,
        conflicts: 0,
        error: 'الجهاز في وضع عدم الاتصال (Offline). يلزم توفر اتصال بالإنترنت لإجراء المزامنة.',
      };
    }

    // 1. Isolate to current user's queue only and process in chronological order (oldest -> newest)
    // so newer mutations always overwrite older ones instead of reverse order!
    const userQueue = this.getSyncQueue();
    const pendingItems = userQueue
      .filter((q) => q.status === 'pending')
      .sort((a, b) => (a.created_at_local || 0) - (b.created_at_local || 0));

    pendingItems.forEach((item) => {
      item.status = 'syncing';
      item.attempt_count += 1;
      item.last_attempt_at = Date.now();
    });
    this.notify();

    let pushed = 0;
    let conflicts = 0;

    for (const op of pendingItems) {
      try {
        let payload: any = {};
        try {
          payload = JSON.parse(op.payload_json);
        } catch {
          payload = {};
        }

        const cleanPayload =
          op.entity_type === 'maintenance_tickets' && op.operation_type !== 'soft_delete'
            ? this.normalizeTicketRecord(payload)
            : this.stripUndefinedDeep(payload);

        const docRef = doc(firestoreDb, op.entity_type, op.entity_id);
        if (op.operation_type === 'soft_delete') {
          await setDoc(docRef, { ...cleanPayload, is_deleted: true, _updated_at: Date.now() }, { merge: true });
        } else {
          await setDoc(docRef, { ...cleanPayload, is_deleted: false, _synced_at: Date.now() }, { merge: true });
        }

        op.status = 'synced';
        pushed++;
        this.bumpLocalVersion(op.entity_type, op.entity_id);
        if (op.entity_type === 'assets') {
          this.markAssetAsSynced(op.entity_id);
        }
      } catch (err: any) {
        console.warn('Sync failed for item:', op.id, err);
        op.status = 'failed';
        op.last_error = err.message || 'فشل الاتصال بـ Cloud Firestore';
      }
    }

    // 2. Pull all collections from server to phone (Server -> Phone)
    const pullResult = await this.syncFromServerToPhone();

    this.metadata.last_sync_at = new Date().toISOString();
    this.logAudit('SYNC_CYCLE', 'sync_engine', 'client', null, { pushed, pulled: pullResult.pulled, conflicts });
    this.saveToStorage();
    this.notify();

    return {
      success: pullResult.success || pushed > 0,
      pushed,
      pulled: pullResult.pulled,
      conflicts,
      details: pullResult.details,
      error: pullResult.error,
    };
  }

  private bumpLocalVersion(entityType: string, entityId: string) {
    if (entityType === 'assets') {
      const a = this.assets.find((x) => x.id === entityId);
      if (a) a.server_version += 1;
    } else if (entityType === 'maintenance_tickets') {
      const t = this.tickets.find((x) => x.id === entityId);
      if (t) t.server_version += 1;
    } else if (entityType === 'ticket_part_requests') {
      const pr = this.ticketPartRequests.find((x) => x.id === entityId);
      if (pr) pr.server_version += 1;
    } else if (entityType === 'employees') {
      const e = this.employees.find((x) => x.id === entityId);
      if (e) e.server_version += 1;
    } else if (entityType === 'users') {
      const u = this.users.find((x) => x.id === entityId);
      if (u) u.server_version += 1;
    } else if (entityType === 'organizational_units') {
      const u = this.orgUnits.find((x) => x.id === entityId);
      if (u) u.server_version += 1;
    } else if (entityType === 'inventory_items') {
      const i = this.inventoryItems.find((x) => x.id === entityId);
      if (i) i.server_version += 1;
    }
  }

  public getAuditLogs(): AuditLog[] {
    if (!this.currentUser) return [];
    const myId = this.currentUser.id;
    const myEmpId = this.currentUser.employee_id;
    return this.auditLogs.filter((l) => {
      if (!l.actor_user_id) return true;
      return l.actor_user_id === myId || l.actor_user_id === myEmpId;
    });
  }

  public clearAllData() {
    this.orgUnits = [];
    this.jobPositions = [];
    this.employees = [];
    this.users = [];
    this.assets = [];
    this.inventoryItems = [];
    this.inventoryBalances = [];
    this.inventoryTransactions = [];
    this.softwareLicenses = [];
    this.tickets = [];
    this.ticketHistories = [];
    this.ticketPartRequests = [];
    this.syncQueue = [];
    this.saveToStorage();
    this.notify();
  }
}

export const db = LocalDatabase.getInstance();

export function checkOnlineStatus(operationNameAr?: string): boolean {
  return db.checkOnlineStatus(operationNameAr);
}
