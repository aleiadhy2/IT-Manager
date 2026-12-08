/**
 * Cloud Firestore User Data Synchronization Service
 * Scoped strictly to the active user's own data and permissions (Data-Only, No Table/Schema Migration)
 */

import {
  collection,
  doc,
  getDocFromServer,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
} from 'firebase/firestore';
import { db as firestoreDb } from '../firebaseConfig';
import { db as localDb } from '../data/localDb';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
  };
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: localDb.getCurrentUser()?.id || 'anonymous_system',
      email: localDb.getCurrentUser()?.employee?.phone_number || null,
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Validate Firestore connection
 */
export async function testConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(firestoreDb, 'system_metadata', 'connection_test'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firestore offline / check config');
      return false;
    }
    // If doc not found, it still connected successfully
    return true;
  }
}

export interface UserDataSyncResult {
  success: boolean;
  totalDocuments: number;
  totalCollections: number;
  details: Record<string, number>;
  userRole: string;
  userRoleLabel: string;
  userName: string;
  error?: string;
}

export const ROLE_LABELS: Record<string, string> = {
  system_admin: 'مدير النظام',
  network_engineer: 'مهندس شبكات',
  support_engineer: 'مهندس دعم فني',
  specialist_employee: 'موظف مختص (مقدم الطلب)',
  approval_authority: 'صاحب صلاحية الاعتماد',
};

const UI_HYDRATED_KEYS = new Set([
  'requester',
  'technician',
  'technicians',
  'asset',
  'partRequests',
  'user',
  'position',
  'unit',
  'balance',
  'category',
  'license',
  'asset_type',
]);

function sanitizeForFirestore(value: any, isRoot = true): any {
  if (Array.isArray(value)) {
    return value.filter((v) => v !== undefined).map((v) => sanitizeForFirestore(v, false));
  }
  if (value && typeof value === 'object') {
    const cleaned: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v === undefined) continue;
      if (isRoot && UI_HYDRATED_KEYS.has(k)) continue;
      cleaned[k] = sanitizeForFirestore(v, false);
    }
    return cleaned;
  }
  return value;
}

/**
 * Syncs the currently logged-in user's own data to Cloud Firestore.
 * Strictly migrates/synchronizes real records (Data Only - NO table/schema migration).
 * Scoped precisely according to the user's role and identity.
 */
