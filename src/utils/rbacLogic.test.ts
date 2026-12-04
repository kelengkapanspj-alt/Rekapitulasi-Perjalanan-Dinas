import assert from 'node:assert/strict';
import test from 'node:test';
import type { UserAccessRecord } from '../types/perjadin';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  canDeletePerjadin,
  canInputPerjadin,
  canManageUsers,
  canReadSharedLedger,
  emailToDocId,
  getInputBlockReason,
  isBootstrappedAdminEmail,
  isValidEmailFormat,
} from './rbacLogic';

function makeAccess(overrides: Partial<UserAccessRecord> = {}): UserAccessRecord {
  return {
    id: 'operator_kemenkeu_go_id',
    email: 'operator@kemenkeu.go.id',
    displayName: 'Budi Operator',
    nipNik: '199001012015011001',
    jabatan: 'Operator Perjalanan Dinas',
    role: 'operator',
    status: 'approved',
    approvedBy: BOOTSTRAPPED_ADMIN_EMAIL,
    ...overrides,
  };
}

test('emailToDocId produces Firestore-safe deterministic IDs matching rules regex', () => {
  assert.equal(emailToDocId('KelengkapanSPJ@gmail.com'), 'kelengkapanspj_gmail_com');
  assert.equal(emailToDocId('  user.name+01@kemenkeu.go.id '), 'user_name_01_kemenkeu_go_id');
  assert.match(emailToDocId('kelengkapanspj@gmail.com'), /^[a-zA-Z0-9_-]+$/);
  assert.equal(isValidEmailFormat('operator@kemenkeu.go.id'), true);
  assert.equal(isValidEmailFormat('invalid-email'), false);
});

test('bootstrapped admin retains Pengguna & Peran management rights', () => {
  assert.equal(isBootstrappedAdminEmail('KELENGKAPANSPJ@gmail.com'), true);
  assert.equal(canManageUsers(BOOTSTRAPPED_ADMIN_EMAIL, true, null), true);
  assert.equal(canManageUsers(BOOTSTRAPPED_ADMIN_EMAIL, false, null), false);

  const promotedAdmin = makeAccess({
    email: 'admin2@kemenkeu.go.id',
    role: 'admin',
    status: 'approved',
  });
  assert.equal(canManageUsers('admin2@kemenkeu.go.id', true, promotedAdmin), true);
  assert.equal(
    canManageUsers('admin2@kemenkeu.go.id', true, { ...promotedAdmin, status: 'pending' }),
    false
  );
  assert.equal(canManageUsers('operator@kemenkeu.go.id', true, makeAccess()), false);
});

test('canInputPerjadin strictly allows only approved Operator Perjalanan Dinas with matching verified email', () => {
  const approvedOp = makeAccess();
  assert.equal(canInputPerjadin('operator@kemenkeu.go.id', true, approvedOp), true);
  assert.equal(canInputPerjadin('OPERATOR@kemenkeu.go.id', true, approvedOp), true);

  // Blocked states
  assert.equal(canInputPerjadin(null, true, approvedOp), false);
  assert.equal(canInputPerjadin('operator@kemenkeu.go.id', false, approvedOp), false);
  assert.equal(canInputPerjadin('other@kemenkeu.go.id', true, approvedOp), false);
  assert.equal(
    canInputPerjadin('operator@kemenkeu.go.id', true, makeAccess({ status: 'pending' })),
    false
  );
  assert.equal(
    canInputPerjadin('operator@kemenkeu.go.id', true, makeAccess({ status: 'suspended' })),
    false
  );
  assert.equal(
    canInputPerjadin('operator@kemenkeu.go.id', true, makeAccess({ role: 'viewer' })),
    false
  );
  assert.equal(
    canInputPerjadin('operator@kemenkeu.go.id', true, makeAccess({ role: 'admin' })),
    false
  );
  assert.equal(canInputPerjadin(BOOTSTRAPPED_ADMIN_EMAIL, true, null), false);
});

test('canReadSharedLedger allows approved members & bootstrapped admin but blocks pending/suspended', () => {
  assert.equal(canReadSharedLedger(BOOTSTRAPPED_ADMIN_EMAIL, true, null), true);
  assert.equal(canReadSharedLedger('operator@kemenkeu.go.id', true, makeAccess()), true);
  assert.equal(
    canReadSharedLedger('viewer@kemenkeu.go.id', true, makeAccess({ email: 'viewer@kemenkeu.go.id', role: 'viewer' })),
    true
  );
  assert.equal(
    canReadSharedLedger('operator@kemenkeu.go.id', true, makeAccess({ status: 'pending' })),
    false
  );
  assert.equal(
    canReadSharedLedger('operator@kemenkeu.go.id', true, makeAccess({ status: 'suspended' })),
    false
  );
});

test('getInputBlockReason returns clear Indonesian guidance for every blocked state', () => {
  assert.match(getInputBlockReason(null, false, null) || '', /Masuk dengan Google/);
  assert.match(
    getInputBlockReason('user@kemenkeu.go.id', true, null) || '',
    /belum terdaftar/
  );
  assert.match(
    getInputBlockReason('user@kemenkeu.go.id', true, makeAccess({ email: 'user@kemenkeu.go.id', status: 'pending' })) || '',
    /menunggu persetujuan/
  );
  assert.match(
    getInputBlockReason('user@kemenkeu.go.id', true, makeAccess({ email: 'user@kemenkeu.go.id', status: 'suspended' })) || '',
    /ditangguhkan/
  );
  assert.equal(
    getInputBlockReason('operator@kemenkeu.go.id', true, makeAccess()),
    null
  );
});

test('canDeletePerjadin allows approved operator and admin while blocking viewer and pending users', () => {
  assert.equal(canDeletePerjadin(BOOTSTRAPPED_ADMIN_EMAIL, true, null), true);
  assert.equal(canDeletePerjadin('operator@kemenkeu.go.id', true, makeAccess()), true);
  assert.equal(
    canDeletePerjadin('viewer@kemenkeu.go.id', true, makeAccess({ email: 'viewer@kemenkeu.go.id', role: 'viewer' })),
    false
  );
  assert.equal(
    canDeletePerjadin('operator@kemenkeu.go.id', true, makeAccess({ status: 'pending' })),
    false
  );
  assert.equal(canDeletePerjadin(null, false, null), false);
});

