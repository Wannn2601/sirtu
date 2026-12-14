"use client";

import { createContext, useContext, useReducer, useEffect } from "react";
import { firestoreService, db } from "../services/firebase";
import {
  collection,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  getDocs,
} from "firebase/firestore";
import { validateUserSubscription } from "../utils/clientUtils";

// Session management utilities
const SESSION_KEY = "sirtu_session";
const SESSION_DURATION = 2 * 60 * 60 * 1000; // 2 hours in milliseconds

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

const saveSession = (user, userLevel) => {
  const sessionData = {
    user,
    userLevel,
    timestamp: Date.now(),
    expiresAt: Date.now() + SESSION_DURATION,
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionData));
};

const getSession = () => {
  try {
    const sessionData = localStorage.getItem(SESSION_KEY);
    if (!sessionData) return null;

    const session = JSON.parse(sessionData);
    if (Date.now() > session.expiresAt) {
      localStorage.removeItem(SESSION_KEY);
      return null;
    }

    if (!isPhoneVerified(session.user)) {
      clearAllAuthStorage();
      return null;
    }

    return session;
  } catch (error) {
    localStorage.removeItem(SESSION_KEY);
    return null;
  }
};

const clearSession = () => {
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
  dataHunian: [],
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
      {
        id: 1,
        username: "superadmin",
        password: "admin123",
        nama: "Super Administrator",
        level: "superadmin",
        status: "aktif",
      },
      {
        id: 2,
        username: "pakrt",
        password: "pakrt123",
        nama: "Pak RT",
        level: "pak rt",
        status: "aktif",
      },
      {
        id: 3,
        username: "ketuapkk",
        password: "ketuapkk123",
        nama: "Ketua PKK",
        level: "ketua pkk",
        status: "aktif",
      },
      {
        id: 4,
        username: "bendahara",
        password: "bendahara123",
        nama: "Bendahara RT",
        level: "bendahara",
        status: "aktif",
      },
      {
        id: 5,
        username: "pengurus1",
        password: "pengurus123",
        nama: "Pengurus RT 1",
        level: "pengurus",
        status: "aktif",
      },
      {
        id: 6,
        username: "warga1",
        password: "warga123",
        nama: "Warga 1",
        level: "warga",
        status: "aktif",
      },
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
      {
        id_kk: "A01-01",
        nomor_kk: "3201012345678901",
        nama_kepala_keluarga: "Budi Santoso",
        alamat: "Jl. Mawar No. 1",
        blok_hunian: "A01",
        no_rumah: "1",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2023-01-15",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_budi_santoso.pdf",
        file_kontrak: null,
        jumlah_warga: 4,
      },
      {
        id_kk: "A01-02",
        nomor_kk: "3201012345678902",
        nama_kepala_keluarga: "Siti Rahayu",
        alamat: "Jl. Mawar No. 2",
        blok_hunian: "A01",
        no_rumah: "2",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2023-02-10",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_siti_rahayu.pdf",
        file_kontrak: null,
        jumlah_warga: 3,
      },
      {
        id_kk: "A02-01",
        nomor_kk: "3201012345678903",
        nama_kepala_keluarga: "Ahmad Wijaya",
        alamat: "Jl. Melati No. 1",
        blok_hunian: "A02",
        no_rumah: "1",
        status_kk: "Penduduk Tidak Tetap",
        tanggal_daftar_kk: "2023-03-05",
        tanggal_pindah: "2024-03-05",
        keterangan: "Kontrak kerja berakhir",
        file_kk_surat_pengantar: "kk_ahmad_wijaya.pdf",
        file_kontrak: "kontrak_ahmad_wijaya.pdf",
        jumlah_warga: 2,
      },
      {
        id_kk: "B01-01",
        nomor_kk: "3201012345678904",
        nama_kepala_keluarga: "Dewi Lestari",
        alamat: "Jl. Anggrek No. 1",
        blok_hunian: "B01",
        no_rumah: "1",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2023-04-20",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_dewi_lestari.pdf",
        file_kontrak: null,
        jumlah_warga: 5,
      },
      {
        id_kk: "B01-02",
        nomor_kk: "3201012345678905",
        nama_kepala_keluarga: "Rudi Hartono",
        alamat: "Jl. Anggrek No. 2",
        blok_hunian: "B01",
        no_rumah: "2",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2023-05-12",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_rudi_hartono.pdf",
        file_kontrak: null,
        jumlah_warga: 3,
      },
      {
        id_kk: "B02-01",
        nomor_kk: "3201012345678906",
        nama_kepala_keluarga: "Maya Sari",
        alamat: "Jl. Dahlia No. 1",
        blok_hunian: "B02",
        no_rumah: "1",
        status_kk: "Penduduk Tidak Tetap",
        tanggal_daftar_kk: "2023-06-08",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_maya_sari.pdf",
        file_kontrak: "kontrak_maya_sari.pdf",
        jumlah_warga: 2,
      },
      {
        id_kk: "C01-01",
        nomor_kk: "3201012345678907",
        nama_kepala_keluarga: "Andi Pratama",
        alamat: "Jl. Kenanga No. 1",
        blok_hunian: "C01",
        no_rumah: "1",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2023-07-15",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_andi_pratama.pdf",
        file_kontrak: null,
        jumlah_warga: 4,
      },
      {
        id_kk: "C01-02",
        nomor_kk: "3201012345678908",
        nama_kepala_keluarga: "Linda Kusuma",
        alamat: "Jl. Kenanga No. 2",
        blok_hunian: "C01",
        no_rumah: "2",
        status_kk: "Pindah Keluar",
        tanggal_daftar_kk: "2023-08-01",
        tanggal_pindah: "2024-08-01",
        keterangan: "Pindah ke kota lain karena pekerjaan",
        file_kk_surat_pengantar: "kk_linda_kusuma.pdf",
        file_kontrak: null,
        jumlah_warga: 3,
      },
      {
        id_kk: "D01-01",
        nomor_kk: "3201012345678909",
        nama_kepala_keluarga: "Hendra Gunawan",
        alamat: "Jl. Cempaka No. 1",
        blok_hunian: "D01",
        no_rumah: "1",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2023-09-10",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_hendra_gunawan.pdf",
        file_kontrak: null,
        jumlah_warga: 2,
      },
      {
        id_kk: "D01-02",
        nomor_kk: "3201012345678910",
        nama_kepala_keluarga: "Ratna Dewi",
        alamat: "Jl. Cempaka No. 2",
        blok_hunian: "D01",
        no_rumah: "2",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2024-01-05",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_ratna_dewi.pdf",
        file_kontrak: null,
        jumlah_warga: 4,
      },
      {
        id_kk: "E01-01",
        nomor_kk: "3201012345678911",
        nama_kepala_keluarga: "Bambang Sutrisno",
        alamat: "Jl. Flamboyan No. 1",
        blok_hunian: "E01",
        no_rumah: "1",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2025-01-10",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_bambang_sutrisno.pdf",
        file_kontrak: null,
        jumlah_warga: 3,
      },
      {
        id_kk: "E01-02",
        nomor_kk: "3201012345678912",
        nama_kepala_keluarga: "Sri Wahyuni",
        alamat: "Jl. Flamboyan No. 2",
        blok_hunian: "E01",
        no_rumah: "2",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2025-02-15",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_sri_wahyuni.pdf",
        file_kontrak: null,
        jumlah_warga: 5,
      },
      {
        id_kk: "E02-01",
        nomor_kk: "3201012345678913",
        nama_kepala_keluarga: "Agus Setiawan",
        alamat: "Jl. Bougenville No. 1",
        blok_hunian: "E02",
        no_rumah: "1",
        status_kk: "Penduduk Tidak Tetap",
        tanggal_daftar_kk: "2025-03-20",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_agus_setiawan.pdf",
        file_kontrak: "kontrak_agus_setiawan.pdf",
        jumlah_warga: 2,
      },
      {
        id_kk: "F01-01",
        nomor_kk: "3201012345678914",
        nama_kepala_keluarga: "Indah Permata",
        alamat: "Jl. Sakura No. 1",
        blok_hunian: "F01",
        no_rumah: "1",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2025-04-05",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_indah_permata.pdf",
        file_kontrak: null,
        jumlah_warga: 4,
      },
      {
        id_kk: "F01-02",
        nomor_kk: "3201012345678915",
        nama_kepala_keluarga: "Dedi Kurniawan",
        alamat: "Jl. Sakura No. 2",
        blok_hunian: "F01",
        no_rumah: "2",
        status_kk: "Penduduk Tetap",
        tanggal_daftar_kk: "2025-05-12",
        tanggal_pindah: null,
        keterangan: "",
        file_kk_surat_pengantar: "kk_dedi_kurniawan.pdf",
        file_kontrak: null,
        jumlah_warga: 3,
      },
    ],
    hunianOptions: [
      {
        blok: "A01",
        alamat: "Jl. Mawar",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
      {
        blok: "A02",
        alamat: "Jl. Melati",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
      {
        blok: "B01",
        alamat: "Jl. Anggrek",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
      {
        blok: "B02",
        alamat: "Jl. Dahlia",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
      {
        blok: "C01",
        alamat: "Jl. Kenanga",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
      {
        blok: "C02",
        alamat: "Jl. Teratai",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
      {
        blok: "D01",
        alamat: "Jl. Cempaka",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
      {
        blok: "D02",
        alamat: "Jl. Seruni",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
      {
        blok: "E01",
        alamat: "Jl. Flamboyan",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
      {
        blok: "E02",
        alamat: "Jl. Bougenville",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
      {
        blok: "F01",
        alamat: "Jl. Sakura",
        available_numbers: ["1", "2", "3", "4", "5"],
      },
    ],
  },
  modul: {
    modules: [],
    loading: false,
    error: null,
  },
  warga: {
    data: [],
  },
  pekerjaan: {
    data: [],
  },
  pengurusRT: {
    data: [],
  },
  userAccounts: {
    data: [],
  },
  kelompokAssets: {
    data: [],
  },
  satuanAssets: {
    data: [],
  },
  jenisAssets: {
    data: [],
  },
  assetRecords: {
    data: [],
  },
  rekeningKegiatan: {
    data: [],
  },
  subRekeningKegiatan: {
    data: [],
  },
  dataHunian: {
    data: [],
  },
  iurRates: {
    data: [],
  },
  iurPayments: {
    data: [],
  },
  laporanKeuangan: {
    data: [],
  },
  laporanIuranWarga: {
    data: [],
  },
};

const appReducer = (state, action) => {
  switch (action.type) {
    case "SET_IUR_PAYMENTS":
      return { ...state, iurPaymentsData: action.payload };
    case "ADD_IUR_PAYMENT":
      return {
        ...state,
        iurPaymentsData: [...state.iurPaymentsData, action.payload],
      };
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
        iurPaymentsData: state.iurPaymentsData.filter(
          (item) => item.id !== action.payload
        ),
      };
    case "SET_DATA_HUNIAN":
      return {
        ...state,
        dataHunian: { ...state.dataHunian, data: action.payload },
      };
    case "ADD_DATA_HUNIAN":
      return {
        ...state,
        dataHunian: {
          ...state.dataHunian,
          data: [...state.dataHunian.data, action.payload],
        },
      };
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
        dataHunian: {
          ...state.dataHunian,
          data: state.dataHunian.data.filter(
            (item) => item.id !== action.payload
          ),
        },
      };
    case "SET_SUB_REKENING_KEGIATAN":
      return {
        ...state,
        subRekeningKegiatan: {
          ...state.subRekeningKegiatan,
          data: action.payload,
        },
      };
    case "ADD_SUB_REKENING_KEGIATAN":
      return {
        ...state,
        subRekeningKegiatan: {
          ...state.subRekeningKegiatan,
          data: [...(state.subRekeningKegiatan?.data || []), action.payload],
        },
      };
    case "UPDATE_SUB_REKENING_KEGIATAN":
      return {
        ...state,
        subRekeningKegiatan: {
          ...state.subRekeningKegiatan,
          data: state.subRekeningKegiatan.data.map((item) =>
            item.id === action.payload.id ? action.payload : item
          ),
        },
      };
    case "DELETE_SUB_REKENING_KEGIATAN":
      return {
        ...state,
        subRekeningKegiatan: {
          ...state.subRekeningKegiatan,
          data: state.subRekeningKegiatan.data.filter(
            (item) => item.id !== action.payload
          ),
        },
      };
    case "SET_REKENING_KEGIATAN":
      return {
        ...state,
        rekeningKegiatan: { ...state.rekeningKegiatan, data: action.payload },
      };
    case "ADD_REKENING_KEGIATAN":
      return {
        ...state,
        rekeningKegiatan: {
          ...state.rekeningKegiatan,
          data: [...state.rekeningKegiatan.data, action.payload],
        },
      };
    case "UPDATE_REKENING_KEGIATAN":
      return {
        ...state,
        rekeningKegiatan: {
          ...state.rekeningKegiatan,
          data: state.rekeningKegiatan.data.map((item) =>
            item.id === action.payload.id ? action.payload : item
          ),
        },
      };
    case "DELETE_REKENING_KEGIATAN":
      return {
        ...state,
        rekeningKegiatan: {
          ...state.rekeningKegiatan,
          data: state.rekeningKegiatan.data.filter(
            (item) => item.id !== action.payload
          ),
        },
      };
    case "SET_AUTH":
      return { ...state, auth: action.payload };
    case "SET_ID_CLIENT":
      return { ...state, auth: { ...state.auth, idClient: action.payload } };
    case "SET_SUBSCRIPTION_STATUS":
      return {
        ...state,
        auth: { ...state.auth, subscriptionStatus: action.payload },
      };
    case "SET_UI":
      return { ...state, ui: { ...state.ui, ...action.payload } };
    case "SET_FIREBASE_DATA":
      return {
        ...state,
        ...action.payload,
        ui: { ...state.ui, loading: false },
      };
    case "SET_LOADING":
      return { ...state, ui: { ...state.ui, loading: action.payload } };
    case "TOGGLE_SIDEBAR":
      return {
        ...state,
        ui: { ...state.ui, sidebarOpen: !state.ui.sidebarOpen },
      };
    case "SET_MODULES":
      return {
        ...state,
        modul: {
          ...state.modul,
          modules: action.payload || [],
          loading: false,
          error: null,
        },
      };
    case "UPDATE_PERMISSIONS":
      return { ...state, permissions: action.payload };
    case "UPDATE_USER_PERMISSIONS":
      return { ...state, userPermissions: action.payload };
    case "SET_USER":
      return { ...state, user: action.payload };
    case "SET_AGE_CATEGORIES":
      return { ...state, ageCategories: action.payload };
    case "ADD_AGE_CATEGORY":
      return {
        ...state,
        ageCategories: [...state.ageCategories, action.payload],
      };
    case "UPDATE_AGE_CATEGORY":
      return {
        ...state,
        ageCategories: state.ageCategories.map((cat) =>
          cat.id === action.payload.id ? action.payload : cat
        ),
      };
    case "DELETE_AGE_CATEGORY":
      return {
        ...state,
        ageCategories: state.ageCategories.filter(
          (cat) => cat.id !== action.payload
        ),
      };
    case "SET_KK_DATA":
      return { ...state, kk: { ...state.kk, data: action.payload } };
    case "ADD_KK":
      return {
        ...state,
        kk: { ...state.kk, data: [...(state.kk?.data || []), action.payload] },
      };
    case "UPDATE_KK":
      return {
        ...state,
        kk: {
          ...state.kk,
          data: (state.kk?.data || []).map((kk) =>
            kk.id === action.payload.id ? action.payload : kk
          ),
        },
      };
    case "DELETE_KK":
      return {
        ...state,
        kk: {
          ...state.kk,
          data: (state.kk?.data || []).filter((kk) => kk.id !== action.payload),
        },
      };
    case "SET_WARGA_DATA":
      return { ...state, warga: { ...state.warga, data: action.payload } };
    case "ADD_WARGA":
      return {
        ...state,
        warga: { ...state.warga, data: [...state.warga.data, action.payload] },
      };
    case "UPDATE_WARGA":
      return {
        ...state,
        warga: {
          ...state.warga,
          data: state.warga.data.map((warga) =>
            warga.id_warga === action.payload.id_warga ? action.payload : warga
          ),
        },
      };
    case "DELETE_WARGA":
      return {
        ...state,
        warga: {
          ...state.warga,
          data: state.warga.data.filter(
            (warga) => warga.id_warga !== action.payload
          ),
        },
      };
    case "SET_PEKERJAAN_DATA":
      return {
        ...state,
        pekerjaan: { ...state.pekerjaan, data: action.payload },
      };
    case "ADD_PEKERJAAN":
      return {
        ...state,
        pekerjaan: {
          ...state.pekerjaan,
          data: [...state.pekerjaan.data, action.payload],
        },
      };
    case "UPDATE_PEKERJAAN":
      return {
        ...state,
        pekerjaan: {
          ...state.pekerjaan,
          data: state.pekerjaan.data.map((p) =>
            p.id === action.payload.id ? action.payload : p
          ),
        },
      };
    case "DELETE_PEKERJAAN":
      return {
        ...state,
        pekerjaan: {
          ...state.pekerjaan,
          data: state.pekerjaan.data.filter((p) => p.id !== action.payload),
        },
      };
    case "SET_PENGURUS_RT_DATA":
      return {
        ...state,
        pengurusRT: { ...state.pengurusRT, data: action.payload },
      };
    case "ADD_PENGURUS_RT":
      return {
        ...state,
        pengurusRT: {
          ...state.pengurusRT,
          data: [...state.pengurusRT.data, action.payload],
        },
      };
    case "UPDATE_PENGURUS_RT":
      return {
        ...state,
        pengurusRT: {
          ...state.pengurusRT,
          data: state.pengurusRT.data.map((p) =>
            p.id_user === action.payload.id_user ? action.payload : p
          ),
        },
      };
    case "DELETE_PENGURUS_RT":
      return {
        ...state,
        pengurusRT: {
          ...state.pengurusRT,
          data: state.pengurusRT.data.filter(
            (p) => p.id_user !== action.payload
          ),
        },
      };
    case "SET_USER_ACCOUNTS_DATA":
      return {
        ...state,
        userAccounts: { ...state.userAccounts, data: action.payload },
      };
    case "ADD_USER_ACCOUNT":
      return {
        ...state,
        userAccounts: {
          ...state.userAccounts,
          data: [...state.userAccounts.data, action.payload],
        },
      };
    case "UPDATE_USER_ACCOUNT":
      return {
        ...state,
        userAccounts: {
          ...state.userAccounts,
          data: state.userAccounts.data.map((ua) =>
            ua.id === action.payload.id ? action.payload : ua
          ),
        },
      };
    case "DELETE_USER_ACCOUNT":
      return {
        ...state,
        userAccounts: {
          ...state.userAccounts,
          data: state.userAccounts.data.filter(
            (ua) => ua.id !== action.payload
          ),
        },
      };
    case "SET_KELUPOK_ASSET_DATA":
      return {
        ...state,
        kelompokAssets: { ...state.kelompokAssets, data: action.payload },
      };
    case "ADD_KELUPOK_ASSET":
      return {
        ...state,
        kelompokAssets: {
          ...state.kelompokAssets,
          data: [...state.kelompokAssets.data, action.payload],
        },
      };
    case "UPDATE_KELUPOK_ASSET":
      return {
        ...state,
        kelompokAssets: {
          ...state.kelompokAssets,
          data: state.kelompokAssets.data.map((ka) =>
            ka.id === action.payload.id ? action.payload : ka
          ),
        },
      };
    case "DELETE_KELUPOK_ASSET":
      return {
        ...state,
        kelompokAssets: {
          ...state.kelompokAssets,
          data: state.kelompokAssets.data.filter(
            (ka) => ka.id !== action.payload
          ),
        },
      };
    case "SET_SATUAN_ASSET_DATA":
      return {
        ...state,
        satuanAssets: { ...state.satuanAssets, data: action.payload },
      };
    case "ADD_SATUAN_ASSET":
      return {
        ...state,
        satuanAssets: {
          ...state.satuanAssets,
          data: [...state.satuanAssets.data, action.payload],
        },
      };
    case "UPDATE_SATUAN_ASSET":
      return {
        ...state,
        satuanAssets: {
          ...state.satuanAssets,
          data: state.satuanAssets.data.map((sa) =>
            sa.id === action.payload.id ? action.payload : sa
          ),
        },
      };
    case "DELETE_SATUAN_ASSET":
      return {
        ...state,
        satuanAssets: {
          ...state.satuanAssets,
          data: state.satuanAssets.data.filter(
            (sa) => sa.id !== action.payload
          ),
        },
      };
    case "SET_JENIS_ASSET_DATA":
      return {
        ...state,
        jenisAssets: { ...state.jenisAssets, data: action.payload },
      };
    case "ADD_JENIS_ASSET":
      return {
        ...state,
        jenisAssets: {
          ...state.jenisAssets,
          data: [...state.jenisAssets.data, action.payload],
        },
      };
    case "UPDATE_JENIS_ASSET":
      return {
        ...state,
        jenisAssets: {
          ...state.jenisAssets,
          data: state.jenisAssets.data.map((ja) =>
            ja.id === action.payload.id ? action.payload : ja
          ),
        },
      };
    case "DELETE_JENIS_ASSET":
      return {
        ...state,
        jenisAssets: {
          ...state.jenisAssets,
          data: state.jenisAssets.data.filter((ja) => ja.id !== action.payload),
        },
      };
    case "SET_ASSET_RECORDS_DATA":
      return {
        ...state,
        assetRecords: { ...state.assetRecords, data: action.payload },
      };
    case "ADD_ASSET_RECORD":
      return {
        ...state,
        assetRecords: {
          ...state.assetRecords,
          data: [...state.assetRecords.data, action.payload],
        },
      };
    case "UPDATE_ASSET_RECORD":
      return {
        ...state,
        assetRecords: {
          ...state.assetRecords,
          data: state.assetRecords.data.map((ar) =>
            ar.id === action.payload.id ? action.payload : ar
          ),
        },
      };
    case "DELETE_ASSET_RECORD":
      return {
        ...state,
        assetRecords: {
          ...state.assetRecords,
          data: state.assetRecords.data.filter(
            (ar) => ar.id !== action.payload
          ),
        },
      };
    case "UPDATE_LAPORAN_KEUANGAN":
      return {
        ...state,
        laporanKeuangan: { ...state.laporanKeuangan, data: action.payload },
      };
    case "UPDATE_LAPORAN_IURAN_WARGA":
      return {
        ...state,
        laporanIuranWarga: { ...state.laporanIuranWarga, data: action.payload },
      };
    case "SET_MODULES_LOADING":
      return { ...state, modul: { ...state.modul, loading: action.payload } };
    case "SET_MODULES_ERROR":
      return {
        ...state,
        modul: { ...state.modul, error: action.payload, loading: false },
      };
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
      return {
        ...state,
        ui: { ...state.ui, error: action.payload, loading: false },
      };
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
  await updateDoc(ref, {
    [`payments.${month}`]: paymentData,
  });
};

export const deleteIurPaymentFirestore = async (id) => {
  await deleteDoc(doc(db, "iurPayments", id.toString()));
};

export const AppProvider = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);

  const logout = () => {
    clearSession();
    clearAllAuthStorage();
    if (typeof window !== "undefined") {
      sessionStorage.clear();
      window.dispatchEvent(new CustomEvent("logout"));
    }
    dispatch({ type: "LOGOUT" });
  };

  useEffect(() => {
    const savedUser = localStorage.getItem("user");
    if (savedUser) {
      try {
        const user = JSON.parse(savedUser);
        if (!isPhoneVerified(user)) {
          clearAllAuthStorage();
          dispatch({ type: "LOGOUT" });
          return;
        }

        const subscriptionStatus = validateUserSubscription(user);
        if (subscriptionStatus.isValid) {
          dispatch({
            type: "SET_AUTH",
            payload: {
              isAuthenticated: true,
              user,
              userLevel: user.level_akun || user.level || "superadmin",
              userPermissions: user.hak_akses || user.permissions || {},
              idClient: user.id_client,
              subscriptionStatus,
            },
          });
          dispatch({
            type: "UPDATE_USER_PERMISSIONS",
            payload: user.hak_akses || user.permissions || {},
          });
          dispatch({ type: "SET_ID_CLIENT", payload: user.id_client });
          dispatch({
            type: "SET_SUBSCRIPTION_STATUS",
            payload: subscriptionStatus,
          });
        } else {
          logout();
        }
      } catch (error) {
        console.error("Error parsing saved user:", error);
        clearAllAuthStorage();
        dispatch({ type: "LOGOUT" });
      }
    } else {
      dispatch({ type: "LOGOUT" });
    }
  }, []);

  useEffect(() => {
    const unsubModules = onSnapshot(
      collection(db, "modules"),
      (snapshot) => {
        const modules = snapshot.docs.map((doc) => ({
          id: doc.id,
          ...doc.data(),
        }));
        dispatch({ type: "SET_MODULES", payload: modules });
      },
      (error) => {
        console.error("Error loading modules:", error);
      }
    );

    const unsubPermissions = onSnapshot(
      doc(db, "permissions", "default"),
      (snapshot) => {
        if (snapshot.exists()) {
          dispatch({ type: "UPDATE_PERMISSIONS", payload: snapshot.data() });
        }
      },
      (error) => {
        console.error("Error loading permissions:", error);
      }
    );

    return () => {
      unsubModules();
      unsubPermissions();
    };
  }, []);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "iurPayments"), (snapshot) => {
      const payments = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      dispatch({ type: "SET_IUR_PAYMENTS", payload: payments });
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, "hunian"), (snapshot) => {
      const results = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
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
      const data = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      dispatch({ type: "SET_REKENING_KEGIATAN", payload: data });
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    const initializeApp = async () => {
      try {
        const isConnected = await firestoreService.testFirebaseConnection();
        if (isConnected) {
          await refreshModulesFromFirebase();
        }
      } catch (error) {
        console.error("Error during app initialization:", error);
      }
    };

    initializeApp();
  }, []);

  useEffect(() => {
    let unsubscribe = null;

    const setupFirebaseListener = async () => {
      try {
        const isConnected = await firestoreService.testFirebaseConnection();
        if (!isConnected) return;

        const modulesRef = collection(firestoreService.db, "modules");
        unsubscribe = onSnapshot(
          modulesRef,
          (snapshot) => {
            const updatedModules = snapshot.docs
              .map((doc) => ({
                id: doc.id,
                ...doc.data(),
              }))
              .filter((module) => module && module.id_menu)
              .sort(
                (a, b) =>
                  Number.parseFloat(a.id_menu || 0) -
                  Number.parseFloat(b.id_menu || 0)
              );

            dispatch({
              type: "SET_MODULES",
              payload: updatedModules,
            });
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
      clearTimeout(timer);
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, []);

  const refreshModulesFromFirebase = () => async (dispatch) => {
    dispatch({ type: "SET_MODULES_LOADING", payload: true });
    try {
      const snapshot = await firestoreService.getModules();
      const modules = snapshot.docs.map((doc) => ({
        id: doc.id,
        ...doc.data(),
      }));
      dispatch({ type: "SET_MODULES", payload: modules });
    } catch (error) {
      console.error("Error fetching modules:", error);
      dispatch({ type: "SET_MODULES_ERROR", payload: error.message });
    } finally {
      dispatch({ type: "SET_MODULES_LOADING", payload: false });
    }
  };

  const loginWithFirebase = async (username, password) => {
    try {
      const cleanUsername = String(username || "").trim().toLowerCase();
      const cleanPassword = String(password || "");

      const usersRef = collection(db, "users");
      const usersSnapshot = await getDocs(usersRef);

      let matchedDoc = null;

      usersSnapshot.forEach((d) => {
        if (matchedDoc) return;
        const data = d.data() || {};
        const docUsername = String(data.username || "").trim().toLowerCase();
        const docPassword = String(data.password || "");
        const docStatus = String(data.status || "").trim().toLowerCase();

        if (
          docUsername === cleanUsername &&
          docPassword === cleanPassword &&
          docStatus === "aktif"
        ) {
          matchedDoc = { id: d.id, ...data };
        }
      });

      if (!matchedDoc) {
        throw new Error("Username atau password salah");
      }

      const userData = {
        ...matchedDoc,
        level: matchedDoc.level || matchedDoc.level_akun || "",
        level_akun: matchedDoc.level_akun || matchedDoc.level || "",
        permissions: matchedDoc.permissions || matchedDoc.hak_akses || {},
        hak_akses: matchedDoc.hak_akses || matchedDoc.permissions || {},
      };

      // BLOKIR LOGIN JIKA NO HP BELUM TERVERIFIKASI (KECUALI SUPERADMIN / CLIENT)
      if (!isPhoneVerified(userData)) {
        clearAllAuthStorage();
        dispatch({ type: "LOGOUT" });
        const err = new Error(
          "No HP belum terverifikasi. Silakan verifikasi No HP melalui token WhatsApp terlebih dahulu."
        );
        err.code = "PHONE_NOT_VERIFIED";
        err.userData = userData;
        throw err;
      }

      const subscriptionStatus = validateUserSubscription(userData);
      if (!subscriptionStatus.isValid) {
        throw new Error(subscriptionStatus.message);
      }

      localStorage.setItem("user", JSON.stringify(userData));

      const resolvedLevel = userData.level_akun || userData.level || "warga";
      const resolvedPermissions =
        userData.hak_akses || userData.permissions || {};

      const authData = {
        isAuthenticated: true,
        user: userData,
        userLevel: resolvedLevel,
        userPermissions: resolvedPermissions,
        idClient: userData.id_client || null,
        subscriptionStatus,
      };

      dispatch({ type: "SET_AUTH", payload: authData });
      dispatch({
        type: "UPDATE_USER_PERMISSIONS",
        payload: resolvedPermissions,
      });
      dispatch({ type: "SET_ID_CLIENT", payload: userData.id_client || null });
      dispatch({
        type: "SET_SUBSCRIPTION_STATUS",
        payload: subscriptionStatus,
      });

      saveSession(userData, resolvedLevel);

      return userData;
    } catch (error) {
      throw error;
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
      await refreshModulesFromFirebase();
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
    syncDummyDataToFirebase,
    refreshModulesFromFirebase,
    firestoreService,
    addKKToFirebase,
    updateKKInFirebase,
    deleteKKFromFirebase,
    loadKKFromFirebase,
    logout,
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
export const addModule = (module) => ({ type: "ADD_MODULE", payload: module });
export const updateModule = (module) => ({ type: "UPDATE_MODULE", payload: module });
export const deleteModule = (id) => ({ type: "DELETE_MODULE", payload: id });
export const addAgeCategory = (category) => ({
  type: "ADD_AGE_CATEGORY",
  payload: category,
});
export const updateAgeCategory = (category) => ({
  type: "UPDATE_AGE_CATEGORY",
  payload: category,
});
export const deleteAgeCategory = (id) => ({
  type: "DELETE_AGE_CATEGORY",
  payload: id,
});
export const updatePermissions = (permissions) => ({
  type: "UPDATE_PERMISSIONS",
  payload: permissions,
});
export const addKK = (kk) => ({ type: "ADD_KK", payload: kk });
export const updateKK = (kk) => ({ type: "UPDATE_KK", payload: kk });
export const deleteKK = (id) => ({ type: "DELETE_KK", payload: id });
export const addWarga = (warga) => ({ type: "ADD_WARGA", payload: warga });
export const updateWarga = (warga) => ({ type: "UPDATE_WARGA", payload: warga });
export const deleteWarga = (id) => ({ type: "DELETE_WARGA", payload: id });
export const addPekerjaan = (pekerjaan) => ({
  type: "ADD_PEKERJAAN",
  payload: pekerjaan,
});
export const updatePekerjaan = (pekerjaan) => ({
  type: "UPDATE_PEKERJAAN",
  payload: pekerjaan,
});
export const deletePekerjaan = (id) => ({ type: "DELETE_PEKERJAAN", payload: id });
export const addPengurusRT = (pengurusRT) => ({
  type: "ADD_PENGURUS_RT",
  payload: pengurusRT,
});
export const updatePengurusRT = (pengurusRT) => ({
  type: "UPDATE_PENGURUS_RT",
  payload: pengurusRT,
});
export const deletePengurusRT = (id) => ({
  type: "DELETE_PENGURUS_RT",
  payload: id,
});
export const addUserAccount = (userAccount) => ({
  type: "ADD_USER_ACCOUNT",
  payload: userAccount,
});
export const updateUserAccount = (userAccount) => ({
  type: "UPDATE_USER_ACCOUNT",
  payload: userAccount,
});
export const deleteUserAccount = (id) => ({
  type: "DELETE_USER_ACCOUNT",
  payload: id,
});
export const addKelompokAsset = (kelompokAsset) => ({
  type: "ADD_KELUPOK_ASSET",
  payload: kelompokAsset,
});
export const updateKelompokAsset = (kelompokAsset) => ({
  type: "UPDATE_KELUPOK_ASSET",
  payload: kelompokAsset,
});
export const deleteKelompokAsset = (id) => ({
  type: "DELETE_KELUPOK_ASSET",
  payload: id,
});
export const addSatuanAsset = (satuanAsset) => ({
  type: "ADD_SATUAN_ASSET",
  payload: satuanAsset,
});
export const updateSatuanAsset = (satuanAsset) => ({
  type: "UPDATE_SATUAN_ASSET",
  payload: satuanAsset,
});
export const deleteSatuanAsset = (id) => ({
  type: "DELETE_SATUAN_ASSET",
  payload: id,
});
export const addJenisAsset = (jenisAsset) => ({
  type: "ADD_JENIS_ASSET",
  payload: jenisAsset,
});
export const updateJenisAsset = (jenisAsset) => ({
  type: "UPDATE_JENIS_ASSET",
  payload: jenisAsset,
});
export const deleteJenisAsset = (id) => ({
  type: "DELETE_JENIS_ASSET",
  payload: id,
});
export const addAssetRecord = (assetRecord) => ({
  type: "ADD_ASSET_RECORD",
  payload: assetRecord,
});
export const updateAssetRecord = (assetRecord) => ({
  type: "UPDATE_ASSET_RECORD",
  payload: assetRecord,
});
export const deleteAssetRecord = (id) => ({
  type: "DELETE_ASSET_RECORD",
  payload: id,
});
export const updateIurPayment = (dispatch) => (id, month, updates) => {
  dispatch({
    type: "UPDATE_IUR_PAYMENT",
    payload: { rowId: id, month, paymentData: updates },
  });
};
export const updateLaporanKeuangan = (data) => ({
  type: "UPDATE_LAPORAN_KEUANGAN",
  payload: data,
});
export const updateLaporanIuranWarga = (data) => ({
  type: "UPDATE_LAPORAN_IURAN_WARGA",
  payload: data,
});
export const setFirebaseData = (data) => ({
  type: "SET_FIREBASE_DATA",
  payload: data,
});
export const setLoading = (loading) => ({
  type: "SET_LOADING",
  payload: loading,
});
export const setError = (error) => ({
  type: "SET_ERROR",
  payload: error,
});

export const logout = () => {
  clearSession();
  clearAllAuthStorage();
  if (typeof window !== "undefined") {
    sessionStorage.clear();
    window.dispatchEvent(new CustomEvent("logout"));
  }
};