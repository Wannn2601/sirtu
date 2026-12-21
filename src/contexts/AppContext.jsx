"use client";

import {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useRef,
  useCallback,
} from "react";
import { firestoreService, db } from "../services/firebase";
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  deleteDoc,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
import { validateUserSubscription } from "../utils/clientUtils";

// Session & inactivity management utilities
const SESSION_KEY = "sirtu_session";
const DEFAULT_WEBSITE_URL = "https://www.0508padangsari.or.id/";
const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000; // 5 menit tanpa interaksi
const ACTIVITY_SYNC_THROTTLE_MS = 15 * 1000; // Sync ke Firestore maks tiap 15 detik
const INTERACTION_CHECK_INTERVAL_MS = 10 * 1000; // Cek tiap 10 detik

const normalizePhoneDigits = (rawPhone) => {
  let cleaned = String(rawPhone || "").replace(/[^0-9]/g, "");
  if (cleaned.startsWith("0")) cleaned = `62${cleaned.slice(1)}`;
  return cleaned;
};

const formatHMS = (ms = Date.now()) => {
  const d = new Date(Number(ms));
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const parseHMSTodayMillis = (hms) => {
  if (!hms || typeof hms !== "string") return 0;
  const parts = hms.trim().split(":");
  if (parts.length !== 3) return 0;
  const [hh, mm, ss] = parts.map((v) => Number(v));
  if ([hh, mm, ss].some((n) => Number.isNaN(n))) return 0;

  const now = new Date();
  const target = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    hh,
    mm,
    ss,
    0
  );
  if (target.getTime() - now.getTime() > 12 * 60 * 60 * 1000) {
    target.setDate(target.getDate() - 1);
  }
  return target.getTime();
};

const createSessionId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const sanitizeUserForStorage = (user) => {
  if (!user || typeof user !== "object") return null;
  const { password, ...safeUser } = user;
  return safeUser;
};

const parseTimestampMillis = (value) => {
  if (!value) return 0;
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  if (typeof value?.toMillis === "function") return value.toMillis();
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string") {
    const hmsMs = parseHMSTodayMillis(value);
    if (hmsMs > 0) return hmsMs;
    const parsed = Date.parse(value);
    return Number.isNaN(parsed) ? 0 : parsed;
  }
  return 0;
};

const getRemoteInteractionMillis = (remote = {}) =>
  parseTimestampMillis(remote.waktu_interaksi_ts) ||
  parseTimestampMillis(remote.waktu_interaksi_iso) ||
  parseHMSTodayMillis(remote.waktu_interaksi_hms) ||
  parseTimestampMillis(remote.waktu_interaksi);

const getUserIdentityKey = (user) => {
  if (!user || typeof user !== "object") return "";
  return [
    user.docId || "",
    user.id ?? "",
    String(user.username || "").trim().toLowerCase(),
    normalizePhoneDigits(user.hp || user.no_hp || user.username),
    String(user.id_client || user.idClient || "").trim(),
  ].join("|");
};

const isPhoneVerified = (user) => {
  if (!user || typeof user !== "object") return false;

  const mode = String(user.login_mode || "").trim().toLowerCase();
  const level = String(user.level || "").trim().toLowerCase();
  const levelAkun = String(user.level_akun || "").trim().toLowerCase();

  if (
    mode === "client" ||
    level === "client" ||
    levelAkun === "client" ||
    mode === "superadmin" ||
    level === "superadmin" ||
    levelAkun === "superadmin" ||
    level === "super admin" ||
    levelAkun === "super admin"
  ) {
    return true;
  }

  if (user.no_hp_terverifikasi === false || user.terverifikasi === false) {
    return false;
  }

  return (
    user.no_hp_terverifikasi === true ||
    user.terverifikasi === true ||
    String(user.status_verifikasi || "")
      .trim()
      .toLowerCase() === "terverifikasi"
  );
};

const clearAllAuthStorage = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SESSION_KEY);
  localStorage.removeItem("user");
  localStorage.removeItem("userLevel");
  localStorage.removeItem("userPermissions");
  localStorage.removeItem("app_user");
  localStorage.removeItem("app_user_level");
  localStorage.removeItem("app_user_permissions");
  localStorage.removeItem("userId");
};

const saveSession = (user, userLevel, sessionId) => {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();
  const nowHms = formatHMS(now);
  const resolvedSessionId = sessionId || user?.sessionId || createSessionId();
  const safeUser = sanitizeUserForStorage(user);
  const sessionData = {
    user: {
      ...safeUser,
      sessionId: resolvedSessionId,
      waktu_interaksi: nowHms,
      waktu_interaksi_hms: nowHms,
      waktu_interaksi_iso: nowIso,
      waktu_interaksi_ts: now,
    },
    userLevel,
    sessionId: resolvedSessionId,
    loginAt: now,
    waktu_interaksi: nowHms,
    waktu_interaksi_hms: nowHms,
    waktu_interaksi_iso: nowIso,
    waktu_interaksi_ts: now,
    lastActivityAt: now,
    timestamp: now,
    expiresAt: now + INACTIVITY_TIMEOUT_MS,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
  localStorage.setItem("user", JSON.stringify(sessionData.user));
  return sessionData;
};

const touchLocalSessionActivity = (atMs = Date.now()) => {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const iso = new Date(atMs).toISOString();
    const hms = formatHMS(atMs);
    const updated = {
      ...parsed,
      waktu_interaksi: hms,
      waktu_interaksi_hms: hms,
      waktu_interaksi_iso: iso,
      waktu_interaksi_ts: atMs,
      lastActivityAt: atMs,
      timestamp: atMs,
      expiresAt: atMs + INACTIVITY_TIMEOUT_MS,
      user: parsed.user
        ? {
            ...parsed.user,
            waktu_interaksi: hms,
            waktu_interaksi_hms: hms,
            waktu_interaksi_iso: iso,
            waktu_interaksi_ts: atMs,
            lastActivityAt: atMs,
          }
        : parsed.user,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(updated));
    return updated;
  } catch (_) {
    return null;
  }
};

const getSession = () => {
  try {
    const sessionData = localStorage.getItem(SESSION_KEY);
    if (!sessionData) return null;

    const session = JSON.parse(sessionData);
    const lastInteraction =
      parseTimestampMillis(session.waktu_interaksi_ts) ||
      parseTimestampMillis(session.waktu_interaksi_iso) ||
      parseHMSTodayMillis(session.waktu_interaksi_hms) ||
      parseTimestampMillis(session.lastActivityAt) ||
      parseTimestampMillis(session.timestamp);
    if (!lastInteraction || Date.now() - lastInteraction >= INACTIVITY_TIMEOUT_MS) {
      clearAllAuthStorage();
      return null;
    }

    if (!isPhoneVerified(session.user)) {
      clearAllAuthStorage();
      return null;
    }

    return session;
  } catch (error) {
    clearAllAuthStorage();
    return null;
  }
};

const clearSession = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(SESSION_KEY);
};

const getInitialAuthState = () => {
  if (typeof window === "undefined") {
    return {
      isAuthenticated: false,
      user: null,
      userLevel: "superadmin",
      userPermissions: {},
      idClient: null,
      subscriptionStatus: { isValid: false, daysRemaining: 0, message: "" },
    };
  }

  const session = getSession();
  if (session && isPhoneVerified(session.user)) {
    const subscriptionStatus = validateUserSubscription(session.user);
    return {
      isAuthenticated: true,
      user: session.user,
      userLevel: session.userLevel,
      userPermissions:
        session.user?.hak_akses || session.user?.permissions || {},
      idClient: session.user?.id_client,
      subscriptionStatus,
    };
  }

  return {
    isAuthenticated: false,
    user: null,
    userLevel: "superadmin",
    userPermissions: {},
    idClient: null,
    subscriptionStatus: { isValid: false, daysRemaining: 0, message: "" },
  };
};

