/**
 * Firestore Migration Script
 * Populates and initializes all application collections in Cloud Firestore
 */

import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, writeBatch } from 'firebase/firestore';
import fs from 'fs';

const config = JSON.parse(fs.readFileSync('./firebase-applet-config.json', 'utf8'));
const app = initializeApp(config);
const db = getFirestore(app, config.firestoreDatabaseId);

async function runMigration() {
  console.log('--- Starting Firestore Migration ---');
  console.log('Target Project:', config.projectId);
  console.log('Target Database:', config.firestoreDatabaseId);

  const collections = [
    'system_metadata',
    'organizational_units',
    'job_positions',
    'employees',
    'users',
    'asset_types',
    'asset_field_definitions',
    'asset_field_options',
    'assets',
    'maintenance_tickets',
    'ticket_histories',
    'inventory_categories',
    'inventory_items',
    'inventory_stock_locations',
    'inventory_balances',
    'software_licenses',
    'audit_logs',
    'in_app_notifications',
  ];

  const results: Record<string, number> = {};

  // 1. system_metadata
  await setDoc(doc(db, 'system_metadata', 'schema_manifest'), {
    app_id: 'it_tech_supported',
    version: '2.5.0',
    migrated_at: new Date().toISOString(),
    collections_count: collections.length,
    registered_collections: collections,
    schema_status: 'ready',
    environment: 'production',
  });
  results['system_metadata'] = 1;

  // 2. asset_types
  const assetTypes = [
    {
      id: 'at-computer',
      code: 'COMPUTER',
      name_ar: 'حاسوب ومحطة عمل',
      icon_key: 'Laptop',
      sort_order: 1,
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
    {
      id: 'at-printer',
      code: 'PRINTER',
      name_ar: 'طابعة وماكينة تصوير',
      icon_key: 'Printer',
      sort_order: 2,
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
    {
      id: 'at-switch',
      code: 'SWITCH',
      name_ar: 'محول شبكة (سويتش)',
      icon_key: 'Network',
      sort_order: 3,
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
  ];

  for (const at of assetTypes) {
    await setDoc(doc(db, 'asset_types', at.id), at);
  }
  results['asset_types'] = assetTypes.length;

  // 3. employees & users (Admin initial record)
  const adminEmp = {
    id: 'emp-admin-system',
    full_name: 'مدير النظام (المشرف العام)',
    phone_number: '+966500000000',
    employee_code: 'ADMIN-01',
    organizational_unit_id: 'ou-it-dept',
    job_position_id: 'jp-admin',
    is_active: true,
    created_at: Date.now(),
    updated_at: Date.now(),
    server_version: 1,
    is_deleted: false,
  };
  await setDoc(doc(db, 'employees', adminEmp.id), adminEmp);
  results['employees'] = 1;

  const adminUser = {
    id: 'usr-admin-system',
    employee_id: 'emp-admin-system',
    role: 'system_admin',
    failed_attempts: 0,
    locked_until: null,
    must_change_pwd: false,
    created_at: Date.now(),
    updated_at: Date.now(),
    server_version: 1,
    is_deleted: false,
  };
  await setDoc(doc(db, 'users', adminUser.id), adminUser);
  results['users'] = 1;

  // 4. organizational_units (Initial Structure)
  const orgUnits = [
    {
      id: 'ou-it-dept',
      name: 'إدارة تقنية المعلومات والاتصالات',
      parent_unit_id: null,
      unit_type: 'general_admin',
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
    {
      id: 'ou-tech-support',
      name: 'قسم الدعم الفني والصيانة',
      parent_unit_id: 'ou-it-dept',
      unit_type: 'department',
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
    {
      id: 'ou-networks',
      name: 'شعبة الشبكات والبنية التحتية',
      parent_unit_id: 'ou-it-dept',
      unit_type: 'division',
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
  ];
  for (const ou of orgUnits) {
    await setDoc(doc(db, 'organizational_units', ou.id), ou);
  }
  results['organizational_units'] = orgUnits.length;

  // 5. job_positions
  const jobPositions = [
    {
      id: 'jp-admin',
      name: 'مدير إدارة تقنية المعلومات',
      job_type: 'administrative',
      is_department_specific: false,
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
    {
      id: 'jp-net-eng',
      name: 'مهندس شبكات وبنية تحتية',
      job_type: 'technical',
      is_department_specific: false,
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
    {
      id: 'jp-tech-support',
      name: 'أخصائي دعم فني وتشغيل',
      job_type: 'technical',
      is_department_specific: false,
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
  ];
  for (const jp of jobPositions) {
    await setDoc(doc(db, 'job_positions', jp.id), jp);
  }
  results['job_positions'] = jobPositions.length;

  // 6. inventory_categories & stock_locations
  const invCategories = [
    {
      id: 'cat-spares',
      name_ar: 'قطع غيار حواسيب وشاشات',
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
    {
      id: 'cat-cables',
      name_ar: 'كابلات وملحقات شبكية',
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
  ];
  for (const cat of invCategories) {
    await setDoc(doc(db, 'inventory_categories', cat.id), cat);
  }
  results['inventory_categories'] = invCategories.length;

  const stockLocations = [
    {
      id: 'loc-main-store',
      name_ar: 'المستودع التقني المركزي',
      location_code: 'STORE-MAIN-01',
      is_active: true,
      created_at: Date.now(),
      updated_at: Date.now(),
      server_version: 1,
      is_deleted: false,
    },
  ];
  for (const loc of stockLocations) {
    await setDoc(doc(db, 'inventory_stock_locations', loc.id), loc);
  }
  results['inventory_stock_locations'] = stockLocations.length;

  // 7. For remaining operational collections, write schema init documents so they immediately appear in the Firestore Console
  const remainingCollections = [
    'asset_field_definitions',
    'asset_field_options',
    'assets',
    'maintenance_tickets',
    'ticket_histories',
    'inventory_items',
    'inventory_balances',
    'software_licenses',
    'audit_logs',
    'in_app_notifications',
  ];

  for (const col of remainingCollections) {
    await setDoc(doc(db, col, '_schema_init'), {
      _is_placeholder: true,
      collection: col,
      initialized_at: new Date().toISOString(),
      status: 'ready_for_records',
    });
    results[col] = 1;
  }

  console.log('--- Migration Completed Successfully ---');
  console.log('Collections initialized in Firestore:');
  for (const [col, count] of Object.entries(results)) {
    console.log(`  ✓ ${col}: ${count} document(s)`);
  }
  process.exit(0);
}

runMigration().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
