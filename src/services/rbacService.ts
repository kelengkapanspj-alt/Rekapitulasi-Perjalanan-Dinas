import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  PerjadinEntry,
  RekapitulasiMeta,
  UserAccessRecord,
  UserApprovalStatus,
  UserRole,
} from '../types/perjadin';
import { createEmptyEntry, sanitizeOfficialMeta } from '../utils/perjadinLogic';
import {
  emailToDocId,
  isBootstrappedAdminEmail,
  isValidEmailFormat,
  normalizeEmail,
} from '../utils/rbacLogic';
import { db, handleFirestoreError, OperationType } from './firebase';

const USER_ACCESS_COL = 'userAccess';
const PERJADIN_COL = 'perjadinEntries';
const APP_META_COL = 'appMeta';
const APP_META_DOC = 'rekapitulasi';

function timestampToIso(value: unknown): string | undefined {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (typeof value === 'string') {
    return value;
  }
  return undefined;
}

function mapUserAccessDoc(
  id: string,
  data: Record<string, unknown>
): UserAccessRecord {
  return {
    id,
    email: normalizeEmail(String(data.email ?? '')),
    displayName: String(data.displayName ?? ''),
    nipNik: String(data.nipNik ?? ''),
    jabatan: String(data.jabatan ?? ''),
    role: (data.role as UserRole) || 'viewer',
    status: (data.status as UserApprovalStatus) || 'pending',
    requestedRole:
      data.requestedRole === 'operator' || data.requestedRole === 'viewer'
        ? data.requestedRole
        : undefined,
    requestedByUid:
      typeof data.requestedByUid === 'string' ? data.requestedByUid : undefined,
    approvedBy: normalizeEmail(String(data.approvedBy ?? '')),
    createdAt: timestampToIso(data.createdAt),
    updatedAt: timestampToIso(data.updatedAt),
  };
}

function sanitizeId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `perjadin_${Date.now()}`;
}

function clampStr(value: unknown, maxLen: number): string {
  return String(value ?? '').slice(0, maxLen);
}

function nonNegNum(value: unknown): number {
  const num = Number(value ?? 0);
  return Number.isFinite(num) && num >= 0 ? num : 0;
}

function mapFirestoreToEntry(
  docId: string,
  data: Record<string, unknown>
): PerjadinEntry {
  return createEmptyEntry({
    id: String(data.id ?? docId),
    rekapMassalTranslok: Boolean(data.rekapMassalTranslok),
    metodePembayaran: data.metodePembayaran === 'UP' ? 'UP' : 'LS',
    noSpm: String(data.noSpm ?? ''),
    noSpby: String(data.noSpby ?? ''),
    noKuitansi: String(data.noKuitansi ?? ''),
    kodeAkun: String(data.kodeAkun ?? '524111'),
    noSuratTugas: String(data.noSuratTugas ?? ''),
    tglSuratTugas: String(data.tglSuratTugas ?? ''),
    uraianPenugasan: String(data.uraianPenugasan ?? ''),
    namaPelaksana: String(data.namaPelaksana ?? ''),
    nipNik: String(data.nipNik ?? ''),
    pangkatGolongan: String(data.pangkatGolongan ?? ''),
    jabatan: String(data.jabatan ?? ''),
    asal: String(data.asal ?? ''),
    tujuan: String(data.tujuan ?? ''),
    tanggalMulai: String(data.tanggalMulai ?? ''),
    tanggalSelesai: String(data.tanggalSelesai ?? ''),
    lamaHari: nonNegNum(data.lamaHari),
    tarifUangHarian: nonNegNum(data.tarifUangHarian),
    uangRepresentasi: nonNegNum(data.uangRepresentasi),
    namaHotel: String(data.namaHotel ?? ''),
    jumlahMalam: nonNegNum(data.jumlahMalam),
    tarifHotelPerMalam: nonNegNum(data.tarifHotelPerMalam),
    tanpaHotelPersen30: Boolean(data.tanpaHotelPersen30),
    biayaHotelManual:
      data.biayaHotelManual === null || data.biayaHotelManual === undefined
        ? null
        : nonNegNum(data.biayaHotelManual),
    modaBerangkat:
      (data.modaBerangkat as PerjadinEntry['modaBerangkat']) || 'Pesawat Udara',
    ruteBerangkat: String(data.ruteBerangkat ?? ''),
    kodeBookingBerangkat: String(data.kodeBookingBerangkat ?? ''),
    tiketBerangkat: nonNegNum(data.tiketBerangkat),
    taksiAsal: nonNegNum(data.taksiAsal),
    modaPulang:
      (data.modaPulang as PerjadinEntry['modaPulang']) || 'Pesawat Udara',
    rutePulang: String(data.rutePulang ?? ''),
    kodeBookingPulang: String(data.kodeBookingPulang ?? ''),
    tiketPulang: nonNegNum(data.tiketPulang),
    taksiTujuan: nonNegNum(data.taksiTujuan),
    tarifTranslok: nonNegNum(data.tarifTranslok),
    translok: nonNegNum(data.translok),
    dpr: nonNegNum(data.dpr),
    statusBukti:
      (data.statusBukti as PerjadinEntry['statusBukti']) ||
      'Dalam Proses Verifikasi',
    catatan: String(data.catatan ?? ''),
    updatedAt: timestampToIso(data.updatedAt) || new Date().toISOString(),
  });
}