export async function syncUserDataToFirestore(): Promise<UserDataSyncResult> {
  const currentUser = localDb.getCurrentUser();
  const role = currentUser?.role || 'system_admin';
  const myEmpId = currentUser?.employee_id || '';
  const myUserId = currentUser?.id || '';
  const userName = currentUser?.employee?.full_name || 'المستخدم الحالي';
  const userRoleLabel = ROLE_LABELS[role] || role;

  const details: Record<string, number> = {};
  let totalDocs = 0;

  try {
    // 1. Current user account & employee profile (strictly the active user)
    const myUsers = localDb.getUsers().filter((u) => u.id === myUserId);
    const myEmployees = localDb.getEmployees().filter((e) => e.id === myEmpId);

    // 2. Role-scoped Maintenance Tickets (raw unhydrated records so UI objects never leak to Firestore)
    const allTickets = localDb.getRawTickets();
    const myTickets = allTickets.filter((t) => {
      if (role === 'system_admin') {
        // System Admin oversees and syncs all maintenance tickets
        return true;
      }
      if (role === 'specialist_employee') {
        // Tickets requested by this employee only
        return t.requester_employee_id === myEmpId || t.requester_employee_id === myUserId;
      }
      if (role === 'network_engineer' || role === 'support_engineer') {
        // Tickets assigned to this engineer (leader or team member) or unassigned tickets
        const teamIds = Array.isArray(t.assigned_technician_ids)
          ? t.assigned_technician_ids
          : t.assigned_technician_id
          ? [t.assigned_technician_id]
          : [];
        const isAssignedToMe = teamIds.some((id) => id === myEmpId || id === myUserId);
        const isUnassigned = teamIds.length === 0;
        return isAssignedToMe || isUnassigned;
      }
      if (role === 'approval_authority') {
        // Tickets awaiting approval or processed through approval stage
        return (
          t.status === 'awaiting_parts_approval' ||
          t.status === 'parts_approved' ||
          t.status === 'parts_partially_approved' ||
          t.status === 'parts_rejected' ||
          t.status === 'completion_submitted' ||
          t.status === 'completed'
        );
      }
      return false;
    });

    const myTicketIds = new Set(myTickets.map((t) => t.id));
    const myTicketPartRequests = localDb
      .getTicketPartRequests()
      .filter((pr) => myTicketIds.has(pr.ticket_id));

    // 3. Ticket Status Histories for user's tickets
    const myTicketHistories: any[] = [];
    for (const tId of myTicketIds) {
      const histories = localDb.getTicketHistories(tId);
      if (histories && histories.length > 0) {
        myTicketHistories.push(...histories);
      }
    }

    // 4. Assets: strictly assigned to this user (العهدة الشخصية) or referenced by technician's active tickets
    const allAssets = localDb.getAssets();
    const myAssets = allAssets.filter((a) => {
      if (role === 'specialist_employee') {
        // Only assets assigned to this employee (عهدة شخصية)
        return a.assigned_employee_id === myEmpId;
      }
      if (role === 'network_engineer' || role === 'support_engineer') {
        // Assets in personal custody OR assets referenced in user's tickets
        const isCustody = a.assigned_employee_id === myEmpId;
        const isTicketAsset = myTickets.some((t) => t.asset_id === a.id);
        return isCustody || isTicketAsset;
      }
      // For approval authority or admin: personal custody
      return a.assigned_employee_id === myEmpId;
    });

    // 5. Audit Logs for actions taken by this user
    const myAuditLogs = localDb.getAuditLogs().filter(
      (l) => l.actor_user_id === myUserId || l.actor_user_id === myEmpId
    );

    // 6. User's In-app Notifications
    const myNotifications = localDb.getNotifications().filter(
      (n) => n.user_id === myUserId || n.user_id === myEmpId
    );

    // 7. User's Inventory Transactions (requests, returns, or adjustments by user)
    const myTransactions = localDb.getTransactions().filter(
      (tx) =>
        tx.created_by === myUserId ||
        tx.created_by === myEmpId ||
        (tx.reference_id && myTicketIds.has(tx.reference_id))
    );

    // Helper: Push only REAL records (NO schema init / placeholder documents)
    const syncRecordsList = async (
      collectionName: string,
      items: Array<{ id: string } & Record<string, any>>,
      labelAr: string
    ) => {
      if (!items || items.length === 0) {
        // Skip empty collections! NEVER create schema placeholders or dummy documents
        return;
      }

      const chunkSize = 400;
      for (let i = 0; i < items.length; i += chunkSize) {
        const chunk = items.slice(i, i + chunkSize);
        const batch = writeBatch(firestoreDb);
        for (const item of chunk) {
          const docRef = doc(firestoreDb, collectionName, item.id);
          const cleanItem = sanitizeForFirestore(item, true);
          batch.set(
            docRef,
            {
              ...cleanItem,
              _synced_at: Date.now(),
              _synced_by_user_id: myUserId,
              _synced_by_role: role,
            },
            { merge: true }
          );
        }
        await batch.commit();
        if (collectionName === 'assets') {
          for (const item of chunk) {
            localDb.markAssetAsSynced(item.id);
          }
        }
      }

      details[labelAr] = items.length;
      totalDocs += items.length;
    };

    // Perform the sync of user-scoped data ONLY
    await syncRecordsList('users', myUsers, 'بيانات الحساب الشخصي');
    await syncRecordsList('employees', myEmployees, 'بيانات الملف الوظيفي');
    await syncRecordsList('maintenance_tickets', myTickets, 'تذاكر وبلاغات الصيانة الخاصة بك');
    await syncRecordsList('ticket_histories', myTicketHistories, 'سجلات تحديثات البلاغات');
    await syncRecordsList('ticket_part_requests', myTicketPartRequests, 'طلبات قطع الغيار للبلاغات');
    await syncRecordsList('assets', myAssets, 'العهدة والأصول التقنية المخصصة لك');
    await syncRecordsList('inventory_transactions', myTransactions, 'حركات قطع الغيار والمخزون الخاصة بك');
    await syncRecordsList('audit_logs', myAuditLogs, 'سجل العمليات والتدقيق الخاص بك');
    await syncRecordsList('in_app_notifications', myNotifications, 'التنبيهات والإشعارات المستلمة');

    return {
      success: true,
      totalDocuments: totalDocs,
      totalCollections: Object.keys(details).length,
      details,
      userRole: role,
      userRoleLabel,
      userName,
    };
  } catch (err: any) {
    console.error('User data sync to Firestore failed:', err);
    return {
      success: false,
      totalDocuments: 0,
      totalCollections: 0,
      details: {},
      userRole: role,
      userRoleLabel,
      userName,
      error: err.message || 'فشل ترحيل ومزامنة بيانات المستخدم إلى Firestore',
    };
  }
}

