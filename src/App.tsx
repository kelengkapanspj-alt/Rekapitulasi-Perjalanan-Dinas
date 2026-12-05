import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CloudUpload,
  Copy,
  Download,
  ExternalLink,
  FileSpreadsheet,
  Lock,
  LogOut,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmModal } from './components/ConfirmModal';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { LinkSheetModal } from './components/LinkSheetModal';
import { PengaturanPejabatPanel } from './components/PengaturanPejabatPanel';
import { PerjadinWizardModal } from './components/PerjadinWizardModal';
import { SpreadsheetPreview } from './components/SpreadsheetPreview';
import { Translok524113Modal } from './components/Translok524113Modal';
import { UsersRolesPanel } from './components/UsersRolesPanel';
import {
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/googleAuth';
import {
  createPerjadinSpreadsheet,
  loadFromSpreadsheet,
  syncToSpreadsheet,
} from './services/googleSheets';
import {
  approveUserAccess,
  deletePerjadinEntryFromFirestore,
  deleteUserAccess,
  ensureBootstrappedAdminDoc,
  registerOrUpdateUserAccess,
  requestOperatorAccess,
  saveAppMetaToFirestore,
  subscribeAllUserAccess,
  subscribeAppMeta,
  subscribePerjadinEntries,
  subscribeUserAccessSelf,
  suspendUserAccess,
  updateUserRole,
  upsertPerjadinEntriesToFirestore,
} from './services/rbacService';
import type {
  PerjadinEntry,
  RekapitulasiMeta,
  SpreadsheetConnection,
  UserAccessRecord,
  UserApprovalStatus,
  UserRole,
} from './types/perjadin';
import {
  calculateEntryTotals,
  calculateSummary,
  calculateTranslok524113Summary,
  createEmptyEntry,
  formatCurrencyRp,
  formatJabatanGolongan,
  formatSppdLabel,
  formatTanggalTugasLabel,
  getEntryTranslokBreakdown,
  INITIAL_SEED_ENTRIES,
  INITIAL_SEED_META,
  INITIAL_TRANSLOK_524113_SEEDS,
  isTranslok524113,
  sanitizeOfficialMeta,
  serializeToCsv,
  serializeTranslok524113Csv,
} from './utils/perjadinLogic';
import {
  canDeletePerjadin,
  canInputPerjadin,
  canManageUsers,
  canReadSharedLedger,
  formatApprovalStatusLabel,
  formatRoleLabel,
  getInputBlockReason,
  isBootstrappedAdminEmail,
} from './utils/rbacLogic';

type ActiveTab = 'ledger' | 'translok524113' | 'template' | 'pejabat' | 'users';

const STORAGE_ENTRIES_KEY = 'perjadin_spm_entries_v1';
const STORAGE_META_KEY = 'perjadin_spm_meta_v1';
const STORAGE_SHEET_KEY = 'perjadin_spm_sheet_conn_v1';

function loadStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const isEmbedMode = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('embed') === 'true';
  }, []);

  const [entries, setEntries] = useState<PerjadinEntry[]>([]);
  const [meta, setMeta] = useState<RekapitulasiMeta>(() =>
    sanitizeOfficialMeta(loadStoredJson(STORAGE_META_KEY, INITIAL_SEED_META))
  );
  const metaRef = useRef<RekapitulasiMeta>(meta);
  metaRef.current = meta;
  const [sheetConn, setSheetConn] = useState<SpreadsheetConnection | null>(() =>
    loadStoredJson(STORAGE_SHEET_KEY, null)
  );

  const [activeTab, setActiveTab] = useState<ActiveTab>('ledger');
  const [templateMode, setTemplateMode] = useState<'all' | '524113'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [spmFilter, setSpmFilter] = useState<string>('Semua');
  const [akunFilter, setAkunFilter] = useState<string>('Semua');
  const [metodeFilter, setMetodeFilter] = useState<'Semua' | 'LS' | 'UP'>('Semua');

  // Wizard & Translok 524113 modal state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [translokModalOpen, setTranslokModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<PerjadinEntry | null>(null);

  // Auth, RBAC & Google Sheets state
  const [user, setUser] = useState<User | null>(null);
  const [hasSheetsToken, setHasSheetsToken] = useState(false);
  const [myAccess, setMyAccess] = useState<UserAccessRecord | null>(null);
  const [allUsers, setAllUsers] = useState<UserAccessRecord[]>([]);
  const [externalEmbedRole, setExternalEmbedRole] = useState<
    'Admin' | 'Operator' | 'Pegawai' | null
  >(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isRbacBusy, setIsRbacBusy] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);

  // Confirmation dialogs
  const [deleteTarget, setDeleteTarget] = useState<PerjadinEntry | null>(null);
  const [deleteUserTarget, setDeleteUserTarget] =
    useState<UserAccessRecord | null>(null);
  const [pendingSheetSync, setPendingSheetSync] = useState<{
    spreadsheetId: string;
    title: string;
  } | null>(null);

  // Feedback banner
  const [notice, setNotice] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const isAdminUser = useMemo(() => {
    if (isEmbedMode && externalEmbedRole === 'Admin') return true;
    if (isEmbedMode && externalEmbedRole && externalEmbedRole !== 'Admin')
      return false;
    return canManageUsers(user?.email, user?.emailVerified, myAccess);
  }, [isEmbedMode, externalEmbedRole, user?.email, user?.emailVerified, myAccess]);

  const isOperatorAllowed = useMemo(() => {
    if (isEmbedMode && externalEmbedRole === 'Pegawai') return false;
    if (isEmbedMode && (externalEmbedRole === 'Admin' || externalEmbedRole === 'Operator'))
      return true;
    return canInputPerjadin(user?.email, user?.emailVerified, myAccess);
  }, [isEmbedMode, externalEmbedRole, user?.email, user?.emailVerified, myAccess]);

  const isMemberAllowed = useMemo(() => {
    if (isEmbedMode && externalEmbedRole) return true;
    return canReadSharedLedger(user?.email, user?.emailVerified, myAccess);
  }, [isEmbedMode, externalEmbedRole, user?.email, user?.emailVerified, myAccess]);

  const canDeleteEntry = useMemo(() => {
    if (isEmbedMode && externalEmbedRole === 'Pegawai') return false;
    if (isEmbedMode && (externalEmbedRole === 'Admin' || externalEmbedRole === 'Operator'))
      return true;
    return canDeletePerjadin(user?.email, user?.emailVerified, myAccess);
  }, [isEmbedMode, externalEmbedRole, user?.email, user?.emailVerified, myAccess]);

  const inputBlockReason = useMemo(
    () => getInputBlockReason(user?.email, user?.emailVerified, myAccess),
    [user?.email, user?.emailVerified, myAccess]
  );

  const pendingUsersCount = useMemo(
    () => allUsers.filter((u) => u.status === 'pending').length,
    [allUsers]
  );

  useEffect(() => {
    if (isMemberAllowed) {
      localStorage.setItem(STORAGE_ENTRIES_KEY, JSON.stringify(entries));
    } else {
      localStorage.removeItem(STORAGE_ENTRIES_KEY);
    }
  }, [entries, isMemberAllowed]);

  useEffect(() => {
    localStorage.setItem(STORAGE_META_KEY, JSON.stringify(meta));
  }, [meta]);

  useEffect(() => {
    if (sheetConn) {
      localStorage.setItem(STORAGE_SHEET_KEY, JSON.stringify(sheetConn));
    } else {
      localStorage.removeItem(STORAGE_SHEET_KEY);
    }
  }, [sheetConn]);

  useEffect(() => {
    const handleWindowMessage = (event: MessageEvent) => {
      try {
        const data = event.data;
        if (data && typeof data === 'object' && data.type === 'AUTH_SYNC') {
          const roleRaw = String(data.role || '').trim();
          if (
            roleRaw === 'Admin' ||
            roleRaw === 'Operator' ||
            roleRaw === 'Pegawai'
          ) {
            setExternalEmbedRole(roleRaw);
          }
        }
      } catch {
        // Ignore cross-origin message parse errors
      }
    };
    window.addEventListener('message', handleWindowMessage);
    return () => {
      window.removeEventListener('message', handleWindowMessage);
    };
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth((firebaseUser, token) => {
      setUser(firebaseUser);
      setHasSheetsToken(Boolean(token));
      if (!firebaseUser) {
        setMyAccess(null);
        setAllUsers([]);
      }
    });
    return unsubscribe;
  }, []);

  // Ensure bootstrapped admin doc exists & subscribe to own access doc
  useEffect(() => {
    if (!user?.email || !user.emailVerified) {
      setMyAccess(null);
      return;
    }
    if (isBootstrappedAdminEmail(user.email)) {
      void ensureBootstrappedAdminDoc(user);
    }
    const unsub = subscribeUserAccessSelf(user.email, (record) => {
      setMyAccess(record);
    });
    return unsub;
  }, [user]);

  // Subscribe to full userAccess directory only for verified Admins
  useEffect(() => {
    if (!isAdminUser) {
      setAllUsers([]);
      return;
    }
    const unsub = subscribeAllUserAccess((list) => {
      setAllUsers(list);
    });
    return unsub;
  }, [isAdminUser]);

  // Subscribe to shared Firestore Perjadin entries & metadata for approved members
  useEffect(() => {
    if (!isMemberAllowed) {
      setEntries([]);
      return;
    }
    const unsubEntries = subscribePerjadinEntries((firestoreEntries) => {
      setEntries(firestoreEntries);
    });
    const unsubMeta = subscribeAppMeta((firestoreMeta) => {
      if (firestoreMeta) {
        setMeta((prev) =>
          sanitizeOfficialMeta({
            ...firestoreMeta,
            jabatanKiri: firestoreMeta.jabatanKiri || prev.jabatanKiri || 'PPK',
            jabatanKanan:
              firestoreMeta.jabatanKanan || prev.jabatanKanan || 'Bendahara',
          })
        );
      }
    });
    return () => {
      unsubEntries();
      unsubMeta();
    };
  }, [isMemberAllowed]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setNotice({ type, text });
  };

  const handleUpdateMeta = (
    updater: (prev: RekapitulasiMeta) => RekapitulasiMeta
  ) => {
    const next = sanitizeOfficialMeta(updater(metaRef.current));
    metaRef.current = next;
    setMeta(next);
    if (user?.email && (isOperatorAllowed || isAdminUser)) {
      void saveAppMetaToFirestore(next, user.email).catch(() => {
        // Local state & localStorage remain updated even if offline or unpermitted
      });
    }
  };

  const handleSaveOfficialMeta = async (nextMeta: RekapitulasiMeta) => {
    if (!isAdminUser || !user?.email) {
      showNotice(
        'error',
        'Hanya Admin yang dapat menyimpan pengaturan pejabat secara permanen.'
      );
      return;
    }
    const clean = sanitizeOfficialMeta(nextMeta);
    metaRef.current = clean;
    setMeta(clean);
    setIsRbacBusy(true);
    try {
      await saveAppMetaToFirestore(clean, user.email);
      showNotice(
        'success',
        'Identitas instansi serta data KPA, PPK, dan Bendahara Pengeluaran disimpan permanen.'
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan pengaturan pejabat ke database.';
      showNotice('error', msg);
    } finally {
      setIsRbacBusy(false);
    }
  };

  const handleLogin = async () => {
    setIsLoggingIn(true);
    setNotice(null);
    try {
      const result = await googleSignIn();
      setUser(result.user);
      setHasSheetsToken(Boolean(result.accessToken));
      if (isBootstrappedAdminEmail(result.user.email)) {
        await ensureBootstrappedAdminDoc(result.user);
      }
      showNotice(
        'success',
        `Terhubung sebagai ${result.user.email || result.user.displayName}.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal masuk dengan Google.';
      showNotice('error', msg);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    setUser(null);
    setHasSheetsToken(false);
    setMyAccess(null);
    setAllUsers([]);
    setWizardOpen(false);
    setTranslokModalOpen(false);
    showNotice('success', 'Sesi akun Google telah keluar.');
  };

  const requireToken = (): string | null => {
    const token = getAccessToken();
    if (!token) {
      setHasSheetsToken(false);
      showNotice(
        'error',
        'Izin akses Google Sheets belum aktif di sesi ini. Silakan klik Hubungkan Google / Izin Sheets.'
      );
      return null;
    }
    return token;
  };

  const requireOperatorInputAccess = (): boolean => {
    if (isOperatorAllowed) return true;
    showNotice(
      'error',
      inputBlockReason ||
        'Hanya email Operator Perjalanan Dinas yang didaftarkan dan disetujui Admin yang dapat menginput data.'
    );
    return false;
  };

  const handleCreateSpreadsheet = async (title: string) => {
    const token = requireToken();
    if (!token) return;
    setIsSyncing(true);
    try {
      const conn = await createPerjadinSpreadsheet(token, title, entries, meta);
      setSheetConn(conn);
      setLinkModalOpen(false);
      showNotice(
        'success',
        `Spreadsheet "${conn.title}" berhasil dibuat dan diisi ${entries.length} data pelaksana.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal membuat Google Spreadsheet baru.';
      showNotice('error', msg);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLinkExisting = async (
    spreadsheetId: string,
    mode: 'load' | 'sync'
  ) => {
    const token = requireToken();
    if (!token) return;
    setIsSyncing(true);
    try {
      if (mode === 'load') {
        const res = await loadFromSpreadsheet(token, spreadsheetId);
        setSheetConn(res.connection);
        if (res.entries.length > 0) {
          setEntries(res.entries);
          if (isOperatorAllowed && user) {
            await upsertPerjadinEntriesToFirestore(res.entries, user);
          }
        }
        const nextMeta: RekapitulasiMeta = {
          ...meta,
          ...(res.metaPartial.unitKerja
            ? { unitKerja: res.metaPartial.unitKerja }
            : {}),
          ...(res.metaPartial.periodeLaporan
            ? { periodeLaporan: res.metaPartial.periodeLaporan }
            : {}),
          ...(res.metaPartial.danaCair !== undefined
            ? { danaCair: res.metaPartial.danaCair }
            : {}),
        };
        setMeta(nextMeta);
        if (isOperatorAllowed && user?.email) {
          await saveAppMetaToFirestore(nextMeta, user.email);
        }
        setLinkModalOpen(false);
        showNotice(
          'success',
          `Berhasil memuat ${res.entries.length} data dari "${res.connection.title}".`
        );
      } else {
        setLinkModalOpen(false);
        setPendingSheetSync({
          spreadsheetId,
          title: `Spreadsheet (${spreadsheetId.slice(0, 10)}...)`,
        });
      }
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal mengakses Google Spreadsheet tersebut.';
      showNotice('error', msg);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConfirmSyncToSheet = async () => {
    if (!pendingSheetSync) return;
    const token = requireToken();
    if (!token) {
      setPendingSheetSync(null);
      return;
    }
    setIsSyncing(true);
    try {
      const conn = await syncToSpreadsheet(
        token,
        pendingSheetSync.spreadsheetId,
        entries,
        meta
      );
      setSheetConn(conn);
      setPendingSheetSync(null);
      showNotice(
        'success',
        `Data berhasil disimpan ke Google Sheets "${conn.title}".`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan data ke Google Sheets.';
      showNotice('error', msg);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleReloadFromSheet = async () => {
    if (!sheetConn) return;
    const token = requireToken();
    if (!token) return;
    setIsSyncing(true);
    try {
      const res = await loadFromSpreadsheet(token, sheetConn.spreadsheetId);
      setSheetConn(res.connection);
      setEntries(res.entries);
      if (isOperatorAllowed && user && res.entries.length > 0) {
        await upsertPerjadinEntriesToFirestore(res.entries, user);
      }
      const nextMeta: RekapitulasiMeta = {
        ...meta,
        ...(res.metaPartial.unitKerja
          ? { unitKerja: res.metaPartial.unitKerja }
          : {}),
        ...(res.metaPartial.periodeLaporan
          ? { periodeLaporan: res.metaPartial.periodeLaporan }
          : {}),
        ...(res.metaPartial.danaCair !== undefined
          ? { danaCair: res.metaPartial.danaCair }
          : {}),
      };
      setMeta(nextMeta);
      if (isOperatorAllowed && user?.email) {
        await saveAppMetaToFirestore(nextMeta, user.email);
      }
      showNotice(
        'success',
        `Data terbaru (${res.entries.length} baris) dimuat dari "${res.connection.title}".`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal membaca data dari Google Sheets.';
      showNotice('error', msg);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSaveWizardEntries = async (
    savedList: PerjadinEntry[],
    isEditingSingle: boolean
  ) => {
    if (!requireOperatorInputAccess() || !user) return;
    try {
      await upsertPerjadinEntriesToFirestore(savedList, user);
      if (isEditingSingle && savedList[0]) {
        const updated = savedList[0];
        setEntries((prev) =>
          prev.map((item) => (item.id === updated.id ? updated : item))
        );
        showNotice(
          'success',
          `Data perjalanan dinas "${updated.namaPelaksana}" diperbarui.`
        );
      } else {
        setEntries((prev) => [...prev, ...savedList]);
        showNotice(
          'success',
          `${savedList.length} data pelaksana berhasil ditambahkan ke rekapitulasi.`
        );
      }
      setWizardOpen(false);
      setTranslokModalOpen(false);
      setEditingEntry(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan data ke database.';
      showNotice('error', msg);
    }
  };

  const handleDuplicateEntry = async (entry: PerjadinEntry) => {
    if (!requireOperatorInputAccess() || !user) return;
    const copy = createEmptyEntry({
      ...entry,
      id: `perjadin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      namaPelaksana: `${entry.namaPelaksana} (Salinan)`,
      updatedAt: new Date().toISOString(),
    });
    try {
      await upsertPerjadinEntriesToFirestore([copy], user);
      setEntries((prev) => [...prev, copy]);
      showNotice('success', `Baris "${entry.namaPelaksana}" berhasil disalin.`);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menyalin baris data.';
      showNotice('error', msg);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (!canDeleteEntry) {
      showNotice(
        'error',
        'Hanya Admin atau Operator Perjalanan Dinas yang disetujui yang dapat menghapus data.'
      );
      setDeleteTarget(null);
      return;
    }
    try {
      await deletePerjadinEntryFromFirestore(deleteTarget.id);
      setEntries((prev) => prev.filter((item) => item.id !== deleteTarget.id));
      showNotice(
        'success',
        `Data "${deleteTarget.namaPelaksana}" dihapus dari rekapitulasi.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menghapus data.';
      showNotice('error', msg);
    } finally {
      setDeleteTarget(null);
    }
  };

  const handleLoadSeedData = async () => {
    if (!requireOperatorInputAccess() || !user) return;
    const seeds = [...INITIAL_SEED_ENTRIES, ...INITIAL_TRANSLOK_524113_SEEDS];
    setIsRbacBusy(true);
    try {
      await upsertPerjadinEntriesToFirestore(seeds, user);
      if (user.email) {
        await saveAppMetaToFirestore(INITIAL_SEED_META, user.email);
      }
      showNotice(
        'success',
        `${seeds.length} contoh data SPM perjalanan dinas berhasil dimuat.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal memuat contoh data.';
      showNotice('error', msg);
    } finally {
      setIsRbacBusy(false);
    }
  };

  // RBAC Admin & User Request handlers
  const handleRegisterOrUpdateUser = async (input: {
    email: string;
    displayName: string;
    nipNik: string;
    jabatan: string;
    role: UserRole;
    status: UserApprovalStatus;
  }) => {
    if (!user?.email) return;
    setIsRbacBusy(true);
    try {
      await registerOrUpdateUserAccess(user.email, input);
      showNotice(
        'success',
        `Akses untuk ${input.email} (${formatRoleLabel(input.role)} — ${formatApprovalStatusLabel(input.status)}) disimpan.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menyimpan akses pengguna.';
      showNotice('error', msg);
    } finally {
      setIsRbacBusy(false);
    }
  };

  const handleApproveUser = async (record: UserAccessRecord) => {
    if (!user?.email) return;
    setIsRbacBusy(true);
    try {
      const targetRole: UserRole =
        record.requestedRole === 'operator' ? 'operator' : record.role;
      await approveUserAccess(user.email, record, targetRole);
      showNotice(
        'success',
        `Email ${record.email} disetujui sebagai ${formatRoleLabel(targetRole)}.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menyetujui pengguna.';
      showNotice('error', msg);
    } finally {
      setIsRbacBusy(false);
    }
  };

  const handleSuspendUser = async (record: UserAccessRecord) => {
    if (!user?.email) return;
    setIsRbacBusy(true);
    try {
      await suspendUserAccess(user.email, record);
      showNotice('success', `Akses untuk ${record.email} ditangguhkan.`);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menangguhkan pengguna.';
      showNotice('error', msg);
    } finally {
      setIsRbacBusy(false);
    }
  };

  const handleChangeUserRole = async (
    record: UserAccessRecord,
    newRole: UserRole
  ) => {
    if (!user?.email) return;
    setIsRbacBusy(true);
    try {
      await updateUserRole(user.email, record, newRole);
      showNotice(
        'success',
        `Peran ${record.email} diubah menjadi ${formatRoleLabel(newRole)}.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal mengubah peran pengguna.';
      showNotice('error', msg);
    } finally {
      setIsRbacBusy(false);
    }
  };

  const handleConfirmDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setIsRbacBusy(true);
    try {
      await deleteUserAccess(deleteUserTarget.email);
      showNotice(
        'success',
        `Akses pengguna ${deleteUserTarget.email} dihapus.`
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menghapus pengguna.';
      showNotice('error', msg);
    } finally {
      setIsRbacBusy(false);
      setDeleteUserTarget(null);
    }
  };

  const handleSubmitSelfRequest = async (profile: {
    displayName: string;
    nipNik: string;
    jabatan: string;
  }) => {
    if (!user) return;
    setIsRbacBusy(true);
    try {
      await requestOperatorAccess(user, profile);
      showNotice(
        'success',
        'Permintaan akses Operator Perjalanan Dinas telah dikirim dan menunggu persetujuan Admin.'
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Gagal mengajukan akses.';
      showNotice('error', msg);
    } finally {
      setIsRbacBusy(false);
    }
  };

  const isExporting524113 =
    activeTab === 'translok524113' ||
    (activeTab === 'template' && templateMode === '524113');

  const handleExportCsv = () => {
    const csv = isExporting524113
      ? serializeTranslok524113Csv(filteredTranslokEntries, meta)
      : serializeToCsv(entries, meta);
    const blob = new Blob(['\uFEFF' + csv], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const prefix = isExporting524113
      ? 'REKAPITULASI_TRANSLOK_524113_'
      : 'REKAPITULASI_BIAYA_PERJALANAN_DINAS_';
    a.download = `${prefix}${(meta.periodeLaporan || 'PERJADIN').replace(
      /\s+/g,
      '_'
    )}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showNotice(
      'success',
      isExporting524113
        ? 'File CSV Rekapitulasi Translok Akun 524113 berhasil diunduh.'
        : 'File CSV sesuai template berhasil diunduh.'
    );
  };

  const akunList = useMemo(() => {
    const set = new Set<string>(['524111', '524113']);
    for (const e of entries) {
      if (e.kodeAkun.trim()) set.add(e.kodeAkun.trim());
    }
    return ['Semua', ...Array.from(set)];
  }, [entries]);

  const spmList = useMemo(() => {
    const set = new Set<string>();
    for (const e of entries) {
      if (e.noSpm.trim()) set.add(e.noSpm.trim());
    }
    return ['Semua', ...Array.from(set)];
  }, [entries]);

  const translokEntries = useMemo(
    () => entries.filter(isTranslok524113),
    [entries]
  );

  const translokSpmList = useMemo(() => {
    const set = new Set<string>();
    for (const e of translokEntries) {
      if (e.noSpm.trim()) set.add(e.noSpm.trim());
    }
    return ['Semua', ...Array.from(set)];
  }, [translokEntries]);

  const filteredEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return entries.filter((entry) => {
      if (statusFilter !== 'Semua' && entry.statusBukti !== statusFilter) {
        return false;
      }
      if (spmFilter !== 'Semua' && entry.noSpm.trim() !== spmFilter) {
        return false;
      }
      if (akunFilter !== 'Semua' && entry.kodeAkun.trim() !== akunFilter) {
        return false;
      }
      if (
        metodeFilter !== 'Semua' &&
        (entry.metodePembayaran || 'LS') !== metodeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        entry.namaPelaksana.toLowerCase().includes(q) ||
        entry.noSpm.toLowerCase().includes(q) ||
        (entry.noSpby || '').toLowerCase().includes(q) ||
        (entry.noKuitansi || '').toLowerCase().includes(q) ||
        entry.kodeAkun.toLowerCase().includes(q) ||
        entry.tujuan.toLowerCase().includes(q) ||
        entry.uraianPenugasan.toLowerCase().includes(q) ||
        entry.noSuratTugas.toLowerCase().includes(q) ||
        entry.nipNik.toLowerCase().includes(q)
      );
    });
  }, [entries, searchQuery, statusFilter, spmFilter, akunFilter, metodeFilter]);

  const filteredTranslokEntries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return translokEntries.filter((entry) => {
      if (statusFilter !== 'Semua' && entry.statusBukti !== statusFilter) {
        return false;
      }
      if (spmFilter !== 'Semua' && entry.noSpm.trim() !== spmFilter) {
        return false;
      }
      if (
        metodeFilter !== 'Semua' &&
        (entry.metodePembayaran || 'LS') !== metodeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        entry.namaPelaksana.toLowerCase().includes(q) ||
        entry.noSpm.toLowerCase().includes(q) ||
        (entry.noSpby || '').toLowerCase().includes(q) ||
        (entry.noKuitansi || '').toLowerCase().includes(q) ||
        entry.tujuan.toLowerCase().includes(q) ||
        entry.uraianPenugasan.toLowerCase().includes(q) ||
        entry.noSuratTugas.toLowerCase().includes(q) ||
        entry.nipNik.toLowerCase().includes(q)
      );
    });
  }, [translokEntries, searchQuery, statusFilter, spmFilter, metodeFilter]);

  const summary = useMemo(
    () => calculateSummary(entries, meta.danaCair),
    [entries, meta.danaCair]
  );

  const filteredSummary = useMemo(
    () => calculateSummary(filteredEntries, meta.danaCair),
    [filteredEntries, meta.danaCair]
  );

  const translokSummary = useMemo(
    () => calculateTranslok524113Summary(translokEntries),
    [translokEntries]
  );

  const filteredTranslokSummary = useMemo(
    () => calculateTranslok524113Summary(filteredTranslokEntries),
    [filteredTranslokEntries]
  );

  const completeCount = useMemo(
    () => entries.filter((e) => e.statusBukti === 'Lengkap / Lunas').length,
    [entries]
  );

  const handleOpenNewInput = (forceMode?: 'perjadin' | 'translok524113') => {
    if (!requireOperatorInputAccess()) {
      return;
    }
    setEditingEntry(null);
    const useTranslok =
      forceMode === 'translok524113' ||
      (!forceMode && activeTab === 'translok524113');
    if (useTranslok) {
      setTranslokModalOpen(true);
    } else {
      setWizardOpen(true);
    }
  };

  const handleEditEntry = (entry: PerjadinEntry) => {
    if (!requireOperatorInputAccess()) return;
    setEditingEntry(entry);
    if (isTranslok524113(entry)) {
      setTranslokModalOpen(true);
    } else {
      setWizardOpen(true);
    }
  };

  const navLinks = (
    <nav
      className="flex flex-wrap items-center gap-5 text-sm font-medium"
      aria-label="Navigasi utama"
    >
      <button
        type="button"
        onClick={() => setActiveTab('ledger')}
        className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
          activeTab === 'ledger'
            ? 'border-[#144845] font-semibold text-[#144845]'
            : 'border-transparent text-slate-600 hover:text-slate-900'
        }`}
      >
        Data Rekapitulasi
      </button>
      <button
        type="button"
        onClick={() => setActiveTab('translok524113')}
        className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
          activeTab === 'translok524113'
            ? 'border-[#144845] font-semibold text-[#144845]'
            : 'border-transparent text-slate-600 hover:text-slate-900'
        }`}
      >
        Translok (524113)
      </button>
      <button
        type="button"
        onClick={() => setActiveTab('template')}
        className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
          activeTab === 'template'
            ? 'border-[#144845] font-semibold text-[#144845]'
            : 'border-transparent text-slate-600 hover:text-slate-900'
        }`}
      >
        Format Spreadsheet
      </button>
      <button
        type="button"
        onClick={() => setActiveTab('pejabat')}
        className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
          activeTab === 'pejabat'
            ? 'border-[#144845] font-semibold text-[#144845]'
            : 'border-transparent text-slate-600 hover:text-slate-900'
        }`}
      >
        Pengaturan Pejabat
      </button>
      <button
        type="button"
        onClick={() => setActiveTab('users')}
        className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
          activeTab === 'users'
            ? 'border-[#144845] font-semibold text-[#144845]'
            : 'border-transparent text-slate-600 hover:text-slate-900'
        }`}
      >
        Operator Jaldis
        {isAdminUser && pendingUsersCount > 0
          ? ` (${pendingUsersCount})`
          : ''}
      </button>
    </nav>
  );

  const primaryActionBtn = (
    <div className="flex items-center shrink-0">
      <button
        type="button"
        onClick={() => handleOpenNewInput()}
        data-operator-locked={!isOperatorAllowed}
        title={
          isOperatorAllowed
            ? undefined
            : inputBlockReason ||
              'Khusus Operator Perjalanan Dinas yang disetujui Admin'
        }
        className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${
          isOperatorAllowed
            ? 'bg-[#144845] text-white hover:bg-[#0f3835]'
            : 'border border-slate-300 bg-slate-100 text-slate-600 hover:bg-slate-200'
        }`}
      >
        {isOperatorAllowed ? (
          <Plus className="h-4 w-4" />
        ) : (
          <Lock className="h-4 w-4" />
        )}
        {activeTab === 'translok524113'
          ? 'Input Translok 524113'
          : 'Input Perjadin Baru'}
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Bar Contract: Hidden when ?embed=true for clean SI-PANTAU integration */}
      {!isEmbedMode && (
        <header className="no-print border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-6 px-6 py-4">
            {/* Zone 1: Brand Wordmark & Satker */}
            <div className="flex flex-col shrink-0">
              <span className="text-lg font-bold tracking-tight text-[#144845] whitespace-nowrap">
                Rekapitulasi SPM Perjadin
              </span>
              <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                {meta.unitKerja}
              </span>
            </div>

            {/* Zone 2: Clean Text Nav Links */}
            {navLinks}

            {/* Zone 3: 1 Primary Action (Strictly Gated to Approved Operator) */}
            {primaryActionBtn}
          </div>
        </header>
      )}

      <main
        className={`mx-auto max-w-[1440px] space-y-6 px-6 ${
          isEmbedMode ? 'py-4' : 'py-6'
        }`}
      >
        {isEmbedMode && (
          <div className="no-print flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3">
            {navLinks}
            {externalEmbedRole === 'Pegawai' ? null : primaryActionBtn}
          </div>
        )}
        {/* Google Sheets Sync & Export Toolbar */}
        {!isEmbedMode && (
          <section
            aria-label="Koneksi Google Sheets dan Ekspor"
            className="no-print flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-5 py-3.5"
          >
          <div className="flex flex-wrap items-center gap-3">
            {!user ? (
              <>
                <GoogleSignInButton
                  onClick={handleLogin}
                  disabled={isLoggingIn}
                />
                <span className="text-xs text-slate-600">
                  Masuk dengan Google untuk verifikasi{' '}
                  <strong>Operator Perjalanan Dinas</strong> &amp; sinkronisasi
                  Google Sheets.
                </span>
              </>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-700">
                  <FileSpreadsheet className="h-4 w-4 text-[#144845]" />
                  <span>
                    Akun:{' '}
                    <strong className="font-semibold text-slate-900">
                      {user.email || user.displayName}
                    </strong>
                  </span>
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('users')}
                    className="font-semibold text-[#144845] hover:underline"
                  >
                    Peran:{' '}
                    {myAccess
                      ? `${formatRoleLabel(myAccess.role)} (${formatApprovalStatusLabel(myAccess.status)})`
                      : isAdminUser
                      ? 'Admin Utama'
                      : 'Belum Terdaftar'}
                  </button>
                </div>
                <span className="text-slate-300" aria-hidden="true">
                  ·
                </span>
                {!hasSheetsToken ? (
                  <button
                    type="button"
                    disabled={isLoggingIn}
                    onClick={handleLogin}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#144845] bg-white px-3 py-1.5 text-xs font-semibold text-[#144845] hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Hubungkan Izin Sheets
                  </button>
                ) : sheetConn ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href={sheetConn.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#144845] hover:underline"
                    >
                      <span>{sheetConn.title}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={() =>
                        setPendingSheetSync({
                          spreadsheetId: sheetConn.spreadsheetId,
                          title: sheetConn.title,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#144845] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#0f3835] disabled:opacity-60 whitespace-nowrap"
                    >
                      <CloudUpload className="h-3.5 w-3.5" />
                      Simpan ke Sheets
                    </button>
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={handleReloadFromSheet}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Muat dari Sheets
                    </button>
                    <button
                      type="button"
                      onClick={() => setLinkModalOpen(true)}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 hover:underline whitespace-nowrap"
                    >
                      Ganti Sheet
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setLinkModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#144845] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0f3835] whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-3.5 w-3.5" />
                    Buat / Hubungkan Google Sheet
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  aria-label="Keluar dari akun Google"
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 whitespace-nowrap"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Keluar
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              {isExporting524113 ? 'Ekspor CSV 524113' : 'Ekspor CSV'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'translok524113') {
                  setTemplateMode('524113');
                }
                setActiveTab('template');
                setTimeout(() => window.print(), 100);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak
            </button>
          </div>
        </section>
        )}

        {isEmbedMode && (
          <div className="no-print flex flex-wrap items-center justify-end gap-2.5">
            {externalEmbedRole === 'Pegawai' ? null : (
              <button
                type="button"
                onClick={() => handleOpenNewInput()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#144845] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0f3835] whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                {activeTab === 'translok524113'
                  ? 'Input Translok 524113'
                  : 'Input Perjadin Baru'}
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              {isExporting524113 ? 'Ekspor CSV 524113' : 'Ekspor CSV'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (activeTab === 'translok524113') {
                  setTemplateMode('524113');
                }
                setActiveTab('template');
                setTimeout(() => window.print(), 100);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              Cetak
            </button>
          </div>
        )}

        {/* Feedback Banner */}
        {notice && (
          <div
            role="status"
            className={`no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
              notice.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : 'border-red-200 bg-red-50 text-red-900'
            }`}
          >
            <span>{notice.text}</span>
            <div className="flex items-center gap-3">
              {notice.type === 'error' && !isOperatorAllowed && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('users');
                    setNotice(null);
                  }}
                  className="text-xs font-semibold underline"
                >
                  Buka Pengguna &amp; Peran
                </button>
              )}
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="text-xs font-semibold underline"
              >
                Tutup
              </button>
            </div>
          </div>
        )}

        {/* 2-Column KPI Summary Strip */}
        {activeTab === 'users' || activeTab === 'pejabat' ? null : activeTab === 'translok524113' ? (
          <section
            aria-label="Ringkasan Transportasi Lokal Akun 524113"
            className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
          >
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Total Realisasi Translok (524113)
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-[#144845]">
                {formatCurrencyRp(translokSummary.totalRealisasi)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {translokSummary.jumlahPelaksana} Pelaksana ·{' '}
                {translokSummary.totalKaliHari} Hari/Kali
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Rata-rata Tarif / Hari
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {formatCurrencyRp(translokSummary.rataRataTarif)}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Kode Akun: 524113 (Dalam Kota)
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Jumlah SPM Akun 524113
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {translokSummary.jumlahSpm}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Periode: {meta.periodeLaporan || '-'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Kelengkapan Bukti SPJ 524113
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {translokSummary.completeCount} / {translokEntries.length}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {translokEntries.length === 0
                  ? 'Belum ada data transportasi lokal'
                  : `${translokEntries.length - translokSummary.completeCount} menunggu kelengkapan`}
              </div>
            </div>
          </section>
        ) : (
          <section
            aria-label="Ringkasan Anggaran Perjalanan Dinas"
            className="no-print grid grid-cols-1 gap-4 sm:grid-cols-2"
          >
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Total Realisasi Perjadin
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {formatCurrencyRp(summary.totalRealisasi)}
              </div>
              <div className="mt-1 text-xs text-slate-500 tabular-nums">
                {summary.jumlahPelaksana} Pelaksana · {summary.totalHari} Hari · Periode: {meta.periodeLaporan || '-'}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <div className="text-xs font-medium text-slate-500">
                Kelengkapan Bukti SPJ
              </div>
              <div className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                {completeCount} / {entries.length}
              </div>
              <div className="mt-1 text-xs text-slate-500">
                {entries.length === 0
                  ? 'Belum ada data perjalanan'
                  : `${entries.length - completeCount} menunggu kelengkapan`}
              </div>
            </div>
          </section>
        )}

        {/* Active View */}
        {activeTab === 'ledger' && (
          <section className="space-y-4">
            {/* Filter & Search Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  aria-label="Cari pelaksana, No SPM, No SPBy, No Kuitansi, tujuan, atau keperluan"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, SPM, SPBy, kuitansi..."
                  className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <span>Bayar:</span>
                  <select
                    aria-label="Filter metode pembayaran"
                    value={metodeFilter}
                    onChange={(e) =>
                      setMetodeFilter(
                        e.target.value as 'Semua' | 'LS' | 'UP'
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-[#144845]"
                  >
                    <option value="Semua">Semua</option>
                    <option value="LS">LS</option>
                    <option value="UP">UP</option>
                  </select>
                </label>

                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <span>Akun:</span>
                  <select
                    value={akunFilter}
                    onChange={(e) => setAkunFilter(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-[#144845]"
                  >
                    {akunList.map((akun) => (
                      <option key={akun} value={akun}>
                        {akun}
                      </option>
                    ))}
                  </select>
                </label>

                {spmList.length > 1 && (
                  <label className="flex items-center gap-2 text-xs text-slate-600">
                    <span>No. SPM:</span>
                    <select
                      value={spmFilter}
                      onChange={(e) => setSpmFilter(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-[#144845]"
                    >
                      {spmList.map((spm) => (
                        <option key={spm} value={spm}>
                          {spm}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div
                  className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
                  role="group"
                  aria-label="Filter status bukti"
                >
                  {[
                    'Semua',
                    'Lengkap / Lunas',
                    'Menunggu Kwitansi',
                    'Belum Lengkap',
                  ].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        statusFilter === st
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Data Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              {filteredEntries.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-300" />
                  <h3 className="mt-3 text-base font-semibold text-slate-900">
                    {!user
                      ? 'Masuk untuk melihat data perjalanan dinas'
                      : !isMemberAllowed
                      ? 'Akun belum disetujui untuk mengakses data'
                      : entries.length === 0
                      ? 'Belum ada data perjalanan dinas'
                      : 'Tidak ada data yang sesuai filter'}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {!user
                      ? 'Silakan masuk dengan akun Google yang terdaftar agar data rekapitulasi sinkron dengan database.'
                      : !isMemberAllowed
                      ? 'Status akun Anda belum disetujui Admin. Periksa atau ajukan akses Operator Perjalanan Dinas di menu Pengguna & Peran.'
                      : entries.length === 0
                      ? isOperatorAllowed
                        ? 'Tambahkan pelaksana SPM perjalanan dinas pertama melalui formulir 6 tahap.'
                        : 'Belum ada data yang diinput oleh Operator Perjalanan Dinas yang disetujui.'
                      : 'Ubah kata kunci pencarian atau reset filter status bukti.'}
                  </p>
                  {entries.length === 0 && (
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                      {!user ? (
                        <GoogleSignInButton
                          onClick={handleLogin}
                          disabled={isLoggingIn}
                        />
                      ) : isOperatorAllowed ? (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOpenNewInput('perjadin')}
                            className="inline-flex items-center gap-2 rounded-lg bg-[#144845] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0f3835]"
                          >
                            <Plus className="h-4 w-4" />
                            Input Perjadin Pertama
                          </button>
                          <button
                            type="button"
                            disabled={isRbacBusy}
                            onClick={() => void handleLoadSeedData()}
                            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                          >
                            Muat Contoh Data Awal
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveTab('users')}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          <Lock className="h-4 w-4" />
                          {isAdminUser
                            ? 'Kelola Operator di Pengguna & Peran'
                            : 'Perlu Akses Operator Perjalanan Dinas'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="py-3 pr-1 pl-2.5 font-semibold whitespace-nowrap">
                          No
                        </th>
                        <th className="px-1 py-3 font-semibold whitespace-nowrap">
                          Dok. Bayar
                        </th>
                        <th className="px-1 py-3 font-semibold whitespace-nowrap">
                          Pelaksana &amp; NIP
                        </th>
                        <th className="px-1 py-3 font-semibold">
                          Jabatan / Gol &amp; SPPD
                        </th>
                        <th className="px-1 py-3 font-semibold">
                          Tujuan &amp; Keperluan
                        </th>
                        <th className="px-1 py-3 font-semibold whitespace-nowrap">
                          Tanggal &amp; Lama
                        </th>
                        <th className="px-1 py-3 text-right font-semibold whitespace-nowrap">
                          Uang Harian
                        </th>
                        <th className="px-1 py-3 text-right font-semibold whitespace-nowrap">
                          Transportasi
                        </th>
                        <th className="px-1 py-3 text-right font-semibold whitespace-nowrap">
                          Hotel
                        </th>
                        <th className="px-1 py-3 text-right font-semibold whitespace-nowrap">
                          Lainnya
                        </th>
                        <th className="px-1 py-3 text-right font-semibold whitespace-nowrap">
                          Total Biaya
                        </th>
                        <th className="px-1 py-3 font-semibold whitespace-nowrap">
                          Status Bukti
                        </th>
                        <th className="py-3 pr-2.5 pl-1 text-right font-semibold whitespace-nowrap">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredEntries.map((entry, idx) => {
                        const t = calculateEntryTotals(entry);
                        const metode = entry.metodePembayaran || 'LS';
                        return (
                          <tr
                            key={entry.id}
                            className="transition-colors hover:bg-slate-50/80"
                          >
                            <td className="py-2.5 pr-1 pl-2.5 font-mono text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="px-1 py-2.5 max-w-[116px]">
                              {metode === 'UP' ? (
                                <>
                                  <div
                                    className="truncate font-mono text-[11px] font-semibold text-[#144845]"
                                    title={`SPBy: ${entry.noSpby || '-'}`}
                                  >
                                    SPBy {entry.noSpby || '-'}
                                  </div>
                                  <div
                                    className="truncate font-mono text-[10px] text-slate-700"
                                    title={`Kuitansi: ${entry.noKuitansi || '-'}`}
                                  >
                                    Kwt {entry.noKuitansi || '-'}
                                  </div>
                                  <div className="truncate font-mono text-[10px] text-slate-500">
                                    UP · {entry.kodeAkun || '-'}
                                    {entry.noSpm ? ` · ${entry.noSpm}` : ''}
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="font-mono text-[11px] font-semibold text-[#144845]">
                                    {entry.noSpm || '-'}
                                  </div>
                                  <div className="font-mono text-[10px] text-slate-500">
                                    LS · {entry.kodeAkun || '-'}
                                  </div>
                                </>
                              )}
                            </td>
                            <td className="px-1 py-2.5 max-w-[126px]">
                              <div className="truncate font-semibold text-slate-900" title={entry.namaPelaksana}>
                                {entry.namaPelaksana}
                              </div>
                              <div className="truncate font-mono text-[10.5px] text-slate-500 tabular-nums">
                                {entry.nipNik || '-'}
                              </div>
                            </td>
                            <td className="px-1 py-2.5 max-w-[130px]">
                              <div className="truncate text-slate-800" title={formatJabatanGolongan(entry)}>
                                {formatJabatanGolongan(entry)}
                              </div>
                              <div className="truncate text-[10.5px] text-slate-500" title={formatSppdLabel(entry)}>
                                {formatSppdLabel(entry)}
                              </div>
                            </td>
                            <td className="px-1 py-2.5 max-w-[122px]">
                              <div className="truncate font-medium text-slate-900" title={entry.tujuan}>
                                {entry.tujuan}
                              </div>
                              <div className="truncate text-[10.5px] text-slate-500" title={entry.uraianPenugasan}>
                                {entry.uraianPenugasan}
                              </div>
                            </td>
                            <td className="px-1 py-2.5 whitespace-nowrap">
                              <div className="font-mono text-[10.5px] text-slate-700 tabular-nums">
                                {entry.tanggalMulai || '-'}
                              </div>
                              <div className="font-mono text-[10.5px] text-slate-500 tabular-nums">
                                s.d. {entry.tanggalSelesai || '-'} ({t.lamaHari} hr)
                              </div>
                            </td>
                            <td className="px-1 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-slate-800 whitespace-nowrap">
                              {formatCurrencyRp(t.uangHarianTotal)}
                            </td>
                            <td className="px-1 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-slate-800 whitespace-nowrap">
                              {formatCurrencyRp(t.transportasiTotal)}
                            </td>
                            <td className="px-1 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-slate-800 whitespace-nowrap">
                              {formatCurrencyRp(t.hotelTotal)}
                            </td>
                            <td className="px-1 py-2.5 text-right font-mono text-[11.5px] tabular-nums text-slate-800 whitespace-nowrap">
                              {formatCurrencyRp(t.biayaLainnyaTotal)}
                            </td>
                            <td className="px-1 py-2.5 text-right font-mono text-[11.5px] font-bold tabular-nums text-slate-900 whitespace-nowrap">
                              {formatCurrencyRp(t.totalBiaya)}
                            </td>
                            <td className="px-1 py-2.5 text-[11.5px] whitespace-nowrap">
                              <span
                                className={`font-medium ${
                                  entry.statusBukti === 'Lengkap / Lunas'
                                    ? 'text-emerald-700'
                                    : entry.statusBukti === 'Belum Lengkap'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {entry.statusBukti}
                              </span>
                            </td>
                            <td className="py-2.5 pr-2.5 pl-1 text-right whitespace-nowrap">
                              {isOperatorAllowed ? (
                                <div className="inline-flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() => handleEditEntry(entry)}
                                    aria-label={`Edit ${entry.namaPelaksana}`}
                                    title="Edit"
                                    className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#144845]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicateEntry(entry)}
                                    aria-label={`Duplikat ${entry.namaPelaksana}`}
                                    title="Duplikat"
                                    className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(entry)}
                                    aria-label={`Hapus ${entry.namaPelaksana}`}
                                    title="Hapus"
                                    className="rounded-md p-1 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : canDeleteEntry ? (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(entry)}
                                  aria-label={`Hapus ${entry.namaPelaksana}`}
                                  title="Hapus (Admin)"
                                  className="rounded-md p-1 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                <span
                                  title={
                                    inputBlockReason ||
                                    'Khusus Operator Perjalanan Dinas'
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] text-slate-400"
                                >
                                  <Lock className="h-3 w-3" />
                                  Baca Saja
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-slate-300 bg-slate-50 font-bold text-slate-900">
                        <td className="py-3 pr-1 pl-2.5" colSpan={5}>
                          TOTAL KESELURUHAN ({filteredEntries.length} Pelaksana)
                        </td>
                        <td className="px-1 py-3 font-mono tabular-nums whitespace-nowrap">
                          {filteredSummary.totalHari} hari
                        </td>
                        <td className="px-1 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatCurrencyRp(filteredSummary.totalUangHarian)}
                        </td>
                        <td className="px-1 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatCurrencyRp(filteredSummary.totalTransportasi)}
                        </td>
                        <td className="px-1 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatCurrencyRp(filteredSummary.totalHotel)}
                        </td>
                        <td className="px-1 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatCurrencyRp(filteredSummary.totalBiayaLainnya)}
                        </td>
                        <td className="px-1 py-3 text-right font-mono tabular-nums text-[#144845] whitespace-nowrap">
                          {formatCurrencyRp(filteredSummary.totalRealisasi)}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'translok524113' && (
          <section className="space-y-4">
            {/* Filter & Action Bar for Akun 524113 */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  aria-label="Cari pelaksana, No SPM, No SPBy, No Kuitansi, lokasi, atau kegiatan translok 524113"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari nama, SPM, SPBy, kuitansi..."
                  className="w-full rounded-lg border border-slate-200 py-2 pr-3 pl-9 text-sm text-slate-900 focus:border-[#144845] focus:outline-none focus:ring-2 focus:ring-[#144845]/15"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  <span>Bayar:</span>
                  <select
                    aria-label="Filter metode pembayaran translok"
                    value={metodeFilter}
                    onChange={(e) =>
                      setMetodeFilter(
                        e.target.value as 'Semua' | 'LS' | 'UP'
                      )
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-[#144845]"
                  >
                    <option value="Semua">Semua</option>
                    <option value="LS">LS</option>
                    <option value="UP">UP</option>
                  </select>
                </label>

                {translokSpmList.length > 1 && (
                  <label className="flex items-center gap-2 text-xs text-slate-600">
                    <span>No. SPM:</span>
                    <select
                      value={spmFilter}
                      onChange={(e) => setSpmFilter(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-mono font-semibold text-[#144845]"
                    >
                      {translokSpmList.map((spm) => (
                        <option key={spm} value={spm}>
                          {spm}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <div
                  className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1"
                  role="group"
                  aria-label="Filter status bukti translok"
                >
                  {[
                    'Semua',
                    'Lengkap / Lunas',
                    'Menunggu Kwitansi',
                    'Belum Lengkap',
                  ].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                        statusFilter === st
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Translok 524113 Data Table */}
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              {filteredTranslokEntries.length === 0 ? (
                <div className="px-6 py-16 text-center">
                  <FileSpreadsheet className="mx-auto h-10 w-10 text-slate-300" />
                  <h3 className="mt-3 text-base font-semibold text-slate-900">
                    {!user
                      ? 'Masuk untuk melihat data Transportasi Lokal (Akun 524113)'
                      : !isMemberAllowed
                      ? 'Akun belum disetujui untuk mengakses data'
                      : translokEntries.length === 0
                      ? 'Belum ada data Transportasi Lokal (Akun 524113)'
                      : 'Tidak ada data Akun 524113 yang sesuai filter'}
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    {!user
                      ? 'Silakan masuk dengan akun Google yang terdaftar agar data Translok 524113 sinkron dengan database.'
                      : !isMemberAllowed
                      ? 'Status akun Anda belum disetujui Admin. Periksa atau ajukan akses Operator Perjalanan Dinas di menu Pengguna & Peran.'
                      : translokEntries.length === 0
                      ? isOperatorAllowed
                        ? 'Catat perjalanan dinas dalam kota (Akun 524113) secara tunggal maupun massal.'
                        : 'Belum ada data Translok 524113 yang diinput oleh Operator Perjalanan Dinas yang disetujui.'
                      : 'Ubah kata kunci pencarian atau reset filter status bukti.'}
                  </p>
                  {translokEntries.length === 0 && (
                    <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                      {!user ? (
                        <GoogleSignInButton
                          onClick={handleLogin}
                          disabled={isLoggingIn}
                        />
                      ) : isOperatorAllowed ? (
                        <button
                          type="button"
                          onClick={() => handleOpenNewInput('translok524113')}
                          className="inline-flex items-center gap-2 rounded-lg bg-[#144845] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0f3835]"
                        >
                          <Plus className="h-4 w-4" />
                          Input Translok 524113 Pertama
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setActiveTab('users')}
                          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"
                        >
                          <Lock className="h-4 w-4" />
                          {isAdminUser
                            ? 'Kelola Operator di Pengguna & Peran'
                            : 'Perlu Akses Operator Perjalanan Dinas'}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50 text-slate-600">
                        <th className="py-3 pr-2 pl-4 font-semibold whitespace-nowrap">
                          No
                        </th>
                        <th className="px-2 py-3 font-semibold whitespace-nowrap">
                          Dok. Bayar
                        </th>
                        <th className="px-2 py-3 font-semibold whitespace-nowrap">
                          Pelaksana &amp; NIP
                        </th>
                        <th className="px-2 py-3 font-semibold">
                          Jabatan / Gol &amp; ST
                        </th>
                        <th className="px-2 py-3 font-semibold">
                          Lokasi Tujuan &amp; Kegiatan
                        </th>
                        <th className="px-2 py-3 font-semibold whitespace-nowrap">
                          Tanggal Tugas
                        </th>
                        <th className="px-2 py-3 text-right font-semibold whitespace-nowrap">
                          Hari/Kali
                        </th>
                        <th className="px-2 py-3 text-right font-semibold whitespace-nowrap">
                          Tarif / Hari
                        </th>
                        <th className="px-2 py-3 text-right font-semibold whitespace-nowrap">
                          Total Translok
                        </th>
                        <th className="px-2 py-3 font-semibold whitespace-nowrap">
                          Status Bukti
                        </th>
                        <th className="py-3 pr-4 pl-2 text-right font-semibold whitespace-nowrap">
                          Aksi
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {filteredTranslokEntries.map((entry, idx) => {
                        const b = getEntryTranslokBreakdown(entry);
                        const metode = entry.metodePembayaran || 'LS';
                        return (
                          <tr
                            key={entry.id}
                            className="transition-colors hover:bg-slate-50/80"
                          >
                            <td className="py-3 pr-2 pl-4 font-mono text-slate-500">
                              {idx + 1}
                            </td>
                            <td className="px-2 py-3 max-w-[155px]">
                              {metode === 'UP' ? (
                                <>
                                  <div
                                    className="truncate font-mono font-semibold text-[#144845]"
                                    title={`SPBy: ${entry.noSpby || '-'}`}
                                  >
                                    SPBy {entry.noSpby || '-'}
                                  </div>
                                  <div
                                    className="truncate font-mono text-[10px] text-slate-700"
                                    title={`Kuitansi: ${entry.noKuitansi || '-'}`}
                                  >
                                    Kwt {entry.noKuitansi || '-'}
                                  </div>
                                  <div className="truncate font-mono text-[10px] text-slate-500">
                                    UP · Akun 524113
                                    {entry.noSpm ? ` · ${entry.noSpm}` : ''}
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div className="font-mono font-semibold text-[#144845]">
                                    {entry.noSpm || '-'}
                                  </div>
                                  <div className="font-mono text-[10px] text-slate-500">
                                    LS · Akun 524113
                                  </div>
                                </>
                              )}
                            </td>
                            <td className="px-2 py-3 max-w-[165px]">
                              <div
                                className="truncate font-semibold text-slate-900"
                                title={entry.namaPelaksana}
                              >
                                {entry.namaPelaksana}
                              </div>
                              <div className="font-mono text-[11px] text-slate-500 tabular-nums">
                                {entry.nipNik || '-'}
                              </div>
                            </td>
                            <td className="px-2 py-3 max-w-[175px]">
                              <div
                                className="truncate text-slate-800"
                                title={formatJabatanGolongan(entry)}
                              >
                                {formatJabatanGolongan(entry)}
                              </div>
                              <div
                                className="truncate text-[11px] text-slate-500"
                                title={formatSppdLabel(entry)}
                              >
                                {formatSppdLabel(entry)}
                              </div>
                            </td>
                            <td className="px-2 py-3 max-w-[200px]">
                              <div
                                className="truncate font-medium text-slate-900"
                                title={entry.tujuan}
                              >
                                {entry.tujuan || '-'}
                              </div>
                              <div
                                className="truncate text-[11px] text-slate-500"
                                title={entry.uraianPenugasan}
                              >
                                {entry.uraianPenugasan || '-'}
                              </div>
                            </td>
                            <td className="px-2 py-3 font-mono text-[11px] tabular-nums text-slate-700 whitespace-nowrap">
                              {formatTanggalTugasLabel(entry)}
                            </td>
                            <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                              {b.lamaHari}
                            </td>
                            <td className="px-2 py-3 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                              {formatCurrencyRp(b.tarifTranslok)}
                            </td>
                            <td className="px-2 py-3 text-right font-mono font-bold tabular-nums text-[#144845] whitespace-nowrap">
                              {formatCurrencyRp(b.totalTranslok)}
                            </td>
                            <td className="px-2 py-3 whitespace-nowrap">
                              <span
                                className={`font-medium ${
                                  entry.statusBukti === 'Lengkap / Lunas'
                                    ? 'text-emerald-700'
                                    : entry.statusBukti === 'Belum Lengkap'
                                    ? 'text-red-700'
                                    : 'text-amber-700'
                                }`}
                              >
                                {entry.statusBukti}
                              </span>
                            </td>
                            <td className="py-3 pr-4 pl-2 text-right whitespace-nowrap">
                              {isOperatorAllowed ? (
                                <div className="inline-flex items-center gap-0.5">
                                  <button
                                    type="button"
                                    onClick={() => handleEditEntry(entry)}
                                    aria-label={`Edit ${entry.namaPelaksana}`}
                                    title="Edit"
                                    className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#144845]"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDuplicateEntry(entry)}
                                    aria-label={`Duplikat ${entry.namaPelaksana}`}
                                    title="Duplikat"
                                    className="rounded-md p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
                                  >
                                    <Copy className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(entry)}
                                    aria-label={`Hapus ${entry.namaPelaksana}`}
                                    title="Hapus"
                                    className="rounded-md p-1 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : canDeleteEntry ? (
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget(entry)}
                                  aria-label={`Hapus ${entry.namaPelaksana}`}
                                  title="Hapus (Admin)"
                                  className="rounded-md p-1 text-slate-500 transition-colors hover:bg-red-50 hover:text-red-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                <span
                                  title={
                                    inputBlockReason ||
                                    'Khusus Operator Perjalanan Dinas'
                                  }
                                  className="inline-flex items-center gap-1 text-[11px] text-slate-400"
                                >
                                  <Lock className="h-3 w-3" />
                                  Baca Saja
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-slate-300 bg-slate-50 font-bold text-slate-900">
                        <td className="py-3 pr-2 pl-4" colSpan={6}>
                          TOTAL KESELURUHAN AKUN 524113 (
                          {filteredTranslokEntries.length} Pelaksana)
                        </td>
                        <td className="px-2 py-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {filteredTranslokSummary.totalKaliHari} kali
                        </td>
                        <td className="px-2 py-3" />
                        <td className="px-2 py-3 text-right font-mono tabular-nums text-[#144845] whitespace-nowrap">
                          {formatCurrencyRp(
                            filteredTranslokSummary.totalRealisasi
                          )}
                        </td>
                        <td colSpan={2} />
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </section>
        )}

        {activeTab === 'template' && (
          <SpreadsheetPreview
            entries={
              templateMode === '524113'
                ? filteredTranslokEntries
                : filteredEntries
            }
            meta={meta}
            templateMode={templateMode}
            onTemplateModeChange={setTemplateMode}
            onUpdateMeta={handleUpdateMeta}
          />
        )}

        {activeTab === 'pejabat' && (
          <PengaturanPejabatPanel
            meta={meta}
            isAdminUser={isAdminUser}
            isSignedIn={Boolean(user)}
            isBusy={isRbacBusy || isLoggingIn}
            onSaveMeta={handleSaveOfficialMeta}
            onLogin={handleLogin}
          />
        )}

        {activeTab === 'users' && (
          <UsersRolesPanel
            currentUser={user}
            myAccess={myAccess}
            allUsers={allUsers}
            isAdminUser={isAdminUser}
            isBusy={isRbacBusy || isLoggingIn}
            onLogin={handleLogin}
            onRegisterOrUpdateUser={handleRegisterOrUpdateUser}
            onApproveUser={handleApproveUser}
            onSuspendUser={handleSuspendUser}
            onChangeUserRole={handleChangeUserRole}
            onDeleteUser={(record) => setDeleteUserTarget(record)}
            onSubmitSelfRequest={handleSubmitSelfRequest}
          />
        )}
      </main>

      {/* 6-Step Perjalanan Dinas Wizard */}
      <PerjadinWizardModal
        isOpen={wizardOpen && isOperatorAllowed}
        editingEntry={editingEntry}
        referenceEntry={entries[0] || null}
        onSaveEntries={handleSaveWizardEntries}
        onClose={() => {
          setWizardOpen(false);
          setEditingEntry(null);
        }}
      />

      {/* Batch & Single Input Translok Akun 524113 Modal */}
      <Translok524113Modal
        isOpen={translokModalOpen && isOperatorAllowed}
        editingEntry={editingEntry}
        referenceSpm={translokEntries[0]?.noSpm || '03051T'}
        onSaveEntries={handleSaveWizardEntries}
        onClose={() => {
          setTranslokModalOpen(false);
          setEditingEntry(null);
        }}
      />

      {/* Link / Create Google Sheets Modal */}
      <LinkSheetModal
        isOpen={linkModalOpen}
        defaultTitle={`Rekapitulasi SPM Perjadin - ${
          meta.periodeLaporan || '2026'
        }`}
        isBusy={isSyncing}
        onCreateNew={handleCreateSpreadsheet}
        onLinkExisting={handleLinkExisting}
        onClose={() => setLinkModalOpen(false)}
      />

      {/* Delete Entry Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Hapus Data Pelaksana?"
        description={`Apakah Anda yakin ingin menghapus data perjalanan dinas atas nama "${deleteTarget?.namaPelaksana}" dari daftar rekapitulasi?`}
        confirmLabel="Hapus Data"
        variant="danger"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Delete User Access Confirmation */}
      <ConfirmModal
        isOpen={Boolean(deleteUserTarget)}
        title="Hapus Akses Pengguna?"
        description={`Apakah Anda yakin ingin mencabut dan menghapus akses email "${deleteUserTarget?.email}" dari daftar Pengguna & Peran?`}
        confirmLabel="Hapus Pengguna"
        variant="danger"
        isLoading={isRbacBusy}
        onConfirm={handleConfirmDeleteUser}
        onCancel={() => setDeleteUserTarget(null)}
      />

      {/* Mandatory Confirmation Before Mutating Google Spreadsheet */}
      <ConfirmModal
        isOpen={Boolean(pendingSheetSync)}
        title="Simpan Pembaruan ke Google Sheets?"
        description={`Aplikasi akan memperbarui isi spreadsheet "${pendingSheetSync?.title}" dengan data rekapitulasi saat ini.`}
        details={[
          `Tab "Rekapitulasi Perjadin": ${entries.length} pelaksana & ringkasan akun 524111`,
          `Tab "Translok 524113": ${translokEntries.length} penerima transportasi lokal`,
          `Tab "Detail_SPM": data lengkap 6 tahap untuk sinkronisasi ulang`,
          `Total Realisasi: ${formatCurrencyRp(summary.totalRealisasi)}`,
        ]}
        confirmLabel="Simpan ke Spreadsheet"
        isLoading={isSyncing}
        onConfirm={handleConfirmSyncToSheet}
        onCancel={() => setPendingSheetSync(null)}
      />
    </div>
  );
}