function buildPerjadinUpdatePayload(entry: PerjadinEntry) {
  return {
    rekapMassalTranslok: Boolean(entry.rekapMassalTranslok),
    metodePembayaran: entry.metodePembayaran === 'UP' ? 'UP' : 'LS',
    noSpm: clampStr(entry.noSpm, 80),
    noSpby: clampStr(entry.noSpby, 80),
    noKuitansi: clampStr(entry.noKuitansi, 80),
    kodeAkun: clampStr(entry.kodeAkun || '524111', 30),
    noSuratTugas: clampStr(entry.noSuratTugas, 80),
    tglSuratTugas: clampStr(entry.tglSuratTugas, 30),
    uraianPenugasan: clampStr(entry.uraianPenugasan, 500),
    namaPelaksana: clampStr(entry.namaPelaksana, 150),
    nipNik: clampStr(entry.nipNik, 60),
    pangkatGolongan: clampStr(entry.pangkatGolongan, 80),
    jabatan: clampStr(entry.jabatan, 120),
    asal: clampStr(entry.asal, 100),
    tujuan: clampStr(entry.tujuan, 120),
    tanggalMulai: clampStr(entry.tanggalMulai, 20),
    tanggalSelesai: clampStr(entry.tanggalSelesai, 20),
    lamaHari: nonNegNum(entry.lamaHari),
    tarifUangHarian: nonNegNum(entry.tarifUangHarian),
    uangRepresentasi: nonNegNum(entry.uangRepresentasi),
    namaHotel: clampStr(entry.namaHotel, 150),
    jumlahMalam: nonNegNum(entry.jumlahMalam),
    tarifHotelPerMalam: nonNegNum(entry.tarifHotelPerMalam),
    tanpaHotelPersen30: Boolean(entry.tanpaHotelPersen30),
    biayaHotelManual:
      entry.biayaHotelManual === null || entry.biayaHotelManual === undefined
        ? null
        : nonNegNum(entry.biayaHotelManual),
    modaBerangkat: clampStr(entry.modaBerangkat || 'Pesawat Udara', 50),
    ruteBerangkat: clampStr(entry.ruteBerangkat, 150),
    kodeBookingBerangkat: clampStr(entry.kodeBookingBerangkat, 80),
    tiketBerangkat: nonNegNum(entry.tiketBerangkat),
    taksiAsal: nonNegNum(entry.taksiAsal),
    modaPulang: clampStr(entry.modaPulang || 'Pesawat Udara', 50),
    rutePulang: clampStr(entry.rutePulang, 150),
    kodeBookingPulang: clampStr(entry.kodeBookingPulang, 80),
    tiketPulang: nonNegNum(entry.tiketPulang),
    taksiTujuan: nonNegNum(entry.taksiTujuan),
    tarifTranslok: nonNegNum(entry.tarifTranslok),
    translok: nonNegNum(entry.translok),
    dpr: nonNegNum(entry.dpr),
    statusBukti: entry.statusBukti || 'Dalam Proses Verifikasi',
    catatan: clampStr(entry.catatan, 500),
    updatedAt: serverTimestamp(),
  };
}