// Backward compatibility alias for callers expecting the old export name
export const migrateAllToFirestore = syncUserDataToFirestore;

export interface ServerDataPullResult {
  success: boolean;
  totalDocuments: number;
  totalCollections: number;
  details: Record<string, number>;
  userRole: string;
  userRoleLabel: string;
  userName: string;
  errors?: string[];
  error?: string;
}

/**
 * Downloads and synchronizes all collections from Cloud Firestore into local memory & localStorage.
 */
export async function pullServerDataToLocal(): Promise<ServerDataPullResult> {
  const currentUser = localDb.getCurrentUser();
  const role = currentUser?.role || 'system_admin';
  const userName = currentUser?.employee?.full_name || 'المستخدم الحالي';
  const userRoleLabel = ROLE_LABELS[role] || role;

  const pullRes = await localDb.syncFromServerToPhone();
  return {
    success: pullRes.success,
    totalDocuments: pullRes.pulled,
    totalCollections: Object.keys(pullRes.details || {}).length,
    details: pullRes.details || {},
    userRole: role,
    userRoleLabel,
    userName,
    errors: pullRes.errors,
    error: pullRes.error,
  };
}

/**
 * Pushes individual entity mutation to Firestore
 */
export async function pushEntityToFirestore(
  collectionName: string,
  entityId: string,
  operation: 'create' | 'update' | 'soft_delete',
  payload: any
): Promise<void> {
  const path = `${collectionName}/${entityId}`;
  try {
    const docRef = doc(firestoreDb, collectionName, entityId);
    const cleanPayload = sanitizeForFirestore(payload, true);
    if (operation === 'soft_delete') {
      await setDoc(docRef, { ...cleanPayload, is_deleted: true, _updated_at: Date.now() }, { merge: true });
    } else {
      await setDoc(docRef, { ...cleanPayload, is_deleted: false, _synced_at: Date.now() }, { merge: true });
    }
  } catch (error) {
    handleFirestoreError(error, operation === 'create' ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

/**
 * Pulls a collection from Firestore into local memory
 */
export async function pullCollectionFromFirestore<T extends { id: string }>(
  collectionName: string
): Promise<T[]> {
  try {
    const colRef = collection(firestoreDb, collectionName);
    const snap = await getDocs(colRef);
    const items: T[] = [];
    snap.forEach((d) => {
      const data = d.data() as T;
      if (data && !d.id.startsWith('_schema_init')) {
        items.push({ ...data, id: d.id });
      }
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, collectionName);
    return [];
  }
}