// Initial state
const initialState = {
  rekeningKegiatan: { data: [] },
  subRekeningKegiatan: { data: [] },
  ageCategories: [],
  dataHunian: { data: [] },
  iurPaymentsData: [],

  auth: getInitialAuthState(),
  ui: {
    sidebarOpen: true,
    currentPage: "dashboard",
    notifications: [],
    loading: false,
    error: null,
  },
  user: {
    users: [
      { id: 1, username: "superadmin", password: "admin123", nama: "Super Administrator", level: "superadmin", status: "aktif" },
      { id: 2, username: "pakrt", password: "pakrt123", nama: "Pak RT", level: "pak rt", status: "aktif" },
      { id: 3, username: "ketuapkk", password: "ketuapkk123", nama: "Ketua PKK", level: "ketua pkk", status: "aktif" },
      { id: 4, username: "bendahara", password: "bendahara123", nama: "Bendahara RT", level: "bendahara", status: "aktif" },
      { id: 5, username: "pengurus1", password: "pengurus123", nama: "Pengurus RT 1", level: "pengurus", status: "aktif" },
      { id: 6, username: "warga1", password: "warga123", nama: "Warga 1", level: "warga", status: "aktif" },
    ],
    ageCategories: [
      { id: 1, kategori: "Balita", dari: 0, sampai: 5 },
      { id: 2, kategori: "Anak-anak", dari: 6, sampai: 12 },
      { id: 3, kategori: "Remaja", dari: 13, sampai: 17 },
      { id: 4, kategori: "Dewasa", dari: 18, sampai: 59 },
      { id: 5, kategori: "Lansia", dari: 60, sampai: 100 },
    ],
  },
  kk: {
    data: [
      { id_kk: "A01-01", nomor_kk: "3201012345678901", nama_kepala_keluarga: "Budi Santoso", alamat: "Jl. Mawar No. 1", blok_hunian: "A01", no_rumah: "1", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2023-01-15", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_budi_santoso.pdf", file_kontrak: null, jumlah_warga: 4 },
      { id_kk: "A01-02", nomor_kk: "3201012345678902", nama_kepala_keluarga: "Siti Rahayu", alamat: "Jl. Mawar No. 2", blok_hunian: "A01", no_rumah: "2", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2023-02-10", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_siti_rahayu.pdf", file_kontrak: null, jumlah_warga: 3 },
      { id_kk: "A02-01", nomor_kk: "3201012345678903", nama_kepala_keluarga: "Ahmad Wijaya", alamat: "Jl. Melati No. 1", blok_hunian: "A02", no_rumah: "1", status_kk: "Penduduk Tidak Tetap", tanggal_daftar_kk: "2023-03-05", tanggal_pindah: "2024-03-05", keterangan: "Kontrak kerja berakhir", file_kk_surat_pengantar: "kk_ahmad_wijaya.pdf", file_kontrak: "kontrak_ahmad_wijaya.pdf", jumlah_warga: 2 },
      { id_kk: "B01-01", nomor_kk: "3201012345678904", nama_kepala_keluarga: "Dewi Lestari", alamat: "Jl. Anggrek No. 1", blok_hunian: "B01", no_rumah: "1", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2023-04-20", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_dewi_lestari.pdf", file_kontrak: null, jumlah_warga: 5 },
      { id_kk: "B01-02", nomor_kk: "3201012345678905", nama_kepala_keluarga: "Rudi Hartono", alamat: "Jl. Anggrek No. 2", blok_hunian: "B01", no_rumah: "2", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2023-05-12", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_rudi_hartono.pdf", file_kontrak: null, jumlah_warga: 3 },
      { id_kk: "B02-01", nomor_kk: "3201012345678906", nama_kepala_keluarga: "Maya Sari", alamat: "Jl. Dahlia No. 1", blok_hunian: "B02", no_rumah: "1", status_kk: "Penduduk Tidak Tetap", tanggal_daftar_kk: "2023-06-08", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_maya_sari.pdf", file_kontrak: "kontrak_maya_sari.pdf", jumlah_warga: 2 },
      { id_kk: "C01-01", nomor_kk: "3201012345678907", nama_kepala_keluarga: "Andi Pratama", alamat: "Jl. Kenanga No. 1", blok_hunian: "C01", no_rumah: "1", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2023-07-15", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_andi_pratama.pdf", file_kontrak: null, jumlah_warga: 4 },
      { id_kk: "C01-02", nomor_kk: "3201012345678908", nama_kepala_keluarga: "Linda Kusuma", alamat: "Jl. Kenanga No. 2", blok_hunian: "C01", no_rumah: "2", status_kk: "Pindah Keluar", tanggal_daftar_kk: "2023-08-01", tanggal_pindah: "2024-08-01", keterangan: "Pindah ke kota lain karena pekerjaan", file_kk_surat_pengantar: "kk_linda_kusuma.pdf", file_kontrak: null, jumlah_warga: 3 },
      { id_kk: "D01-01", nomor_kk: "3201012345678909", nama_kepala_keluarga: "Hendra Gunawan", alamat: "Jl. Cempaka No. 1", blok_hunian: "D01", no_rumah: "1", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2023-09-10", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_hendra_gunawan.pdf", file_kontrak: null, jumlah_warga: 2 },
      { id_kk: "D01-02", nomor_kk: "3201012345678910", nama_kepala_keluarga: "Ratna Dewi", alamat: "Jl. Cempaka No. 2", blok_hunian: "D01", no_rumah: "2", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2024-01-05", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_ratna_dewi.pdf", file_kontrak: null, jumlah_warga: 4 },
      { id_kk: "E01-01", nomor_kk: "3201012345678911", nama_kepala_keluarga: "Bambang Sutrisno", alamat: "Jl. Flamboyan No. 1", blok_hunian: "E01", no_rumah: "1", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2025-01-10", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_bambang_sutrisno.pdf", file_kontrak: null, jumlah_warga: 3 },
      { id_kk: "E01-02", nomor_kk: "3201012345678912", nama_kepala_keluarga: "Sri Wahyuni", alamat: "Jl. Flamboyan No. 2", blok_hunian: "E01", no_rumah: "2", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2025-02-15", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_sri_wahyuni.pdf", file_kontrak: null, jumlah_warga: 5 },
      { id_kk: "E02-01", nomor_kk: "3201012345678913", nama_kepala_keluarga: "Agus Setiawan", alamat: "Jl. Bougenville No. 1", blok_hunian: "E02", no_rumah: "1", status_kk: "Penduduk Tidak Tetap", tanggal_daftar_kk: "2025-03-20", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_agus_setiawan.pdf", file_kontrak: "kontrak_agus_setiawan.pdf", jumlah_warga: 2 },
      { id_kk: "F01-01", nomor_kk: "3201012345678914", nama_kepala_keluarga: "Indah Permata", alamat: "Jl. Sakura No. 1", blok_hunian: "F01", no_rumah: "1", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2025-04-05", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_indah_permata.pdf", file_kontrak: null, jumlah_warga: 4 },
      { id_kk: "F01-02", nomor_kk: "3201012345678915", nama_kepala_keluarga: "Dedi Kurniawan", alamat: "Jl. Sakura No. 2", blok_hunian: "F01", no_rumah: "2", status_kk: "Penduduk Tetap", tanggal_daftar_kk: "2025-05-12", tanggal_pindah: null, keterangan: "", file_kk_surat_pengantar: "kk_dedi_kurniawan.pdf", file_kontrak: null, jumlah_warga: 3 },
    ],
    hunianOptions: [
      { blok: "A01", alamat: "Jl. Mawar", available_numbers: ["1", "2", "3", "4", "5"] },
      { blok: "A02", alamat: "Jl. Melati", available_numbers: ["1", "2", "3", "4", "5"] },
      { blok: "B01", alamat: "Jl. Anggrek", available_numbers: ["1", "2", "3", "4", "5"] },
      { blok: "B02", alamat: "Jl. Dahlia", available_numbers: ["1", "2", "3", "4", "5"] },
      { blok: "C01", alamat: "Jl. Kenanga", available_numbers: ["1", "2", "3", "4", "5"] },
      { blok: "C02", alamat: "Jl. Teratai", available_numbers: ["1", "2", "3", "4", "5"] },
      { blok: "D01", alamat: "Jl. Cempaka", available_numbers: ["1", "2", "3", "4", "5"] },
      { blok: "D02", alamat: "Jl. Seruni", available_numbers: ["1", "2", "3", "4", "5"] },
      { blok: "E01", alamat: "Jl. Flamboyan", available_numbers: ["1", "2", "3", "4", "5"] },
      { blok: "E02", alamat: "Jl. Bougenville", available_numbers: ["1", "2", "3", "4", "5"] },
      { blok: "F01", alamat: "Jl. Sakura", available_numbers: ["1", "2", "3", "4", "5"] },
    ],
  },
  modul: { modules: [], loading: false, error: null },
  warga: { data: [] },
  pekerjaan: { data: [] },
  pengurusRT: { data: [] },
  userAccounts: { data: [] },
  kelompokAssets: { data: [] },
  satuanAssets: { data: [] },
  jenisAssets: { data: [] },
  assetRecords: { data: [] },
  iurRates: { data: [] },
  iurPayments: { data: [] },
  laporanKeuangan: { data: [] },
  laporanIuranWarga: { data: [] },
};

const appReducer = (state, action) => {
  switch (action.type) {
    case "SET_IUR_PAYMENTS":
      return { ...state, iurPaymentsData: action.payload };
    case "ADD_IUR_PAYMENT":
      return { ...state, iurPaymentsData: [...state.iurPaymentsData, action.payload] };
    case "UPDATE_IUR_PAYMENT":
      return {
        ...state,
        iurPaymentsData: state.iurPaymentsData.map((item) =>
          item.id === action.payload.rowId
            ? {
                ...item,
                payments: {
                  ...item.payments,
                  [action.payload.month]: {
                    ...item.payments[action.payload.month],
                    ...action.payload.paymentData,
                  },
                },
              }
            : item
        ),
      };
    case "DELETE_IUR_PAYMENT":
      return {
        ...state,
        iurPaymentsData: state.iurPaymentsData.filter((item) => item.id !== action.payload),
      };
    case "SET_DATA_HUNIAN":
      return { ...state, dataHunian: { ...state.dataHunian, data: action.payload } };
    case "ADD_DATA_HUNIAN":
      return { ...state, dataHunian: { ...state.dataHunian, data: [...state.dataHunian.data, action.payload] } };
    case "UPDATE_DATA_HUNIAN":
      return {
        ...state,
        dataHunian: {
          ...state.dataHunian,
          data: state.dataHunian.data.map((item) =>
            item.id === action.payload.id ? { ...item, ...action.payload } : item
          ),
        },
      };
    case "DELETE_DATA_HUNIAN":
      return {
        ...state,
        dataHunian: { ...state.dataHunian, data: state.dataHunian.data.filter((item) => item.id !== action.payload) },
      };
    case "SET_SUB_REKENING_KEGIATAN":
      return { ...state, subRekeningKegiatan: { ...state.subRekeningKegiatan, data: action.payload } };
    case "ADD_SUB_REKENING_KEGIATAN":
      return { ...state, subRekeningKegiatan: { ...state.subRekeningKegiatan, data: [...(state.subRekeningKegiatan?.data || []), action.payload] } };
    case "UPDATE_SUB_REKENING_KEGIATAN":
      return {
        ...state,
        subRekeningKegiatan: {
          ...state.subRekeningKegiatan,
          data: state.subRekeningKegiatan.data.map((item) => (item.id === action.payload.id ? action.payload : item)),
        },
      };
    case "DELETE_SUB_REKENING_KEGIATAN":
      return {
        ...state,
        subRekeningKegiatan: { ...state.subRekeningKegiatan, data: state.subRekeningKegiatan.data.filter((item) => item.id !== action.payload) },
      };
    case "SET_REKENING_KEGIATAN":
      return { ...state, rekeningKegiatan: { ...state.rekeningKegiatan, data: action.payload } };
    case "ADD_REKENING_KEGIATAN":
      return { ...state, rekeningKegiatan: { ...state.rekeningKegiatan, data: [...state.rekeningKegiatan.data, action.payload] } };
    case "UPDATE_REKENING_KEGIATAN":
      return {
        ...state,
        rekeningKegiatan: {
          ...state.rekeningKegiatan,
          data: state.rekeningKegiatan.data.map((item) => (item.id === action.payload.id ? action.payload : item)),
        },
      };
    case "DELETE_REKENING_KEGIATAN":
      return {
        ...state,
        rekeningKegiatan: { ...state.rekeningKegiatan, data: state.rekeningKegiatan.data.filter((item) => item.id !== action.payload) },
      };
    case "SET_AUTH":
      return { ...state, auth: action.payload };
    case "SET_ID_CLIENT":
      return { ...state, auth: { ...state.auth, idClient: action.payload } };
    case "SET_SUBSCRIPTION_STATUS":
      return { ...state, auth: { ...state.auth, subscriptionStatus: action.payload } };
    case "SET_UI":
      return { ...state, ui: { ...state.ui, ...action.payload } };
    case "SET_FIREBASE_DATA":
      return { ...state, ...action.payload, ui: { ...state.ui, loading: false } };
    case "SET_LOADING":
      return { ...state, ui: { ...state.ui, loading: action.payload } };
    case "TOGGLE_SIDEBAR":
      return { ...state, ui: { ...state.ui, sidebarOpen: !state.ui.sidebarOpen } };
    case "SET_MODULES":
      return { ...state, modul: { ...state.modul, modules: action.payload || [], loading: false, error: null } };
    case "UPDATE_PERMISSIONS":
      return { ...state, permissions: action.payload };
    case "UPDATE_USER_PERMISSIONS":
      return { ...state, userPermissions: action.payload };
    case "SET_USER":
      return { ...state, user: action.payload };
    case "SET_AGE_CATEGORIES":
      return { ...state, ageCategories: action.payload };
    case "ADD_AGE_CATEGORY":
      return { ...state, ageCategories: [...state.ageCategories, action.payload] };
    case "UPDATE_AGE_CATEGORY":
      return { ...state, ageCategories: state.ageCategories.map((cat) => (cat.id === action.payload.id ? action.payload : cat)) };
    case "DELETE_AGE_CATEGORY":
      return { ...state, ageCategories: state.ageCategories.filter((cat) => cat.id !== action.payload) };
    case "SET_KK_DATA":
      return { ...state, kk: { ...state.kk, data: action.payload } };
    case "ADD_KK":
      return { ...state, kk: { ...state.kk, data: [...(state.kk?.data || []), action.payload] } };
    case "UPDATE_KK":
      return { ...state, kk: { ...state.kk, data: (state.kk?.data || []).map((kk) => (kk.id === action.payload.id ? action.payload : kk)) } };
    case "DELETE_KK":
      return { ...state, kk: { ...state.kk, data: (state.kk?.data || []).filter((kk) => kk.id !== action.payload) } };
    case "SET_WARGA_DATA":
      return { ...state, warga: { ...state.warga, data: action.payload } };
    case "ADD_WARGA":
      return { ...state, warga: { ...state.warga, data: [...state.warga.data, action.payload] } };
    case "UPDATE_WARGA":
      return { ...state, warga: { ...state.warga, data: state.warga.data.map((warga) => (warga.id_warga === action.payload.id_warga ? action.payload : warga)) } };
    case "DELETE_WARGA":
      return { ...state, warga: { ...state.warga, data: state.warga.data.filter((warga) => warga.id_warga !== action.payload) } };
    case "SET_PEKERJAAN_DATA":
      return { ...state, pekerjaan: { ...state.pekerjaan, data: action.payload } };
    case "ADD_PEKERJAAN":
      return { ...state, pekerjaan: { ...state.pekerjaan, data: [...state.pekerjaan.data, action.payload] } };
    case "UPDATE_PEKERJAAN":
      return { ...state, pekerjaan: { ...state.pekerjaan, data: state.pekerjaan.data.map((p) => (p.id === action.payload.id ? action.payload : p)) } };
    case "DELETE_PEKERJAAN":
      return { ...state, pekerjaan: { ...state.pekerjaan, data: state.pekerjaan.data.filter((p) => p.id !== action.payload) } };
    case "SET_PENGURUS_RT_DATA":
      return { ...state, pengurusRT: { ...state.pengurusRT, data: action.payload } };
    case "ADD_PENGURUS_RT":
      return { ...state, pengurusRT: { ...state.pengurusRT, data: [...state.pengurusRT.data, action.payload] } };
    case "UPDATE_PENGURUS_RT":
      return { ...state, pengurusRT: { ...state.pengurusRT, data: state.pengurusRT.data.map((p) => (p.id_user === action.payload.id_user ? action.payload : p)) } };
    case "DELETE_PENGURUS_RT":
      return { ...state, pengurusRT: { ...state.pengurusRT, data: state.pengurusRT.data.filter((p) => p.id_user !== action.payload) } };
    case "SET_USER_ACCOUNTS_DATA":
      return { ...state, userAccounts: { ...state.userAccounts, data: action.payload } };
    case "ADD_USER_ACCOUNT":
      return { ...state, userAccounts: { ...state.userAccounts, data: [...state.userAccounts.data, action.payload] } };
    case "UPDATE_USER_ACCOUNT":
      return { ...state, userAccounts: { ...state.userAccounts, data: state.userAccounts.data.map((ua) => (ua.id === action.payload.id ? action.payload : ua)) } };
    case "DELETE_USER_ACCOUNT":
      return { ...state, userAccounts: { ...state.userAccounts, data: state.userAccounts.data.filter((ua) => ua.id !== action.payload) } };
    case "SET_KELUPOK_ASSET_DATA":
      return { ...state, kelompokAssets: { ...state.kelompokAssets, data: action.payload } };
    case "ADD_KELUPOK_ASSET":
      return { ...state, kelompokAssets: { ...state.kelompokAssets, data: [...state.kelompokAssets.data, action.payload] } };
    case "UPDATE_KELUPOK_ASSET":
      return { ...state, kelompokAssets: { ...state.kelompokAssets, data: state.kelompokAssets.data.map((ka) => (ka.id === action.payload.id ? action.payload : ka)) } };
    case "DELETE_KELUPOK_ASSET":
      return { ...state, kelompokAssets: { ...state.kelompokAssets, data: state.kelompokAssets.data.filter((ka) => ka.id !== action.payload) } };
    case "SET_SATUAN_ASSET_DATA":
      return { ...state, satuanAssets: { ...state.satuanAssets, data: action.payload } };
    case "ADD_SATUAN_ASSET":
      return { ...state, satuanAssets: { ...state.satuanAssets, data: [...state.satuanAssets.data, action.payload] } };
    case "UPDATE_SATUAN_ASSET":
      return { ...state, satuanAssets: { ...state.satuanAssets, data: state.satuanAssets.data.map((sa) => (sa.id === action.payload.id ? action.payload : sa)) } };
    case "DELETE_SATUAN_ASSET":
      return { ...state, satuanAssets: { ...state.satuanAssets, data: state.satuanAssets.data.filter((sa) => sa.id !== action.payload) } };
    case "SET_JENIS_ASSET_DATA":
      return { ...state, jenisAssets: { ...state.jenisAssets, data: action.payload } };
    case "ADD_JENIS_ASSET":
      return { ...state, jenisAssets: { ...state.jenisAssets, data: [...state.jenisAssets.data, action.payload] } };
    case "UPDATE_JENIS_ASSET":
      return { ...state, jenisAssets: { ...state.jenisAssets, data: state.jenisAssets.data.map((ja) => (ja.id === action.payload.id ? action.payload : ja)) } };
    case "DELETE_JENIS_ASSET":
      return { ...state, jenisAssets: { ...state.jenisAssets, data: state.jenisAssets.data.filter((ja) => ja.id !== action.payload) } };
    case "SET_ASSET_RECORDS_DATA":
      return { ...state, assetRecords: { ...state.assetRecords, data: action.payload } };
    case "ADD_ASSET_RECORD":
      return { ...state, assetRecords: { ...state.assetRecords, data: [...state.assetRecords.data, action.payload] } };
    case "UPDATE_ASSET_RECORD":
      return { ...state, assetRecords: { ...state.assetRecords, data: state.assetRecords.data.map((ar) => (ar.id === action.payload.id ? action.payload : ar)) } };
    case "DELETE_ASSET_RECORD":
      return { ...state, assetRecords: { ...state.assetRecords, data: state.assetRecords.data.filter((ar) => ar.id !== action.payload) } };
    case "UPDATE_LAPORAN_KEUANGAN":
      return { ...state, laporanKeuangan: { ...state.laporanKeuangan, data: action.payload } };
    case "UPDATE_LAPORAN_IURAN_WARGA":
      return { ...state, laporanIuranWarga: { ...state.laporanIuranWarga, data: action.payload } };
    case "SET_MODULES_LOADING":
      return { ...state, modul: { ...state.modul, loading: action.payload } };
    case "SET_MODULES_ERROR":
      return { ...state, modul: { ...state.modul, error: action.payload, loading: false } };
    case "LOGOUT":
      return {
        ...state,
        auth: {
          isAuthenticated: false,
          user: null,
          userLevel: "superadmin",
          userPermissions: {},
          idClient: null,
          subscriptionStatus: { isValid: false, daysRemaining: 0, message: "" },
        },
        userPermissions: {},
      };
    case "SET_ERROR":
      return { ...state, ui: { ...state.ui, error: action.payload, loading: false } };
    default:
      return state;
  }
};

const AppStateContext = createContext();
const AppDispatchContext = createContext();

export const addIurPaymentFirestore = async (newData) => {
  const ref = doc(collection(db, "iurPayments"));
  await setDoc(ref, newData);
  return ref.id;
};

export const updateIurPaymentFirestore = async (rowId, month, paymentData) => {
  const ref = doc(db, "iurPayments", rowId.toString());
  await updateDoc(ref, { [`payments.${month}`]: paymentData });
};

export const deleteIurPaymentFirestore = async (id) => {
  await deleteDoc(doc(db, "iurPayments", id.toString()));
};

export const AppProvider = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const lastFirestoreSyncRef = useRef(0);
  const cachedDocIdRef = useRef(null);
  const cachedUserKeyRef = useRef("");
  const isLoggingOutRef = useRef(false);

  const resolveUserDocId = useCallback(async (userObj, forceRefresh = false) => {
    if (!userObj) return null;
    const identityKey = getUserIdentityKey(userObj);
    if (!forceRefresh && cachedDocIdRef.current && cachedUserKeyRef.current === identityKey) {
      return cachedDocIdRef.current;
    }

    try {
      const usersSnap = await getDocs(collection(db, "users"));
      const candidates = usersSnap.docs.map((snap) => ({
        id: snap.id,
        data: snap.data() || {},
      }));

      if (userObj.docId) {
        const directMatch = candidates.find((c) => c.id === String(userObj.docId));
        if (directMatch) {
          cachedDocIdRef.current = directMatch.id;
          cachedUserKeyRef.current = identityKey;
          return directMatch.id;
        }
      }

      const targetUsername = String(userObj.username || "").trim().toLowerCase();
      const targetPhone = normalizePhoneDigits(
        userObj.hp || userObj.no_hp || userObj.username
      );
      const targetClientId = String(
        userObj.id_client || userObj.idClient || ""
      ).trim();

      const matchedByContact = candidates.filter((c) => {
        const u = String(c.data.username || "").trim().toLowerCase();
        const p = normalizePhoneDigits(
          c.data.hp || c.data.no_hp || c.data.no_telepon || c.data.username
        );
        return (
          (targetUsername && u === targetUsername) ||
          (targetPhone && p && p === targetPhone)
        );
      });

      if (matchedByContact.length > 0) {
        const preferred =
          matchedByContact.find((c) => c.id !== String(c.data.id ?? "")) ||
          matchedByContact[0];
        cachedDocIdRef.current = preferred.id;
        cachedUserKeyRef.current = identityKey;
        return preferred.id;
      }

      if (userObj.login_mode === "client" && targetClientId) {
        const clientMatch = candidates.find(
          (c) => String(c.data.id_client || c.data.idClient || "").trim() === targetClientId
        );
        if (clientMatch) {
          cachedDocIdRef.current = clientMatch.id;
          cachedUserKeyRef.current = identityKey;
          return clientMatch.id;
        }
      }

      if (userObj.id !== undefined && userObj.id !== null) {
        const idMatch = candidates.find(
          (c) => String(c.data.id) === String(userObj.id) || c.id === String(userObj.id)
        );
        if (idMatch) {
          cachedDocIdRef.current = idMatch.id;
          cachedUserKeyRef.current = identityKey;
          return idMatch.id;
        }
      }
    } catch (err) {
      console.error("Gagal mencari docId user:", err?.code, err?.message, err);
    }
    return null;
  }, []);

  const logout = useCallback(
    async (options = {}) => {
      const {
        skipFirestoreUpdate = false,
        redirectToLogin = false,
        redirectToWebsite = false,
        redirectUrl = "",
      } = options;
      if (isLoggingOutRef.current) return;
      isLoggingOutRef.current = true;

      try {
        const currentSession = (() => {
          try {
            return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
          } catch (_) {
            return null;
          }
        })();

        const activeUser =
          state?.auth?.user ||
          currentSession?.user ||
          (() => {
            try {
              return JSON.parse(localStorage.getItem("user") || "null");
            } catch (_) {
              return null;
            }
          })();

        const websiteUrl =
          redirectUrl ||
          activeUser?.website ||
          currentSession?.user?.website ||
          DEFAULT_WEBSITE_URL;

        if (!skipFirestoreUpdate && activeUser) {
          const docId = await resolveUserDocId(activeUser, true);
          if (docId) {
            await setDoc(
              doc(db, "users", docId),
              {
                sessionActive: false,
                sessionId: null,
                waktu_interaksi: "",
                waktu_interaksi_hms: "",
                waktu_interaksi_iso: "",
                waktu_interaksi_ts: null,
                lastLogoutAt: serverTimestamp(),
                lastLogoutAtIso: new Date().toISOString(),
              },
              { merge: true }
            ).catch((err) =>
              console.error("Gagal mereset status sesi di Firestore:", err)
            );
          }
        }

        cachedDocIdRef.current = null;
        cachedUserKeyRef.current = "";
        lastFirestoreSyncRef.current = 0;
        clearSession();
        clearAllAuthStorage();
        dispatch({ type: "LOGOUT" });

        if (typeof window !== "undefined") {
          sessionStorage.clear();
          window.dispatchEvent(
            new CustomEvent("logout", { detail: { websiteUrl } })
          );

          const shouldRedirect = Boolean(redirectToLogin || redirectToWebsite);
          if (shouldRedirect && window.location.href !== websiteUrl) {
            window.location.href = websiteUrl;
          }
        }
      } finally {
        isLoggingOutRef.current = false;
      }
    },
    [state?.auth?.user, resolveUserDocId]
  );

  const updateWaktuInteraksi = useCallback(
    async (options = {}) => {
      const { force = false, userOverride = null, sessionIdOverride = null } = options;
      if (typeof window === "undefined") return null;

      const currentSession = (() => {
        try {
          return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
        } catch (_) {
          return null;
        }
      })();

      const activeUser = userOverride || state?.auth?.user || currentSession?.user;
      if (!activeUser) return null;

      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const nowHms = formatHMS(nowMs);
      const sessionId =
        sessionIdOverride ||
        currentSession?.sessionId ||
        activeUser?.sessionId ||
        createSessionId();

      const nextSession = {
        ...(currentSession || {}),
        user: {
          ...sanitizeUserForStorage(activeUser),
          sessionId,
          waktu_interaksi: nowHms,
          waktu_interaksi_hms: nowHms,
          waktu_interaksi_iso: nowIso,
          waktu_interaksi_ts: nowMs,
        },
        userLevel:
          currentSession?.userLevel ||
          state?.auth?.userLevel ||
          activeUser.level_akun ||
          activeUser.level ||
          "warga",
        sessionId,
        waktu_interaksi: nowHms,
        waktu_interaksi_hms: nowHms,
        waktu_interaksi_iso: nowIso,
        waktu_interaksi_ts: nowMs,
        lastActivityAt: nowMs,
        timestamp: nowMs,
        expiresAt: nowMs + INACTIVITY_TIMEOUT_MS,
      };
      localStorage.setItem(SESSION_KEY, JSON.stringify(nextSession));

      if (!force && nowMs - lastFirestoreSyncRef.current < ACTIVITY_SYNC_THROTTLE_MS) {
        return nowMs;
      }

      lastFirestoreSyncRef.current = nowMs;
      const docId = await resolveUserDocId({ ...activeUser, sessionId }, force);
      if (docId) {
        await setDoc(
          doc(db, "users", docId),
          {
            sessionActive: true,
            sessionId,
            waktu_interaksi: nowHms,
            waktu_interaksi_hms: nowHms,
            waktu_interaksi_iso: nowIso,
            waktu_interaksi_ts: nowMs,
            ...(force
              ? {
                  loginModeActive: activeUser?.login_mode || "user",
                  lastLoginAt: serverTimestamp(),
                  lastLoginAtIso: nowIso,
                  lastLogoutAt: null,
                  lastLogoutAtIso: null,
                  lastDevice:
                    typeof navigator !== "undefined" ? navigator.userAgent : "",
                }
              : {}),
          },
          { merge: true }
        ).catch((err) =>
          console.error("Gagal update waktu_interaksi:", err?.code, err?.message, err)
        );
      }

      return nowMs;
    },
    [state?.auth?.user, state?.auth?.userLevel, resolveUserDocId]
  );

  const checkWaktuInteraksiExpired = useCallback(async () => {
    if (typeof window === "undefined") return false;

    const currentSession = (() => {
      try {
        return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
      } catch (_) {
        return null;
      }
    })();

    const activeUser = state?.auth?.user || currentSession?.user;
    if (!activeUser && !state?.auth?.isAuthenticated) return false;

    let lastInteractionMs =
      parseTimestampMillis(currentSession?.waktu_interaksi_ts) ||
      parseTimestampMillis(currentSession?.waktu_interaksi_iso) ||
      parseHMSTodayMillis(currentSession?.waktu_interaksi_hms) ||
      parseTimestampMillis(currentSession?.lastActivityAt) ||
      parseTimestampMillis(currentSession?.timestamp);

    if (activeUser) {
      const docId = await resolveUserDocId(activeUser);
      if (docId) {
        try {
          const snap = await getDoc(doc(db, "users", docId));
          if (snap.exists()) {
            const remote = snap.data() || {};
            const localSessionId =
              currentSession?.sessionId || activeUser?.sessionId || null;
            const remoteMs = getRemoteInteractionMillis(remote);

            if (
              remote.sessionActive === false ||
              !remoteMs ||
              (localSessionId &&
                remote.sessionId &&
                remote.sessionId !== localSessionId)
            ) {
              await logout({
                skipFirestoreUpdate: true,
                redirectToWebsite: true,
                redirectUrl: remote.website || activeUser?.website || DEFAULT_WEBSITE_URL,
              });
              return true;
            }

            lastInteractionMs = remoteMs;
          }
        } catch (err) {
          console.error("Gagal cek waktu_interaksi di Firestore:", err);
        }
      }
    }

    if (!lastInteractionMs || Date.now() - lastInteractionMs >= INACTIVITY_TIMEOUT_MS) {
      await logout({
        skipFirestoreUpdate: false,
        redirectToWebsite: true,
        redirectUrl: activeUser?.website || DEFAULT_WEBSITE_URL,
      });
      return true;
    }

    return false;
  }, [state?.auth?.user, state?.auth?.isAuthenticated, resolveUserDocId, logout]);

  const syncLoginSessionToFirestore = useCallback(
    async (userData, sessionId) => {
      const docId = await resolveUserDocId({ ...userData, sessionId }, true);
      if (!docId) return null;
      await updateWaktuInteraksi({
        force: true,
        userOverride: { ...userData, docId },
        sessionIdOverride: sessionId,
      });
      return docId;
    },
    [resolveUserDocId, updateWaktuInteraksi]
  );

  useEffect(() => {
    const session = getSession();
    const savedUserRaw =
      typeof window !== "undefined" ? localStorage.getItem("user") : null;

    if (!session && !savedUserRaw) {
      dispatch({ type: "LOGOUT" });
      return;
    }

    if (!session) {
      clearAllAuthStorage();
      dispatch({ type: "LOGOUT" });
      return;
    }

    const user = session.user;
    if (!isPhoneVerified(user)) {
      logout({
        skipFirestoreUpdate: true,
        redirectToWebsite: true,
        redirectUrl: user?.website || DEFAULT_WEBSITE_URL,
      });
      return;
    }

    const subscriptionStatus = validateUserSubscription(user);
    if (!subscriptionStatus.isValid) {
      logout({
        skipFirestoreUpdate: true,
        redirectToWebsite: true,
        redirectUrl: user?.website || DEFAULT_WEBSITE_URL,
      });
      return;
    }

    dispatch({
      type: "SET_AUTH",
      payload: {
        isAuthenticated: true,
        user,
        userLevel: session.userLevel || user.level_akun || user.level || "warga",
        userPermissions: user.hak_akses || user.permissions || {},
        idClient: user.id_client || null,
        subscriptionStatus,
      },
    });
    dispatch({
      type: "UPDATE_USER_PERMISSIONS",
      payload: user.hak_akses || user.permissions || {},
    });
    dispatch({ type: "SET_ID_CLIENT", payload: user.id_client || null });
    dispatch({ type: "SET_SUBSCRIPTION_STATUS", payload: subscriptionStatus });
  }, [logout]);

  // Realtime listener dokumen user di Firestore
  useEffect(() => {
    const activeUser = state?.auth?.user;
    if (!state?.auth?.isAuthenticated || !activeUser) return;

    let unsubscribe = null;
    let cancelled = false;

    const attachUserRealtimeListener = async () => {
      const docId = await resolveUserDocId(activeUser, true);
      if (!docId || cancelled) return;

      unsubscribe = onSnapshot(
        doc(db, "users", docId),
        (snap) => {
          if (!snap.exists()) return;
          const remote = snap.data() || {};
          const localSession = (() => {
            try {
              return JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
            } catch (_) {
              return null;
            }
          })();

          const localSessionId =
            localSession?.sessionId || activeUser?.sessionId || null;
          const remoteActivityMs = getRemoteInteractionMillis(remote);

          if (
            remote.sessionActive === false ||
            !remoteActivityMs ||
            Date.now() - remoteActivityMs >= INACTIVITY_TIMEOUT_MS ||
            (localSessionId &&
              remote.sessionId &&
              remote.sessionId !== localSessionId)
          ) {
            logout({
              skipFirestoreUpdate: true,
              redirectToWebsite: true,
              redirectUrl: remote.website || activeUser?.website || DEFAULT_WEBSITE_URL,
            });
            return;
          }

          const localActivityMs =
            parseTimestampMillis(localSession?.waktu_interaksi_ts) ||
            parseTimestampMillis(localSession?.lastActivityAt);
          if (remoteActivityMs > localActivityMs) {
            touchLocalSessionActivity(remoteActivityMs);
          }
        },
        (err) => console.error("Realtime listener user error:", err)
      );
    };

    attachUserRealtimeListener();

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
    };
  }, [state?.auth?.isAuthenticated, state?.auth?.user, resolveUserDocId, logout]);

  // Global interaction tracker (semua halaman) + cek expired 5 menit
  useEffect(() => {
    if (typeof window === "undefined" || !state?.auth?.isAuthenticated) return;

    const handleActivity = () => {
      updateWaktuInteraksi({ force: false });
    };

    const handleNavigation = () => {
      updateWaktuInteraksi({ force: true });
    };

    const events = [
      "click",
      "pointerdown",
      "keydown",
      "scroll",
      "touchstart",
      "focus",
      "visibilitychange",
    ];
    events.forEach((ev) =>
      window.addEventListener(ev, handleActivity, { passive: true })
    );
    window.addEventListener("popstate", handleNavigation);
    window.addEventListener("hashchange", handleNavigation);

    const handleStorageEvent = (e) => {
      if (e.key === SESSION_KEY && !e.newValue) {
        logout({
          skipFirestoreUpdate: true,
          redirectToWebsite: true,
          redirectUrl: state?.auth?.user?.website || DEFAULT_WEBSITE_URL,
        });
      }
    };
    window.addEventListener("storage", handleStorageEvent);

    const intervalId = window.setInterval(() => {
      checkWaktuInteraksiExpired();
    }, INTERACTION_CHECK_INTERVAL_MS);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      window.removeEventListener("popstate", handleNavigation);
      window.removeEventListener("hashchange", handleNavigation);
      window.removeEventListener("storage", handleStorageEvent);
      window.clearInterval(intervalId);
    };
  }, [
    state?.auth?.isAuthenticated,
    state?.auth?.user?.website,
    updateWaktuInteraksi,
    checkWaktuInteraksiExpired,
    logout,
  ]);

  useEffect(() => {
    const unsubModules = onSnapshot(
      collection(db, "modules"),
      (snapshot) => {
        const modules = snapshot.docs.map((docItem) => ({
          id: docItem.id,
          ...docItem.data(),
        }));
        dispatch({ type: "SET_MODULES", payload: modules });
      },
      (error) => console.error("Error loading modules:", error)
    );

    const unsubPermissions = onSnapshot(
      doc(db, "permissions", "default"),
      (snapshot) => {
        if (snapshot.exists()) {
          dispatch({ type: "UPDATE_PERMISSIONS", payload: snapshot.data() });
        }
      },
      (error) => console.error("Error loading permissions:", error)
    );

    return () => {
      unsubModules();
      unsubPermissions();
    };
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "iurPayments"), (snapshot) => {
      const payments = snapshot.docs.map((docItem) => ({
        id: docItem.id,
        ...docItem.data(),
      }));
      dispatch({ type: "SET_IUR_PAYMENTS", payload: payments });
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "hunian"), (snapshot) => {
      const results = snapshot.docs.map((docItem) => ({
        id: docItem.id,
        ...docItem.data(),
      }));
      dispatch({ type: "SET_DATA_HUNIAN", payload: results });
    });
    return () => unsubscribe();
  }, [dispatch]);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await firestoreService.getAll("subRekeningKegiatan");
        dispatch({ type: "SET_SUB_REKENING_KEGIATAN", payload: data });
      } catch (err) {
        console.error("Gagal ambil data:", err);
      }
    };
    fetchData();
  }, [dispatch]);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "rekeningKegiatan"), (snapshot) => {
      const data = snapshot.docs.map((docItem) => ({
        id: docItem.id,
        ...docItem.data(),
      }));
      dispatch({ type: "SET_REKENING_KEGIATAN", payload: data });
    });
    return () => unsub();
  }, []);

  const refreshModulesFromFirebase = useCallback(
    () => async (dispatchFn) => {
      dispatchFn({ type: "SET_MODULES_LOADING", payload: true });
      try {
        const snapshot = await firestoreService.getModules();
        const modules = snapshot.docs.map((docItem) => ({
          id: docItem.id,
          ...docItem.data(),
        }));
        dispatchFn({ type: "SET_MODULES", payload: modules });
      } catch (error) {
        console.error("Error fetching modules:", error);
        dispatchFn({ type: "SET_MODULES_ERROR", payload: error.message });
      } finally {
        dispatchFn({ type: "SET_MODULES_LOADING", payload: false });
      }
    },
    []
  );

  useEffect(() => {
    let unsubscribe = null;
    let cancelled = false;

    const setupFirebaseListener = async () => {
      try {
        const isConnected = await firestoreService.testFirebaseConnection();
        if (!isConnected || cancelled) return;

        await refreshModulesFromFirebase()(dispatch);

        const modulesRef = collection(firestoreService.db, "modules");
        unsubscribe = onSnapshot(
          modulesRef,
          (snapshot) => {
            const updatedModules = snapshot.docs
              .map((docItem) => ({ id: docItem.id, ...docItem.data() }))
              .filter((moduleItem) => moduleItem && moduleItem.id_menu)
              .sort(
                (a, b) =>
                  Number.parseFloat(a.id_menu || 0) -
                  Number.parseFloat(b.id_menu || 0)
              );

            dispatch({ type: "SET_MODULES", payload: updatedModules });
          },
          (error) => {
            console.error("Firebase listener error:", error);
            dispatch(setError("Gagal mendengarkan perubahan data Firebase"));
          }
        );
      } catch (error) {
        console.error("Error setting up Firebase listener:", error);
        dispatch(setError("Gagal terhubung ke Firebase"));
      }
    };

    const timer = setTimeout(setupFirebaseListener, 1000);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (unsubscribe) unsubscribe();
    };
  }, [refreshModulesFromFirebase]);

  const loginWithFirebase = async (identifier, password, mode = "user") => {
    try {
      const cleanInput = String(identifier || "").trim();
      const cleanLower = cleanInput.toLowerCase();
      const cleanPhone = normalizePhoneDigits(cleanInput);
      const cleanPassword = String(password || "");

      const usersRef = collection(db, "users");
      const usersSnapshot = await getDocs(usersRef);

      let matchedDoc = null;

      usersSnapshot.forEach((d) => {
        if (matchedDoc) return;
        const data = d.data() || {};
        const docStatus = String(data.status || "").trim().toLowerCase();
        if (docStatus !== "aktif") return;

        const isPasswordMatch =
          String(data.password || "") === cleanPassword ||
          String(data.password || "").trim() === cleanPassword.trim();
        if (!isPasswordMatch) return;

        if (mode === "client") {
          const docClientId = String(data.id_client || data.idClient || "").trim();
          if (docClientId && docClientId === cleanInput) {
            matchedDoc = { id: d.id, docId: d.id, ...data };
          }
          return;
        }

        const docUsername = String(data.username || "").trim().toLowerCase();
        const docPhone = normalizePhoneDigits(
          data.hp || data.no_hp || data.no_telepon || data.username
        );

        if (
          (cleanLower && docUsername === cleanLower) ||
          (cleanPhone && docPhone && docPhone === cleanPhone)
        ) {
          matchedDoc = { id: d.id, docId: d.id, ...data };
        }
      });

      if (!matchedDoc) {
        throw new Error(
          mode === "client"
            ? "ID Client atau password salah"
            : "Username atau password salah"
        );
      }

      const sessionId = createSessionId();
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const nowHms = formatHMS(nowMs);

      const userData = {
        ...matchedDoc,
        docId: matchedDoc.id,
        login_mode: mode,
        sessionId,
        sessionActive: true,
        waktu_interaksi: nowHms,
        waktu_interaksi_hms: nowHms,
        waktu_interaksi_iso: nowIso,
        waktu_interaksi_ts: nowMs,
        level: matchedDoc.level || matchedDoc.level_akun || "",
        level_akun: matchedDoc.level_akun || matchedDoc.level || "",
        permissions: matchedDoc.permissions || matchedDoc.hak_akses || {},
        hak_akses: matchedDoc.hak_akses || matchedDoc.permissions || {},
      };

      if (!isPhoneVerified(userData)) {
        clearAllAuthStorage();
        dispatch({ type: "LOGOUT" });
        const err = new Error(
          "No HP belum terverifikasi. Silakan verifikasi No HP melalui token WhatsApp terlebih dahulu."
        );
        err.code = "PHONE_NOT_VERIFIED";
        err.userData = sanitizeUserForStorage(userData);
        throw err;
      }

      const subscriptionStatus = validateUserSubscription(userData);
      if (!subscriptionStatus.isValid) {
        throw new Error(subscriptionStatus.message);
      }

      const resolvedLevel = userData.level_akun || userData.level || "warga";
      const resolvedPermissions = userData.hak_akses || userData.permissions || {};

      cachedDocIdRef.current = matchedDoc.id;
      cachedUserKeyRef.current = getUserIdentityKey(userData);
      const safeUserData = sanitizeUserForStorage(userData);
      saveSession(safeUserData, resolvedLevel, sessionId);
      await syncLoginSessionToFirestore(safeUserData, sessionId);

      const authData = {
        isAuthenticated: true,
        user: safeUserData,
        userLevel: resolvedLevel,
        userPermissions: resolvedPermissions,
        idClient: safeUserData.id_client || null,
        subscriptionStatus,
      };

      dispatch({ type: "SET_AUTH", payload: authData });
      dispatch({ type: "UPDATE_USER_PERMISSIONS", payload: resolvedPermissions });
      dispatch({ type: "SET_ID_CLIENT", payload: safeUserData.id_client || null });
      dispatch({ type: "SET_SUBSCRIPTION_STATUS", payload: subscriptionStatus });

      return safeUserData;
    } finally {
      dispatch(setLoading(false));
    }
  };

  const syncDummyDataToFirebase = async () => {
    try {
      dispatch(setLoading(true));
      const dummyData = {
        users: initialState.user.users,
        modules: [],
        ageCategories: initialState.user.ageCategories,
        kkData: initialState.kk.data,
        wargaData: initialState.warga.data,
        pengurusRT: initialState.pengurusRT.data,
        pekerjaan: initialState.pekerjaan.data,
      };
      const result = await firestoreService.syncDummyData(dummyData);
      await refreshModulesFromFirebase()(dispatch);
      return { success: true, result };
    } catch (error) {
      dispatch(setError("Gagal sinkronisasi data ke Firebase"));
      return { success: false, error: error.message };
    } finally {
      dispatch(setLoading(false));
    }
  };

  const addKKToFirebase = async (kkData) => firestoreService.add("kk", kkData);
  const updateKKInFirebase = async (id, kkData) =>
    firestoreService.update("kk", id, kkData);
  const deleteKKFromFirebase = async (id) => firestoreService.delete("kk", id);
  const loadKKFromFirebase = async () => firestoreService.getAll("kk");

  const contextValue = {
    state,
    dispatch,
    loginWithFirebase,
    syncLoginSessionToFirestore,
    updateWaktuInteraksi,
    checkWaktuInteraksiExpired,
    syncDummyDataToFirebase,
    refreshModulesFromFirebase,
    firestoreService,
    addKKToFirebase,
    updateKKInFirebase,
    deleteKKFromFirebase,
    loadKKFromFirebase,
    logout,
    INACTIVITY_TIMEOUT_MS,
  };

  return (
    <AppStateContext.Provider value={contextValue}>
      <AppDispatchContext.Provider value={dispatch}>
        {children}
      </AppDispatchContext.Provider>
    </AppStateContext.Provider>
  );
};