export async function ensureBootstrappedAdminDoc(user: User): Promise<void> {
  const email = normalizeEmail(user.email);
  if (!user.emailVerified || !isBootstrappedAdminEmail(email)) {
    return;
  }
  const docId = emailToDocId(email);
  const path = `${USER_ACCESS_COL}/${docId}`;
  try {
    const ref = doc(db, USER_ACCESS_COL, docId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        email,
        displayName: clampStr(user.displayName || 'Administrator SPM', 120),
        nipNik: '',
        jabatan: 'Admin Sistem Perjalanan Dinas',
        role: 'admin',
        status: 'approved',
        approvedBy: email,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeUserAccessSelf(
  email: string,
  onData: (record: UserAccessRecord | null) => void
): Unsubscribe {
  const docId = emailToDocId(email);
  const path = `${USER_ACCESS_COL}/${docId}`;
  return onSnapshot(
    doc(db, USER_ACCESS_COL, docId),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      onData(mapUserAccessDoc(snap.id, snap.data()));
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export function subscribeAllUserAccess(
  onData: (records: UserAccessRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, USER_ACCESS_COL), orderBy('email', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapUserAccessDoc(d.id, d.data()));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, USER_ACCESS_COL);
    }
  );
}

export async function registerOrUpdateUserAccess(
  adminEmail: string,
  input: {
    email: string;
    displayName: string;
    nipNik: string;
    jabatan: string;
    role: UserRole;
    status: UserApprovalStatus;
  }
): Promise<void> {
  const email = normalizeEmail(input.email);
  if (!isValidEmailFormat(email)) {
    throw new Error('Format alamat email tidak valid.');
  }
  const docId = emailToDocId(email);
  const path = `${USER_ACCESS_COL}/${docId}`;
  const ref = doc(db, USER_ACCESS_COL, docId);
  const adminNorm = normalizeEmail(adminEmail);
  try {
    const existingSnap = await getDoc(ref);
    if (existingSnap.exists()) {
      await updateDoc(ref, {
        displayName: clampStr(input.displayName.trim(), 120),
        nipNik: clampStr(input.nipNik.trim(), 60),
        jabatan: clampStr(input.jabatan.trim(), 120),
        role: input.role,
        status: input.status,
        approvedBy: adminNorm,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email,
        displayName: clampStr(input.displayName.trim(), 120),
        nipNik: clampStr(input.nipNik.trim(), 60),
        jabatan: clampStr(input.jabatan.trim(), 120),
        role: input.role,
        status: input.status,
        approvedBy: adminNorm,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function approveUserAccess(
  adminEmail: string,
  record: UserAccessRecord,
  roleOverride?: UserRole
): Promise<void> {
  const docId = emailToDocId(record.email);
  const path = `${USER_ACCESS_COL}/${docId}`;
  try {
    await updateDoc(doc(db, USER_ACCESS_COL, docId), {
      role: roleOverride ?? (record.requestedRole || record.role || 'operator'),
      status: 'approved',
      approvedBy: normalizeEmail(adminEmail),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function suspendUserAccess(
  adminEmail: string,
  record: UserAccessRecord
): Promise<void> {
  const docId = emailToDocId(record.email);
  const path = `${USER_ACCESS_COL}/${docId}`;
  try {
    await updateDoc(doc(db, USER_ACCESS_COL, docId), {
      status: 'suspended',
      approvedBy: normalizeEmail(adminEmail),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateUserRole(
  adminEmail: string,
  record: UserAccessRecord,
  role: UserRole
): Promise<void> {
  const docId = emailToDocId(record.email);
  const path = `${USER_ACCESS_COL}/${docId}`;
  try {
    await updateDoc(doc(db, USER_ACCESS_COL, docId), {
      role,
      approvedBy: normalizeEmail(adminEmail),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserAccess(email: string): Promise<void> {
  const normalized = normalizeEmail(email);
  if (isBootstrappedAdminEmail(normalized)) {
    throw new Error('Akun Admin Utama tidak dapat dihapus.');
  }
  const docId = emailToDocId(normalized);
  const path = `${USER_ACCESS_COL}/${docId}`;
  try {
    await deleteDoc(doc(db, USER_ACCESS_COL, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function requestOperatorAccess(
  user: User,
  profile: {
    displayName: string;
    nipNik: string;
    jabatan: string;
  }
): Promise<void> {
  const email = normalizeEmail(user.email);
  if (!user.emailVerified || !isValidEmailFormat(email)) {
    throw new Error('Akun Google harus memiliki email yang terverifikasi.');
  }
  const docId = emailToDocId(email);
  const path = `${USER_ACCESS_COL}/${docId}`;
  const ref = doc(db, USER_ACCESS_COL, docId);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName: clampStr(
          profile.displayName.trim() || user.displayName || '',
          120
        ),
        nipNik: clampStr(profile.nipNik.trim(), 60),
        jabatan: clampStr(profile.jabatan.trim(), 120),
        requestedRole: 'operator',
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        email,
        displayName: clampStr(
          profile.displayName.trim() || user.displayName || '',
          120
        ),
        nipNik: clampStr(profile.nipNik.trim(), 60),
        jabatan: clampStr(profile.jabatan.trim(), 120),
        role: 'viewer',
        status: 'pending',
        requestedRole: 'operator',
        requestedByUid: user.uid,
        approvedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribePerjadinEntries(
  onData: (entries: PerjadinEntry[]) => void
): Unsubscribe {
  const q = query(collection(db, PERJADIN_COL), orderBy('createdAt', 'asc'));
  return onSnapshot(
    q,
    (snapshot) => {
      const list = snapshot.docs.map((d) => mapFirestoreToEntry(d.id, d.data()));
      onData(list);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, PERJADIN_COL);
    }
  );
}

export async function upsertPerjadinEntriesToFirestore(
  entries: PerjadinEntry[],
  user: User
): Promise<void> {
  const email = normalizeEmail(user.email);
  for (const entry of entries) {
    const docId = sanitizeId(entry.id);
    const path = `${PERJADIN_COL}/${docId}`;
    const ref = doc(db, PERJADIN_COL, docId);
    try {
      const snap = await getDoc(ref);
      const payload = buildPerjadinUpdatePayload(entry);
      if (snap.exists()) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, {
          id: docId,
          ...payload,
          createdByUid: user.uid,
          createdByEmail: email,
          createdAt: serverTimestamp(),
        });
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function deletePerjadinEntryFromFirestore(
  entryId: string
): Promise<void> {
  const docId = sanitizeId(entryId);
  const path = `${PERJADIN_COL}/${docId}`;
  try {
    await deleteDoc(doc(db, PERJADIN_COL, docId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeAppMeta(
  onData: (meta: RekapitulasiMeta | null) => void
): Unsubscribe {
  const path = `${APP_META_COL}/${APP_META_DOC}`;
  return onSnapshot(
    doc(db, APP_META_COL, APP_META_DOC),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const d = snap.data();
      onData(
        sanitizeOfficialMeta({
          kementerian: d.kementerian ? String(d.kementerian) : undefined,
          satker: d.satker ? String(d.satker) : undefined,
          kodeSatker: d.kodeSatker ? String(d.kodeSatker) : undefined,
          unitKerja: String(d.unitKerja ?? ''),
          periodeLaporan: String(d.periodeLaporan ?? ''),
          danaCair: nonNegNum(d.danaCair),
          kotaPelaporan: String(d.kotaPelaporan ?? ''),
          tanggalPelaporan: String(d.tanggalPelaporan ?? ''),
          namaKpa: String(d.namaKpa ?? ''),
          nipKpa: String(d.nipKpa ?? ''),
          namaPpk: d.namaPpk !== undefined ? String(d.namaPpk) : '',
          nipPpk: d.nipPpk !== undefined ? String(d.nipPpk) : '',
          namaPpk2: d.namaPpk2 !== undefined ? String(d.namaPpk2) : '',
          nipPpk2: d.nipPpk2 !== undefined ? String(d.nipPpk2) : '',
          namaBendahara: String(d.namaBendahara ?? ''),
          nipBendahara: String(d.nipBendahara ?? ''),
          namaBpp: d.namaBpp !== undefined ? String(d.namaBpp) : '',
          nipBpp: d.nipBpp !== undefined ? String(d.nipBpp) : '',
          jabatanKiri: d.jabatanKiri === 'KPA' ? 'KPA' : 'PPK',
          jabatanKanan: d.jabatanKanan === 'BPP' ? 'BPP' : 'Bendahara',
        })
      );
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, path);
    }
  );
}

export async function saveAppMetaToFirestore(
  meta: RekapitulasiMeta,
  userEmail: string
): Promise<void> {
  const path = `${APP_META_COL}/${APP_META_DOC}`;
  const ref = doc(db, APP_META_COL, APP_META_DOC);
  const email = normalizeEmail(userEmail);
  const clean = sanitizeOfficialMeta(meta);
  try {
    const snap = await getDoc(ref);
    const body = {
      kementerian: clampStr(clean.kementerian, 180),
      satker: clampStr(clean.satker, 180),
      kodeSatker: clampStr(clean.kodeSatker, 30),
      unitKerja: clampStr(clean.unitKerja, 180),
      periodeLaporan: clampStr(clean.periodeLaporan, 80),
      danaCair: nonNegNum(clean.danaCair),
      kotaPelaporan: clampStr(clean.kotaPelaporan, 100),
      tanggalPelaporan: clampStr(clean.tanggalPelaporan, 60),
      namaKpa: clampStr(clean.namaKpa, 150),
      nipKpa: clampStr(clean.nipKpa, 60),
      namaPpk: clampStr(clean.namaPpk, 150),
      nipPpk: clampStr(clean.nipPpk, 60),
      namaPpk2: clampStr(clean.namaPpk2, 150),
      nipPpk2: clampStr(clean.nipPpk2, 60),
      namaBendahara: clampStr(clean.namaBendahara, 150),
      nipBendahara: clampStr(clean.nipBendahara, 60),
      namaBpp: clampStr(clean.namaBpp, 150),
      nipBpp: clampStr(clean.nipBpp, 60),
      jabatanKiri: clean.jabatanKiri === 'KPA' ? 'KPA' : 'PPK',
      jabatanKanan: clean.jabatanKanan === 'BPP' ? 'BPP' : 'Bendahara',
      updatedByEmail: clampStr(email, 160),
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) {
      await updateDoc(ref, body);
    } else {
      await setDoc(ref, {
        ...body,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