export const useAppState = () => {
  const context = useContext(AppStateContext);
  if (context === undefined) {
    throw new Error("useAppState must be used within an AppProvider");
  }
  return context;
};

export const useAppDispatch = () => {
  const context = useContext(AppDispatchContext);
  if (context === undefined) {
    throw new Error("useAppDispatch must be used within an AppProvider");
  }
  return context;
};

export const useAppContext = () => {
  const context = useContext(AppStateContext);
  if (context === undefined) {
    throw new Error("useAppContext must be used within an AppProvider");
  }
  return context;
};

export const login = (userData, userLevel) => ({
  type: "LOGIN",
  payload: { user: userData, userLevel },
});

export const setCurrentPage = (page) => ({
  type: "SET_CURRENT_PAGE",
  payload: page,
});

export const toggleSidebar = () => ({ type: "TOGGLE_SIDEBAR" });
export const addModule = (moduleItem) => ({ type: "ADD_MODULE", payload: moduleItem });
export const updateModule = (moduleItem) => ({ type: "UPDATE_MODULE", payload: moduleItem });
export const deleteModule = (id) => ({ type: "DELETE_MODULE", payload: id });
export const addAgeCategory = (category) => ({ type: "ADD_AGE_CATEGORY", payload: category });
export const updateAgeCategory = (category) => ({ type: "UPDATE_AGE_CATEGORY", payload: category });
export const deleteAgeCategory = (id) => ({ type: "DELETE_AGE_CATEGORY", payload: id });
export const updatePermissions = (permissions) => ({ type: "UPDATE_PERMISSIONS", payload: permissions });
export const addKK = (kk) => ({ type: "ADD_KK", payload: kk });
export const updateKK = (kk) => ({ type: "UPDATE_KK", payload: kk });
export const deleteKK = (id) => ({ type: "DELETE_KK", payload: id });
export const addWarga = (warga) => ({ type: "ADD_WARGA", payload: warga });
export const updateWarga = (warga) => ({ type: "UPDATE_WARGA", payload: warga });
export const deleteWarga = (id) => ({ type: "DELETE_WARGA", payload: id });
export const addPekerjaan = (pekerjaan) => ({ type: "ADD_PEKERJAAN", payload: pekerjaan });
export const updatePekerjaan = (pekerjaan) => ({ type: "UPDATE_PEKERJAAN", payload: pekerjaan });
export const deletePekerjaan = (id) => ({ type: "DELETE_PEKERJAAN", payload: id });
export const addPengurusRT = (pengurusRT) => ({ type: "ADD_PENGURUS_RT", payload: pengurusRT });
export const updatePengurusRT = (pengurusRT) => ({ type: "UPDATE_PENGURUS_RT", payload: pengurusRT });
export const deletePengurusRT = (id) => ({ type: "DELETE_PENGURUS_RT", payload: id });
export const addUserAccount = (userAccount) => ({ type: "ADD_USER_ACCOUNT", payload: userAccount });
export const updateUserAccount = (userAccount) => ({ type: "UPDATE_USER_ACCOUNT", payload: userAccount });
export const deleteUserAccount = (id) => ({ type: "DELETE_USER_ACCOUNT", payload: id });
export const addKelompokAsset = (kelompokAsset) => ({ type: "ADD_KELUPOK_ASSET", payload: kelompokAsset });
export const updateKelompokAsset = (kelompokAsset) => ({ type: "UPDATE_KELUPOK_ASSET", payload: kelompokAsset });
export const deleteKelompokAsset = (id) => ({ type: "DELETE_KELUPOK_ASSET", payload: id });
export const addSatuanAsset = (satuanAsset) => ({ type: "ADD_SATUAN_ASSET", payload: satuanAsset });
export const updateSatuanAsset = (satuanAsset) => ({ type: "UPDATE_SATUAN_ASSET", payload: satuanAsset });
export const deleteSatuanAsset = (id) => ({ type: "DELETE_SATUAN_ASSET", payload: id });
export const addJenisAsset = (jenisAsset) => ({ type: "ADD_JENIS_ASSET", payload: jenisAsset });
export const updateJenisAsset = (jenisAsset) => ({ type: "UPDATE_JENIS_ASSET", payload: jenisAsset });
export const deleteJenisAsset = (id) => ({ type: "DELETE_JENIS_ASSET", payload: id });
export const addAssetRecord = (assetRecord) => ({ type: "ADD_ASSET_RECORD", payload: assetRecord });
export const updateAssetRecord = (assetRecord) => ({ type: "UPDATE_ASSET_RECORD", payload: assetRecord });
export const deleteAssetRecord = (id) => ({ type: "DELETE_ASSET_RECORD", payload: id });
export const updateIurPayment = (dispatchFn) => (id, month, updates) => {
  dispatchFn({
    type: "UPDATE_IUR_PAYMENT",
    payload: { rowId: id, month, paymentData: updates },
  });
};
export const updateLaporanKeuangan = (data) => ({ type: "UPDATE_LAPORAN_KEUANGAN", payload: data });
export const updateLaporanIuranWarga = (data) => ({ type: "UPDATE_LAPORAN_IURAN_WARGA", payload: data });
export const setFirebaseData = (data) => ({ type: "SET_FIREBASE_DATA", payload: data });
export const setLoading = (loading) => ({ type: "SET_LOADING", payload: loading });
export const setError = (error) => ({ type: "SET_ERROR", payload: error });