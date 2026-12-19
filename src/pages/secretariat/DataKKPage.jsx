"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Plus,
  Edit,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Trash2,
  FileSpreadsheet,
  FileText,
  CaseUpper,
  SendHorizonal,
} from "lucide-react";
import Swal from "sweetalert2";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { firestoreService } from "../../services/firebase";
import { useAppState } from "../../contexts/AppContext";

const KATEGORI_AKUN_OPTIONS = [
  "Tempat Tinggal",
  "Tempat Usaha",
  "Kantor",
  "Kos/Perseorangan",
];

const LEVEL_AKSES_OPTIONS = [
  "Ketua RT",
  "Ketua PKK",
  "Sekretaris RT",
  "Sekretaris PKK",
  "Bendahara RT",
  "Bendahara PKK",
  "Warga",
];

const AGAMA_OPTIONS = [
  "Islam",
  "Kristen",
  "Katholik",
  "Hindu",
  "Budha",
  "Kepercayaan",
  "Lain-Lain",
];

const PENDIDIKAN_TERAKHIR_OPTIONS = [
  "S3",
  "S2",
  "S1",
  "D IV",
  "D III",
  "SMA",
  "SMP",
  "SD",
  "Tidak sekolah",
];

const toUpperNama = (val) => String(val || "").toUpperCase();

const normalizePhoneToPlus62 = (phone) => {
  const raw = String(phone || "").trim();
  if (!raw) return "";

  const digits = raw.replace(/\D/g, "");
  if (!digits) return raw.startsWith("+") ? "+" : "";

  if (digits.startsWith("0")) {
    return `+62${digits.slice(1)}`;
  }
  if (digits.startsWith("62")) {
    return `+${digits}`;
  }
  return `+62${digits}`;
};

const resolveFirestoreDocId = (record) => {
  if (!record || typeof record !== "object") return "";
  const candidate =
    record.docId ||
    record._docId ||
    record.firestoreId ||
    record.user_doc_id ||
    (typeof record.id === "string" ? record.id : "");
  return String(candidate || "").trim();
};

const generateRandom8Chars = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  let result = "";
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
};

const resolveUsernameFromPhoneOrRandom = (phone) => {
  const normalizedPhone = normalizePhoneToPlus62(phone);
  const digitsOnly = normalizedPhone.replace(/\D/g, "");
  if (digitsOnly.length >= 6) {
    return normalizedPhone;
  }
  return generateRandom8Chars();
};

const validatePasswordRules = (pwd) => {
  const value = String(pwd || "");
  if (!value) {
    return "Password wajib diisi.";
  }
  if (value.length > 15) {
    return "Password maksimal 15 karakter.";
  }
  if (!/[A-Z]/.test(value)) {
    return "Password harus mengandung minimal 1 huruf besar.";
  }
  if (!/[a-z]/.test(value)) {
    return "Password harus mengandung minimal 1 huruf kecil.";
  }
  if (!/[0-9]/.test(value)) {
    return "Password harus mengandung minimal 1 angka.";
  }
  if (!/[^A-Za-z0-9\s]/.test(value)) {
    return "Password harus mengandung minimal 1 tanda baca.";
  }
  return "";
};

const isAllowedManageLevelAndPassword = (userObj) => {
  const rawRoles = [
    userObj?.level_akun,
    userObj?.level_akses,
    userObj?.level,
    userObj?.role,
  ]
    .map((v) => String(v || "").trim().toLowerCase())
    .filter(Boolean);

  if (rawRoles.length === 0) return false;

  return rawRoles.some(
    (r) =>
      r === "superadmin" ||
      r === "super admin" ||
      r === "pak rt" ||
      r === "ketua rt" ||
      r === "rt" ||
      r === "sekretaris" ||
      r === "sekretaris rt" ||
      r === "sekretaris pkk"
  );
};

const formatDateISO = (dateObj) => dateObj.toISOString().split("T")[0];

const DataKKPage = () => {
  const { state } = useAppState();

  const [kkData, setKkData] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [wargaList, setWargaList] = useState([]);
  const [housingData, setHousingData] = useState([]);
  const [pekerjaanData, setPekerjaanData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [sendingAllWarga, setSendingAllWarga] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Keseluruhan");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingKK, setEditingKK] = useState(null);
  const [editingWarga, setEditingWarga] = useState(null);
  const [selectedKK, setSelectedKK] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [selectedBlock, setSelectedBlock] = useState("");
  const [availableAddresses, setAvailableAddresses] = useState([]);
  const [blockSearchTerm, setBlockSearchTerm] = useState("");
  const [addressSearchTerm, setAddressSearchTerm] = useState("");
  const [showBlockDropdown, setShowBlockDropdown] = useState(false);
  const [showAddressDropdown, setShowAddressDropdown] = useState(false);
  const [namaKepala, setNamaKepala] = useState("");
  const [newImage, setNewImage] = useState(null);
  const [kkError, setKkError] = useState("");
  const [userData, setUserData] = useState(null);
  const [newContractImage, setNewContractImage] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showRepeatPassword, setShowRepeatPassword] = useState(false);

  const activeUser = (() => {
    if (state?.auth?.user) return state.auth.user;
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("user");
        return raw ? JSON.parse(raw) : null;
      } catch (_) {
        return null;
      }
    }
    return null;
  })();

  const canManageAccountLevelAndPassword =
    isAllowedManageLevelAndPassword(activeUser);

  const createInitialFormData = () => {
    const today = new Date();
    const tanggalDaftar = formatDateISO(today);
    const tanggalPindah = formatDateISO(
      new Date(new Date().setFullYear(today.getFullYear() + 1))
    );

    return {
      lokasi_hunian: "",
      alamat: "",
      no_rumah: "",
      status_kk: "",
      nama_kepala_keluarga: "",
      nomor_kk: "",
      no_hp: "",
      tanggal_terbit: tanggalDaftar,
      tanggal_daftar: tanggalDaftar,
      tanggal_pindah: tanggalPindah,
      kategori: "Tempat Tinggal",
      level_akses: "Warga",
      password: "",
      ulang_password: "",
      keterangan: "",
      file_gambar: null,
      file_surat_kontrak: null,

      nik: "",
      jenis_kelamin: "Laki-laki",
      tempat_lahir: "",
      tanggal_lahir: "",
      agama: "Islam",
      pendidikan_terakhir: "",
      pekerjaan: "",
      kewarganegaraan: "WNI",
      status_perkawinan: "Kawin",
      status_hubungan_keluarga: "Kepala Keluarga",
      hubungan_lainnya: "",
      status_domisili: "Tinggal",
      alamat_lain: "",
    };
  };

  const [formData, setFormData] = useState(createInitialFormData);

  const formatAlamatLengkap = (kk) => {
    const alamat = String(kk?.alamat || "").trim();
    const noRumah = String(kk?.no_rumah || "").trim();

    const parts = [];
    if (alamat) parts.push(alamat);
    if (noRumah) parts.push(`No. ${noRumah}`);
    return parts.join(" ") || "-";
  };

  const loadAllUsers = async () => {
    try {
      const data = await firestoreService.getAll("users");
      const list = Array.isArray(data) ? data : [];
      setUsersList(list);

      const wilayahUser =
        activeUser ||
        list.find((u) => u.level === "superadmin") ||
        list[0] ||
        null;

      if (wilayahUser) {
        setUserData(wilayahUser);
      }
    } catch (error) {
      console.error("Error loading users:", error);
    }
  };

  const loadWargaData = async () => {
    try {
      const data = await firestoreService.getAll("wargaData");
      setWargaList(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error loading wargaData:", error);
    }
  };

  const loadPekerjaanData = async () => {
    try {
      const data = await firestoreService.getAll("pekerjaan");
      const aktif = Array.isArray(data)
        ? data.filter((p) => p.status === "Aktif")
        : [];
      setPekerjaanData(aktif);
    } catch (error) {
      console.error("Error loading pekerjaan data:", error);
      setPekerjaanData([]);
    }
  };

  useEffect(() => {
    loadAllUsers();
  }, [activeUser]);

  useEffect(() => {
    loadKKData();
    loadWargaData();
    loadHousingData();
    loadPekerjaanData();
  }, []);

  const loadHousingData = async () => {
    try {
      const data = await firestoreService.getAll("hunian");
      setHousingData(data || []);
    } catch (error) {
      console.error("[v0] Error loading housing data:", error);
    }
  };

  const compressImage = (file, maxWidth = 800, quality = 0.7) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const reader = new FileReader();

      reader.onload = (e) => {
        img.src = e.target.result;
      };

      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        const width = img.width > maxWidth ? maxWidth : img.width;
        const height =
          img.width > maxWidth ? img.height * (maxWidth / img.width) : img.height;

        canvas.width = width;
        canvas.height = height;

        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };

      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const loadKKData = async () => {
    try {
      setLoading(true);
      const data = await firestoreService.getAll("kkData");
      setKkData(data || []);
    } catch (error) {
      console.error("[v0] Error loading KK data:", error);
      Swal.fire({
        title: "Error!",
        text: "Gagal memuat data KK dari Firebase.",
        icon: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const validateLevelAksesLimit = (selectedLevel) => {
    const level = String(selectedLevel || "Warga").trim();
    if (level === "Warga") return "";

    const activeClientId = String(
      state?.auth?.idClient ||
        userData?.id_client ||
        activeUser?.id_client ||
        ""
    ).trim();

    const matchesClient = (recordClientId) => {
      if (!activeClientId) return true;
      return String(recordClientId || "").trim() === activeClientId;
    };

    const editingId = resolveFirestoreDocId(editingKK);
    const editingLinkedUserId = String(
      editingKK?.user_doc_id || editingKK?.id_user || ""
    ).trim();

    const kkCountByLevel = (lvl) =>
      kkData.filter(
        (item) =>
          resolveFirestoreDocId(item) !== editingId &&
          matchesClient(item.id_client) &&
          String(item.level_akses || "").trim() === lvl
      ).length;

    const userCountByLevel = (lvl) =>
      usersList.filter((u) => {
        if (!matchesClient(u.id_client)) return false;
        const uDocId = resolveFirestoreDocId(u);
        if (editingLinkedUserId && uDocId === editingLinkedUserId) return false;
        if (
          editingKK &&
          ((editingKK.id_kk && u.id_kk === editingKK.id_kk) ||
            (editingKK.nomor_kk && u.no_kk === editingKK.nomor_kk))
        ) {
          return false;
        }
        const uLvl = String(u.level_akun || u.level || "")
          .trim()
          .toLowerCase();
        return uLvl === lvl.toLowerCase();
      }).length;

    if (level === "Ketua RT" || level === "Ketua PKK") {
      const total = kkCountByLevel(level) + userCountByLevel(level);
      if (total >= 1) {
        return `Level ${level} dalam 1 klient tidak boleh lebih dari 1.`;
      }
    }

    if (
      level === "Sekretaris RT" ||
      level === "Sekretaris PKK" ||
      level === "Bendahara RT" ||
      level === "Bendahara PKK"
    ) {
      const total = kkCountByLevel(level) + userCountByLevel(level);
      if (total >= 2) {
        return `Level ${level} (Sekretaris & Bendahara) dalam klient tidak boleh lebih dari 2.`;
      }
    }

    return "";
  };

  const upsertUserFromKK = async ({
    namaKepalaKeluarga,
    kategori,
    levelAkses,
    password,
    noHp,
    kkRecord,
    now,
    existingKKDoc = null,
    isCreate = false,
  }) => {
    const namaClean = String(namaKepalaKeluarga || "").trim();
    const hpClean = normalizePhoneToPlus62(noHp);
    const kategoriLabel = String(kategori || "Tempat Tinggal").trim();
    const levelLabel = String(levelAkses || "Warga").trim();
    const levelLower = levelLabel.toLowerCase();
    const alamatLengkap = formatAlamatLengkap(kkRecord);

    const nowDate = now instanceof Date ? now : new Date();
    const awalPakaiTemplate = formatDateISO(nowDate);
    const akhirPakaiTemplate = formatDateISO(
      new Date(
        nowDate.getFullYear() + 1,
        nowDate.getMonth(),
        nowDate.getDate()
      )
    );

    const expectedLinkedDocId = String(
      existingKKDoc?.user_doc_id || existingKKDoc?.id_user || ""
    ).trim();

    const matchedUser =
      usersList.find((u) => {
        const uDocId = resolveFirestoreDocId(u);
        if (expectedLinkedDocId && uDocId === expectedLinkedDocId) return true;
        if (
          kkRecord?.id_kk &&
          String(u.id_kk || "").trim() === String(kkRecord.id_kk).trim()
        ) {
          return true;
        }
        if (
          kkRecord?.nomor_kk &&
          String(u.no_kk || "").trim() === String(kkRecord.nomor_kk).trim()
        ) {
          return true;
        }
        return false;
      }) || null;

    const targetUserDocId =
      resolveFirestoreDocId(matchedUser) || expectedLinkedDocId;

    const username =
      matchedUser?.username || resolveUsernameFromPhoneOrRandom(hpClean);

    const kelurahanVal =
      kkRecord?.kelurahan ||
      matchedUser?.Kelurahan ||
      userData?.Kelurahan ||
      userData?.kelurahan ||
      "";
    const negaraVal =
      kkRecord?.negara ||
      matchedUser?.Negara ||
      userData?.Negara ||
      userData?.negara ||
      "";
    const provinsiVal =
      kkRecord?.provinsi ||
      matchedUser?.Provinsi ||
      userData?.Provinsi ||
      userData?.provinsi ||
      "";
    const rtVal =
      kkRecord?.rt || matchedUser?.RT || userData?.RT || userData?.rt || "";
    const rwVal =
      kkRecord?.rw || matchedUser?.RW || userData?.RW || userData?.rw || "";
    const kabKotaVal =
      kkRecord?.kabupaten_kota ||
      matchedUser?.kabupaten_kota ||
      userData?.kabupaten_kota ||
      "";
    const kecamatanVal =
      kkRecord?.kecamatan ||
      matchedUser?.kecamatan ||
      userData?.kecamatan ||
      "";
    const wilayahAdmVal =
      kkRecord?.wilayah_administratif ||
      matchedUser?.wilayah_administratif ||
      userData?.wilayah_administratif ||
      activeUser?.wilayah_administratif ||
      "";
    const idClientVal =
      kkRecord?.id_client ||
      matchedUser?.id_client ||
      state?.auth?.idClient ||
      userData?.id_client ||
      activeUser?.id_client ||
      "";
    const websiteVal =
      kkRecord?.website ||
      matchedUser?.website ||
      userData?.website ||
      activeUser?.website ||
      "";
    const logoUrlVal =
      kkRecord?.logo_url ||
      matchedUser?.logo_url ||
      userData?.logo_url ||
      activeUser?.logo_url ||
      "";

    if (targetUserDocId) {
      const updateUserPayload = {
        Kelurahan: kelurahanVal,
        Negara: negaraVal,
        Provinsi: provinsiVal,
        RT: rtVal,
        RW: rwVal,
        alamat: alamatLengkap,
        kepala_keluarga: namaClean,
        nama_pemilik_akun: namaClean,
        kategori: kategoriLabel,
        level_akun: levelLabel,
        level: levelLower,
        hp: hpClean,
        id_kk: kkRecord?.id_kk || matchedUser?.id_kk || "",
        no_kk: kkRecord?.nomor_kk || matchedUser?.no_kk || "",
        kabupaten_kota: kabKotaVal,
        kecamatan: kecamatanVal,
        nama: namaClean,
        username,
        updatedAt: now,
      };

      if (password) {
        updateUserPayload.password = password;
      }

      await firestoreService.update("users", targetUserDocId, updateUserPayload);
      return targetUserDocId;
    }

    if (!isCreate && !password && levelLabel === "Warga") {
      return null;
    }

    const numericIds = usersList
      .map((u) => Number(u.user_code ?? u.id))
      .filter((n) => Number.isFinite(n));
    const nextIntId =
      numericIds.length > 0 ? Math.max(...numericIds) + 1 : Date.now();

    const userPayload = {
      Kelurahan: kelurahanVal,
      Negara: negaraVal,
      Provinsi: provinsiVal,
      RT: rtVal,
      RW: rwVal,
      alamat: alamatLengkap,
      kepala_keluarga: namaClean,
      nama_pemilik_akun: namaClean,
      kategori: kategoriLabel,
      level_akun: levelLabel,
      level: levelLower,
      createdAt: now,
      date_akhirpakai: akhirPakaiTemplate,
      date_awalpakai: awalPakaiTemplate,
      date_bayar_terakhir: awalPakaiTemplate,
      email: "",
      hp: hpClean,
      user_code: nextIntId,
      id_client: idClientVal,
      id_kk: kkRecord?.id_kk || "",
      no_kk: kkRecord?.nomor_kk || "",
      kabupaten_kota: kabKotaVal,
      kecamatan: kecamatanVal,
      logo_url: logoUrlVal,
      nama: namaClean,
      password: password || existingKKDoc?.password || "",
      status: "aktif",
      updatedAt: now,
      username,
      website: websiteVal,
      wilayah_administratif: wilayahAdmVal,
    };

    const createdDoc = await firestoreService.add("users", userPayload);
    return resolveFirestoreDocId(createdDoc) || null;
  };

  const getNextIdWargaForKK = (kkId, currentWargaList = wargaList) => {
    const cleanKKId = String(kkId || `KK${Date.now()}`).trim();
    const existingNums = currentWargaList
      .filter(
        (w) =>
          String(w.id_kk || "").trim() === cleanKKId ||
          String(w.id_warga || "")
            .trim()
            .startsWith(`${cleanKKId}.`)
      )
      .map((w) => {
        const parts = String(w.id_warga || "").split(".");
        return Number.parseInt(parts[1], 10);
      })
      .filter((n) => Number.isFinite(n));

    const nextNum = existingNums.length > 0 ? Math.max(...existingNums) + 1 : 1;
    return `${cleanKKId}.${String(nextNum).padStart(2, "0")}`;
  };

  const buildWargaPayloadFromKK = ({
    kkRecord,
    wargaFields,
    now,
    existingWarga,
    customIdWarga,
  }) => {
    const alamatGabungan = [
      String(kkRecord.alamat || "").trim(),
      kkRecord.no_rumah ? `No ${String(kkRecord.no_rumah).trim()}` : "",
    ]
      .filter(Boolean)
      .join(", ");

    const teleponClean = normalizePhoneToPlus62(
      kkRecord.no_hp || existingWarga?.no_telepon || ""
    );
    const usernameWarga =
      existingWarga?.username || resolveUsernameFromPhoneOrRandom(teleponClean);

    const statusKependudukanVal =
      kkRecord.status_kk === "Tetap"
        ? "Penduduk Tetap"
        : "Penduduk Tidak Tetap";

    const hubunganKeluargaVal =
      statusKependudukanVal === "Penduduk Tetap"
        ? wargaFields?.status_hubungan_keluarga || "Kepala Keluarga"
        : "";

    const hubunganLainnyaVal =
      hubunganKeluargaVal === "Lainnya"
        ? wargaFields?.hubungan_lainnya || ""
        : "";

    const statusDomisiliVal = wargaFields?.status_domisili || "Tinggal";
    const alamatLainVal =
      statusDomisiliVal !== "Tinggal" ? wargaFields?.alamat_lain || "" : "";

    const targetIdKK =
      existingWarga?.id_kk || kkRecord.id_kk || `KK${Date.now()}`;

    const resolvedIdWarga =
      customIdWarga || existingWarga?.id_warga || `${targetIdKK}.01`;

    return {
      agama: wargaFields?.agama || existingWarga?.agama || "Islam",
      alamat_lain: alamatLainVal,
      alamat_tinggal: alamatGabungan,
      hubungan_kk: hubunganKeluargaVal,
      hubungan_lainnya: hubunganLainnyaVal,
      id_kk: targetIdKK,
      id_warga: resolvedIdWarga,
      jenis_kelamin:
        wargaFields?.jenis_kelamin || existingWarga?.jenis_kelamin || "Laki-laki",
      kabupaten_kota: kkRecord.kabupaten_kota || "",
      kecamatan: kkRecord.kecamatan || "",
      kelurahan: kkRecord.kelurahan || "",
      kewarganegaraan:
        wargaFields?.kewarganegaraan || existingWarga?.kewarganegaraan || "WNI",
      nama: toUpperNama(kkRecord.nama_kepala_keluarga || ""),
      nama_kepala_keluarga: toUpperNama(kkRecord.nama_kepala_keluarga || ""),
      negara: kkRecord.negara || "",
      nik: String(wargaFields?.nik || existingWarga?.nik || "").trim(),
      no_kk: kkRecord.nomor_kk || "",
      no_telepon: teleponClean || "+62",
      pendidikan_terakhir:
        wargaFields?.pendidikan_terakhir ??
        existingWarga?.pendidikan_terakhir ??
        "",
      pekerjaan: wargaFields?.pekerjaan || existingWarga?.pekerjaan || "",
      provinsi: kkRecord.provinsi || "",
      rt: kkRecord.rt || "",
      rw: kkRecord.rw || "",
      status_domisili: statusDomisiliVal,
      status_hubungan_keluarga: hubunganKeluargaVal,
      status_kependudukan: statusKependudukanVal,
      status_perkawinan:
        wargaFields?.status_perkawinan ||
        existingWarga?.status_perkawinan ||
        "Kawin",
      status_warga: existingWarga?.status_warga || "Aktif",
      tanggal_lahir:
        wargaFields?.tanggal_lahir || existingWarga?.tanggal_lahir || "",
      tanggal_register:
        existingWarga?.tanggal_register ||
        kkRecord.tanggal_daftar_kk ||
        formatDateISO(new Date()),
      tanggal_selesai_tinggal: existingWarga?.tanggal_selesai_tinggal ?? null,
      tanggal_terbit_kk: kkRecord.tanggal_terbit || "",
      tempat_lahir: String(
        wargaFields?.tempat_lahir || existingWarga?.tempat_lahir || ""
      ).trim(),
      username: usernameWarga,
      updatedAt: now,
    };
  };

  const createInitialWargaFromKK = async ({ kkRecord, wargaFields, now }) => {
    const wargaPayload = {
      ...buildWargaPayloadFromKK({ kkRecord, wargaFields, now }),
      createdAt: now,
    };
    await firestoreService.add("wargaData", wargaPayload);
  };

  const syncWargaOnEditKK = async ({ kkRecord, wargaFields, now }) => {
    const targetWarga =
      editingWarga ||
      wargaList.find(
        (w) =>
          (kkRecord.id_kk && w.id_kk === kkRecord.id_kk) ||
          (kkRecord.id_kk && w.id_warga === `${kkRecord.id_kk}.01`) ||
          (kkRecord.nomor_kk && w.no_kk === kkRecord.nomor_kk)
      ) ||
      null;

    const wargaPayload = buildWargaPayloadFromKK({
      kkRecord,
      wargaFields,
      now,
      existingWarga: targetWarga,
    });

    const targetWargaDocId = resolveFirestoreDocId(targetWarga);
    if (targetWargaDocId) {
      await firestoreService.update("wargaData", targetWargaDocId, wargaPayload);
    } else {
      await firestoreService.add("wargaData", {
        ...wargaPayload,
        createdAt: now,
      });
    }
  };

  const handleSendAllToWarga = async () => {
    if (!Array.isArray(sortedData) || sortedData.length === 0) {
      Swal.fire(
        "Info",
        "Tidak ada data KK untuk dikirim ke Data Warga.",
        "info"
      );
      return;
    }

    const confirmSendAll = await Swal.fire({
      title: "Kirim Semua Data KK ke Data Warga?",
      text: `${sortedData.length} data KK akan diproses ke Data Warga (data yang sudah terdaftar akan dilewati).`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Ya, Kirim Semua",
      cancelButtonText: "Batal",
      confirmButtonColor: "#16a34a",
      cancelButtonColor: "#6b7280",
    });

    if (!confirmSendAll.isConfirmed) return;

    try {
      setSendingAllWarga(true);

      let latestWarga = wargaList;
      try {
        const freshWarga = await firestoreService.getAll("wargaData");
        if (Array.isArray(freshWarga)) {
          latestWarga = freshWarga;
        }
      } catch (err) {
        console.error("Error fetching latest wargaData:", err);
      }

      const workingWargaList = [...latestWarga];
      const now = new Date();
      let sentCount = 0;
      let skippedCount = 0;

      for (const kk of sortedData) {
        const kkKey = String(kk.id_kk || resolveFirestoreDocId(kk) || "").trim();
        const namaKKUpper = toUpperNama(kk.nama_kepala_keluarga);
        const noKKClean = String(kk.nomor_kk || "").trim();

        const alreadyExists = workingWargaList.some(
          (w) =>
            (kkKey &&
              String(w.id_kk || "").trim() === kkKey &&
              toUpperNama(w.nama) === namaKKUpper) ||
            (kkKey && String(w.id_warga || "").trim() === `${kkKey}.01`) ||
            (noKKClean &&
              String(w.no_kk || "").trim() === noKKClean &&
              toUpperNama(w.nama) === namaKKUpper)
        );

        if (alreadyExists) {
          skippedCount += 1;
          continue;
        }

        const nextIdWarga = getNextIdWargaForKK(kkKey, workingWargaList);
        const newWargaPayload = {
          ...buildWargaPayloadFromKK({
            kkRecord: {
              ...kk,
              id_kk: kkKey,
              nama_kepala_keluarga: namaKKUpper,
              no_hp: normalizePhoneToPlus62(kk.no_hp),
            },
            wargaFields: {
              status_hubungan_keluarga: "Kepala Keluarga",
              status_perkawinan: "Kawin",
              status_domisili: "Tinggal",
              kewarganegaraan: "WNI",
              agama: "Islam",
              pendidikan_terakhir: kk.pendidikan_terakhir || "",
              jenis_kelamin: "Laki-laki",
            },
            now,
            customIdWarga: nextIdWarga,
          }),
          createdAt: now,
        };

        await firestoreService.add("wargaData", newWargaPayload);
        workingWargaList.push(newWargaPayload);
        sentCount += 1;

        const totalWargaForKK = workingWargaList.filter(
          (w) =>
            (kkKey && String(w.id_kk || "").trim() === kkKey) ||
            (noKKClean && String(w.no_kk || "").trim() === noKKClean)
        ).length;

        const kkDocId = resolveFirestoreDocId(kk);
        if (kkDocId) {
          await firestoreService.update("kkData", kkDocId, {
            jumlah_warga: Math.max(
              Number(kk.jumlah_warga || 0),
              totalWargaForKK
            ),
            updatedAt: now,
          });
        }
      }

      await Promise.all([loadWargaData(), loadKKData()]);

      await Swal.fire({
        title: "Selesai!",
        html: `<div class="text-sm space-y-1">
          <p>Berhasil dikirim ke Data Warga: <b>${sentCount}</b> data</p>
          <p>Sudah ada / dilewati: <b>${skippedCount}</b> data</p>
        </div>`,
        icon: "success",
      });
    } catch (error) {
      console.error("Error sending all KK to wargaData:", error);
      Swal.fire(
        "Error!",
        "Terjadi kesalahan saat mengirim data ke Data Warga.",
        "error"
      );
    } finally {
      setSendingAllWarga(false);
    }
  };

  const handleUppercaseAllKK = async () => {
    const targets = kkData.filter((kk) => {
      const current = String(kk.nama_kepala_keluarga || "");
      return current !== "" && current !== current.toUpperCase();
    });

    if (targets.length === 0) {
      Swal.fire({
        title: "Sudah Uppercase",
        text: "Seluruh nama kepala keluarga di Firebase sudah berformat huruf kapital semua.",
        icon: "info",
      });
      return;
    }

    const confirm = await Swal.fire({
      title: "Update Nama Kepala Keluarga?",
      text: `${targets.length} data KK akan diubah nama kepala keluarganya menjadi huruf kapital (UPPERCASE) di Firebase.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Ya, Update",
      cancelButtonText: "Batal",
      confirmButtonColor: "#7c3aed",
      cancelButtonColor: "#6b7280",
    });

    if (!confirm.isConfirmed) return;

    try {
      setLoading(true);
      const now = new Date();
      await Promise.all(
        targets
          .map((kk) => ({ docId: resolveFirestoreDocId(kk), kk }))
          .filter(({ docId }) => Boolean(docId))
          .map(({ docId }) =>
            firestoreService.update("kkData", docId, {
              nama_kepala_keluarga: toUpperNama(
                targets.find((item) => resolveFirestoreDocId(item) === docId)
                  ?.nama_kepala_keluarga
              ),
              updatedAt: now,
            })
          )
      );

      await loadKKData();
      Swal.fire({
        title: "Berhasil!",
        text: `${targets.length} nama kepala keluarga berhasil diubah menjadi UPPERCASE di Firebase.`,
        icon: "success",
      });
    } catch (error) {
      console.error("Error updating uppercase KK:", error);
      Swal.fire(
        "Error!",
        "Gagal mengupdate nama kepala keluarga ke Firebase.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBlockSelection = (block) => {
    setSelectedBlock(block);
    setFormData((prev) => ({
      ...prev,
      lokasi_hunian: block,
      alamat: "",
      no_rumah: "",
    }));
    setShowBlockDropdown(false);
    setBlockSearchTerm("");

    const blockHousing = housingData.filter((house) => house.blok === block);
    setAvailableAddresses(blockHousing);
  };

  const handleAddressSelection = (housing) => {
    const pemilikUpper = toUpperNama(housing.pemilik);
    setFormData((prev) => ({
      ...prev,
      alamat: housing.alamat,
      no_rumah: housing.nomor_rumah,
      nama_kepala_keluarga: pemilikUpper,
    }));
    setShowAddressDropdown(false);
    setAddressSearchTerm("");
    setNamaKepala(pemilikUpper);
  };

  const handleSave = async () => {
    try {
      if (kkError) {
        Swal.fire(
          "Error!",
          "Nomor KK sudah terpakai. Gunakan nomor lain.",
          "error"
        );
        return;
      }

      const isCreating = !editingKK;
      const trimmedPwd = String(formData.password || "");
      const trimmedRepeatPwd = String(formData.ulang_password || "");

      if (isCreating) {
        const levelLimitError = validateLevelAksesLimit(formData.level_akses);
        if (levelLimitError) {
          Swal.fire("Peringatan!", levelLimitError, "warning");
          return;
        }

        const passwordError = validatePasswordRules(trimmedPwd);
        if (passwordError) {
          Swal.fire("Password Tidak Valid!", passwordError, "warning");
          return;
        }

        if (trimmedPwd !== trimmedRepeatPwd) {
          Swal.fire(
            "Password Tidak Sama!",
            "Password dan Ulang Password harus sama.",
            "warning"
          );
          return;
        }
      } else if (canManageAccountLevelAndPassword) {
        const levelLimitError = validateLevelAksesLimit(formData.level_akses);
        if (levelLimitError) {
          Swal.fire("Peringatan!", levelLimitError, "warning");
          return;
        }

        if (trimmedPwd || trimmedRepeatPwd) {
          const passwordError = validatePasswordRules(trimmedPwd);
          if (passwordError) {
            Swal.fire("Password Tidak Valid!", passwordError, "warning");
            return;
          }

          if (trimmedPwd !== trimmedRepeatPwd) {
            Swal.fire(
              "Password Tidak Sama!",
              "Password dan Ulang Password harus sama.",
              "warning"
            );
            return;
          }
        }
      }

      const nikDigits = String(formData.nik || "").trim();
      if (nikDigits && nikDigits.length !== 16) {
        Swal.fire("Error!", "NIK harus 16 digit.", "warning");
        return;
      }

      setLoading(true);

      let imageData = formData.file_gambar;
      let kontrakImageData = formData.file_surat_kontrak;

      if (newImage instanceof File) {
        imageData = await compressImage(newImage, 800, 0.7);
      } else if (formData.file_gambar instanceof File) {
        imageData = await compressImage(formData.file_gambar, 800, 0.7);
      }

      if (newContractImage instanceof File) {
        kontrakImageData = await compressImage(newContractImage, 800, 0.7);
      } else if (formData.file_surat_kontrak instanceof File) {
        kontrakImageData = await compressImage(
          formData.file_surat_kontrak,
          800,
          0.7
        );
      }

      const finalNamaKepala = toUpperNama(
        namaKepala || formData.nama_kepala_keluarga
      );
      const normalizedHp = normalizePhoneToPlus62(formData.no_hp);

      const now = new Date();

      const rtVal = userData?.RT || userData?.rt || "";
      const rwVal = userData?.RW || userData?.rw || "";
      const kelurahanVal = userData?.Kelurahan || userData?.kelurahan || "";
      const kecamatanVal = userData?.kecamatan || "";
      const kabKotaVal = userData?.kabupaten_kota || "";
      const provinsiVal = userData?.Provinsi || userData?.provinsi || "";
      const negaraVal = userData?.Negara || userData?.negara || "";

      if (isCreating) {
        const newIdKK = `KK${Date.now()}`;
        const resolvedKategori = formData.kategori || "Tempat Tinggal";
        const newKKPayload = {
          nomor_kk: formData.nomor_kk,
          no_hp: normalizedHp,
          nama_kepala_keluarga: finalNamaKepala,
          pendidikan_terakhir: formData.pendidikan_terakhir || "",
          alamat: formData.alamat,
          blok_hunian: formData.lokasi_hunian,
          no_rumah: formData.no_rumah,
          status_kk: formData.status_kk,
          tanggal_terbit: formData.tanggal_terbit,
          tanggal_daftar_kk: formData.tanggal_daftar,
          tanggal_pindah: formData.tanggal_pindah || null,
          kategori: resolvedKategori,
          level_akses: formData.level_akses || "Warga",
          password: trimmedPwd,
          keterangan: formData.keterangan || "",
          file_gambar: imageData || null,
          file_surat_kontrak: kontrakImageData || null,
          id_client:
            state?.auth?.idClient ||
            userData?.id_client ||
            activeUser?.id_client ||
            "",
          rt: rtVal,
          rw: rwVal,
          kelurahan: kelurahanVal,
          kecamatan: kecamatanVal,
          kabupaten_kota: kabKotaVal,
          provinsi: provinsiVal,
          negara: negaraVal,
          id_kk: newIdKK,
          jumlah_warga: 1,
          createdAt: now,
          updatedAt: now,
        };

        const linkedUserDocId = await upsertUserFromKK({
          namaKepalaKeluarga: finalNamaKepala,
          kategori: resolvedKategori,
          levelAkses: formData.level_akses || "Warga",
          password: trimmedPwd,
          noHp: normalizedHp,
          kkRecord: newKKPayload,
          now,
          existingKKDoc: null,
          isCreate: true,
        });

        await firestoreService.add("kkData", {
          ...newKKPayload,
          user_doc_id: linkedUserDocId || null,
        });

        await createInitialWargaFromKK({
          kkRecord: newKKPayload,
          wargaFields: formData,
          now,
        });
      } else {
        const editingKKDocId = resolveFirestoreDocId(editingKK);
        if (!editingKKDocId) {
          throw new Error("ID dokumen KK tidak valid.");
        }

        const resolvedKategori = canManageAccountLevelAndPassword
          ? formData.kategori || editingKK.kategori || "Tempat Tinggal"
          : editingKK.kategori || "Tempat Tinggal";

        const resolvedLevelAkses = canManageAccountLevelAndPassword
          ? formData.level_akses || editingKK.level_akses || "Warga"
          : editingKK.level_akses || "Warga";

        const resolvedPassword =
          canManageAccountLevelAndPassword && trimmedPwd
            ? trimmedPwd
            : editingKK.password || "";

        const editPayload = {
          nomor_kk: formData.nomor_kk,
          no_hp: normalizedHp,
          nama_kepala_keluarga: finalNamaKepala,
          pendidikan_terakhir: formData.pendidikan_terakhir || "",
          alamat: formData.alamat,
          blok_hunian: formData.lokasi_hunian,
          no_rumah: formData.no_rumah,
          status_kk: formData.status_kk,
          tanggal_terbit: formData.tanggal_terbit,
          tanggal_daftar_kk: formData.tanggal_daftar,
          tanggal_pindah: formData.tanggal_pindah || null,
          kategori: resolvedKategori,
          level_akses: resolvedLevelAkses,
          password: resolvedPassword,
          keterangan: formData.keterangan || "",
          file_gambar: imageData || null,
          file_surat_kontrak: kontrakImageData || null,
          id_client:
            editingKK.id_client ||
            state?.auth?.idClient ||
            userData?.id_client ||
            activeUser?.id_client ||
            "",
          rt: editingKK.rt ?? rtVal,
          rw: editingKK.rw ?? rwVal,
          kelurahan: editingKK.kelurahan ?? kelurahanVal,
          kecamatan: editingKK.kecamatan ?? kecamatanVal,
          kabupaten_kota: editingKK.kabupaten_kota ?? kabKotaVal,
          provinsi: editingKK.provinsi ?? provinsiVal,
          negara: editingKK.negara ?? negaraVal,
          updatedAt: now,
        };

        let linkedUserDocId =
          resolveFirestoreDocId({ user_doc_id: editingKK.user_doc_id }) || null;
        if (canManageAccountLevelAndPassword) {
          linkedUserDocId = await upsertUserFromKK({
            namaKepalaKeluarga: finalNamaKepala,
            kategori: resolvedKategori,
            levelAkses: resolvedLevelAkses,
            password: trimmedPwd || undefined,
            noHp: normalizedHp,
            kkRecord: { ...editingKK, ...editPayload },
            now,
            existingKKDoc: editingKK,
            isCreate: false,
          });
        }

        await firestoreService.update("kkData", editingKKDocId, {
          ...editPayload,
          ...(linkedUserDocId ? { user_doc_id: linkedUserDocId } : {}),
        });

        await syncWargaOnEditKK({
          kkRecord: { ...editingKK, ...editPayload },
          wargaFields: formData,
          now,
        });
      }

      await Promise.all([loadKKData(), loadAllUsers(), loadWargaData()]);
      setShowAddModal(false);
      setShowEditModal(false);
      setEditingKK(null);
      setEditingWarga(null);
      resetForm();

      Swal.fire({
        title: "Berhasil!",
        text: isCreating
          ? "Data KK, data users, dan data warga berhasil ditambahkan."
          : canManageAccountLevelAndPassword
            ? "Data KK, data users, dan data warga berhasil diubah."
            : "Data KK dan data warga berhasil diubah.",
        icon: "success",
      });
    } catch (error) {
      console.error("[v0] Error saving KK:", error);
      Swal.fire("Error!", "Gagal menyimpan data KK ke Firebase.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (kk) => {
    const result = await Swal.fire({
      title: "Konfirmasi Hapus",
      text: `Apakah Anda yakin ingin menghapus data KK "${kk.nama_kepala_keluarga}"?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
    });

    if (result.isConfirmed) {
      try {
        const kkDocId = resolveFirestoreDocId(kk);
        if (!kkDocId) {
          throw new Error("ID dokumen KK tidak valid.");
        }
        setLoading(true);
        await firestoreService.delete("kkData", kkDocId);
        await loadKKData();
        Swal.fire("Berhasil!", "Data KK berhasil dihapus.", "success");
      } catch (error) {
        console.error("[v0] Error deleting KK:", error);
        Swal.fire("Error!", "Gagal menghapus data KK.", "error");
      } finally {
        setLoading(false);
      }
    }
  };

  const handleEdit = async (kk) => {
    const upperNama = toUpperNama(kk.nama_kepala_keluarga);
    setEditingKK(kk);
    setNamaKepala(upperNama);
    setNewImage(null);
    setNewContractImage(null);
    setShowPassword(false);
    setShowRepeatPassword(false);

    let latestWargaList = wargaList;
    try {
      const freshWarga = await firestoreService.getAll("wargaData");
      if (Array.isArray(freshWarga)) {
        latestWargaList = freshWarga;
        setWargaList(freshWarga);
      }
    } catch (err) {
      console.error("Gagal memuat ulang wargaData saat edit:", err);
    }

    let latestUsersList = usersList;
    if (canManageAccountLevelAndPassword) {
      try {
        const freshUsers = await firestoreService.getAll("users");
        if (Array.isArray(freshUsers)) {
          latestUsersList = freshUsers;
          setUsersList(freshUsers);
        }
      } catch (err) {
        console.error("Gagal memuat ulang users saat edit:", err);
      }
    }

    const matchedWarga =
      latestWargaList.find(
        (w) =>
          (kk.id_kk && w.id_kk === kk.id_kk) ||
          (kk.id_kk && w.id_warga === `${kk.id_kk}.01`) ||
          (kk.nomor_kk && w.no_kk === kk.nomor_kk)
      ) || null;

    const linkedDocId = String(kk.user_doc_id || kk.id_user || "").trim();
    const matchedUser =
      latestUsersList.find(
        (u) =>
          (linkedDocId && resolveFirestoreDocId(u) === linkedDocId) ||
          (kk.id_kk &&
            String(u.id_kk || "").trim() === String(kk.id_kk).trim()) ||
          (kk.nomor_kk &&
            String(u.no_kk || "").trim() === String(kk.nomor_kk).trim())
      ) || null;

    setEditingWarga(matchedWarga);

    const rawKategori =
      kk.kategori || matchedUser?.kategori || "Tempat Tinggal";
    const validKategori = KATEGORI_AKUN_OPTIONS.includes(rawKategori)
      ? rawKategori
      : "Tempat Tinggal";

    const baseForm = createInitialFormData();
    setFormData({
      ...baseForm,
      lokasi_hunian: kk.blok_hunian || "",
      alamat: kk.alamat || "",
      no_rumah: kk.no_rumah || "",
      status_kk: kk.status_kk || "",
      nama_kepala_keluarga: upperNama,
      nomor_kk: kk.nomor_kk || "",
      no_hp: normalizePhoneToPlus62(
        kk.no_hp || matchedWarga?.no_telepon || ""
      ),
      tanggal_terbit:
        kk.tanggal_terbit ||
        matchedWarga?.tanggal_terbit_kk ||
        formatDateISO(new Date()),
      tanggal_daftar:
        kk.tanggal_daftar_kk || matchedWarga?.tanggal_register || "",
      tanggal_pindah: kk.tanggal_pindah || "",
      kategori: validKategori,
      level_akses:
        kk.level_akses || matchedUser?.level_akun || matchedUser?.level || "Warga",
      password: "",
      ulang_password: "",
      keterangan: kk.keterangan || "",
      file_gambar: kk.file_gambar || "",
      file_surat_kontrak: kk.file_surat_kontrak || "",

      nik: matchedWarga?.nik || "",
      jenis_kelamin: matchedWarga?.jenis_kelamin || "Laki-laki",
      tempat_lahir: matchedWarga?.tempat_lahir || "",
      tanggal_lahir: matchedWarga?.tanggal_lahir || "",
      agama: matchedWarga?.agama || "Islam",
      pendidikan_terakhir:
        kk.pendidikan_terakhir || matchedWarga?.pendidikan_terakhir || "",
      pekerjaan: matchedWarga?.pekerjaan || "",
      kewarganegaraan: matchedWarga?.kewarganegaraan || "WNI",
      status_perkawinan: matchedWarga?.status_perkawinan || "Kawin",
      status_hubungan_keluarga:
        matchedWarga?.status_hubungan_keluarga ||
        matchedWarga?.hubungan_kk ||
        "Kepala Keluarga",
      hubungan_lainnya: matchedWarga?.hubungan_lainnya || "",
      status_domisili: matchedWarga?.status_domisili || "Tinggal",
      alamat_lain: matchedWarga?.alamat_lain || "",
    });

    setSelectedBlock(kk.blok_hunian || "");
    const blockHousing = housingData.filter(
      (house) => house.blok === (kk.blok_hunian || "")
    );
    setAvailableAddresses(blockHousing);
    setShowEditModal(true);
  };

  const handleDetail = (kk) => {
    setSelectedKK(kk);
    setShowDetailModal(true);
  };

  const resetForm = () => {
    setFormData(createInitialFormData());
    setEditingWarga(null);
    setNamaKepala("");
    setNewImage(null);
    setNewContractImage(null);
    setKkError("");
    setSelectedBlock("");
    setAvailableAddresses([]);
    setBlockSearchTerm("");
    setAddressSearchTerm("");
    setShowPassword(false);
    setShowRepeatPassword(false);
  };

  const matchesStatusFilter = (kk) => {
    const statusVal = String(kk.status_kk || "").trim().toLowerCase();
    if (statusFilter === "Tetap") {
      return statusVal === "tetap";
    }
    if (statusFilter === "Kontrak/Tidak tetap") {
      return (
        statusVal === "kontrak" ||
        statusVal === "tidak tetap" ||
        statusVal === "tidak_tetap" ||
        statusVal === "kontrak/tidak tetap"
      );
    }
    return true;
  };

  const filteredData = kkData.filter((kk) => {
    if (!matchesStatusFilter(kk)) return false;
    if (!searchTerm.trim()) return true;
    return Object.values(kk).some((value) =>
      value?.toString().toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const sortedData = [...filteredData].sort((a, b) => {
    const blokA = String(a.blok_hunian || "").trim();
    const blokB = String(b.blok_hunian || "").trim();
    const blokCmp = blokA.localeCompare(blokB, "id", {
      numeric: true,
      sensitivity: "base",
    });
    if (blokCmp !== 0) return blokCmp;

    const noRumahA = String(a.no_rumah || "").trim();
    const noRumahB = String(b.no_rumah || "").trim();
    const noRumahCmp = noRumahA.localeCompare(noRumahB, "id", {
      numeric: true,
      sensitivity: "base",
    });
    if (noRumahCmp !== 0) return noRumahCmp;

    if (sortConfig.key) {
      const aValue = a[sortConfig.key] || "";
      const bValue = b[sortConfig.key] || "";
      const cmp = aValue
        .toString()
        .localeCompare(bValue.toString(), "id", { numeric: true });
      return sortConfig.direction === "asc" ? cmp : -cmp;
    }

    return String(a.nama_kepala_keluarga || "").localeCompare(
      String(b.nama_kepala_keluarga || ""),
      "id"
    );
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, itemsPerPage]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedData = sortedData.slice(startIndex, startIndex + itemsPerPage);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const totalTerdaftar = sortedData.length;
  const totalTetap = sortedData.filter(
    (kk) => String(kk.status_kk || "").trim().toLowerCase() === "tetap"
  ).length;
  const totalTidakTetap = sortedData.filter((kk) => {
    const s = String(kk.status_kk || "").trim().toLowerCase();
    return s === "kontrak" || s === "tidak tetap" || s === "tidak_tetap";
  }).length;

  const getReportMeta = () => {
    const now = new Date();
    const dateStr = now.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
    const timeStr = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const rt = sortedData[0]?.rt || userData?.RT || userData?.rt || "-";
    const rw = sortedData[0]?.rw || userData?.RW || userData?.rw || "-";
    const kelurahan = (
      sortedData[0]?.kelurahan ||
      userData?.Kelurahan ||
      userData?.kelurahan ||
      "-"
    ).toUpperCase();
    const kabKota = (
      sortedData[0]?.kabupaten_kota ||
      userData?.kabupaten_kota ||
      "-"
    ).toUpperCase();
    const namaUser =
      activeUser?.nama ||
      activeUser?.nama_pemilik_akun ||
      activeUser?.username ||
      userData?.nama ||
      "Pengguna";

    return {
      dateStr,
      timeStr,
      rt,
      rw,
      kelurahan,
      kabKota,
      namaUser,
    };
  };

  const handleDownloadExcel = () => {
    const meta = getReportMeta();

    const rows = [
      [`DATA KEPALA KELUARGA (KK) RT ${meta.rt} RW ${meta.rw}`],
      [`KELURAHAN ${meta.kelurahan} KAB./KOTA ${meta.kabKota}`],
      [`Filter Status KK: ${statusFilter}`],
      [],
      [
        "No",
        "Nama Kepala Keluarga",
        "Nomor KK",
        "Pendidikan Terakhir",
        "Alamat",
        "Nomor HP",
        "Status Penduduk",
        "Keterangan",
      ],
      ...sortedData.map((kk, idx) => [
        idx + 1,
        kk.nama_kepala_keluarga || "-",
        kk.nomor_kk || "-",
        kk.pendidikan_terakhir || "-",
        formatAlamatLengkap(kk),
        kk.no_hp || "-",
        kk.status_kk || "-",
        kk.keterangan || "",
      ]),
      [],
      ["Jumlah KK terdaftar", totalTerdaftar],
      ["Jumlah KK Tetap", totalTetap],
      ["Jumlah KK Tidak Tetap/Kontrak", totalTidakTetap],
      [],
      [
        `Dicetak dari Sistem Informasi RT-Ku (SIRTU) pada ${meta.dateStr} Jam ${meta.timeStr} oleh ${meta.namaUser}`,
      ],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet["!cols"] = [
      { wch: 6 },
      { wch: 24 },
      { wch: 22 },
      { wch: 20 },
      { wch: 36 },
      { wch: 18 },
      { wch: 18 },
      { wch: 24 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Data KK");
    XLSX.writeFile(
      workbook,
      `Data_KK_RT${meta.rt}_RW${meta.rw}_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`
    );
  };

  const handleDownloadPDF = () => {
    const meta = getReportMeta();
    const docPdf = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    docPdf.setFontSize(13);
    docPdf.setFont("helvetica", "bold");
    docPdf.text(
      `DATA KEPALA KELUARGA (KK) RT ${meta.rt} RW ${meta.rw}`,
      148.5,
      14,
      { align: "center" }
    );

    docPdf.setFontSize(11);
    docPdf.text(
      `KELURAHAN ${meta.kelurahan} KAB./KOTA ${meta.kabKota}`,
      148.5,
      20,
      { align: "center" }
    );

    docPdf.setFontSize(9);
    docPdf.setFont("helvetica", "normal");
    docPdf.text(`Status KK: ${statusFilter}`, 14, 27);

    const tableBody = sortedData.map((kk, idx) => [
      idx + 1,
      kk.nama_kepala_keluarga || "-",
      kk.nomor_kk || "-",
      kk.pendidikan_terakhir || "-",
      formatAlamatLengkap(kk),
      kk.no_hp || "-",
      kk.status_kk || "-",
      kk.keterangan || "-",
    ]);

    autoTable(docPdf, {
      startY: 30,
      head: [
        [
          "No",
          "Nama Kepala Keluarga",
          "Nomor KK",
          "Pendidikan",
          "Alamat",
          "Nomor HP",
          "Status Penduduk",
          "Keterangan",
        ],
      ],
      body: tableBody,
      styles: { fontSize: 8.5, cellPadding: 2 },
      headStyles: { fillColor: [30, 64, 175], textColor: 255 },
      columnStyles: {
        0: { cellWidth: 10, halign: "center" },
        1: { cellWidth: 40 },
        2: { cellWidth: 34 },
        3: { cellWidth: 24 },
        4: { cellWidth: 60 },
        5: { cellWidth: 28 },
        6: { cellWidth: 26 },
        7: { cellWidth: 34 },
      },
    });

    const finalY = (docPdf.lastAutoTable?.finalY || 40) + 8;
    docPdf.setFontSize(9);
    docPdf.setFont("helvetica", "bold");
    docPdf.text(`Jumlah KK terdaftar              : ${totalTerdaftar}`, 14, finalY);
    docPdf.text(`Jumlah KK Tetap                  : ${totalTetap}`, 14, finalY + 5);
    docPdf.text(
      `Jumlah KK Tidak Tetap/Kontrak : ${totalTidakTetap}`,
      14,
      finalY + 10
    );

    docPdf.setFont("helvetica", "italic");
    docPdf.setFontSize(8.5);
    docPdf.text(
      `Dicetak dari Sistem Informasi RT-Ku (SIRTU) pada ${meta.dateStr} Jam ${meta.timeStr} oleh ${meta.namaUser}`,
      14,
      finalY + 18
    );

    docPdf.save(
      `Data_KK_RT${meta.rt}_RW${meta.rw}_${new Date()
        .toISOString()
        .slice(0, 10)}.pdf`
    );
  };

  const filteredBlocks = [...new Set(housingData.map((house) => house.blok))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "id", { numeric: true }))
    .filter((block) =>
      block.toLowerCase().includes(blockSearchTerm.toLowerCase())
    );

  const filteredAddresses = availableAddresses.filter(
    (house) =>
      (house.alamat || "")
        .toLowerCase()
        .includes(addressSearchTerm.toLowerCase()) ||
      (house.nomor_rumah || "")
        .toLowerCase()
        .includes(addressSearchTerm.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      const blockDropdown = document.querySelector(".block-dropdown-container");
      if (blockDropdown && !blockDropdown.contains(event.target)) {
        setShowBlockDropdown(false);
      }
      const addressDropdown = document.querySelector(
        ".address-dropdown-container"
      );
      if (addressDropdown && !addressDropdown.contains(event.target)) {
        setShowAddressDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const renderWargaExtraFields = () => (
    <>
      <div className="md:col-span-2 pt-2 border-t border-gray-200">
        <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wide">
          Data Warga (Kepala Keluarga)
        </h3>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          NIK (16 digit)
        </label>
        <input
          type="text"
          maxLength={16}
          value={formData.nik}
          onChange={(e) =>
            setFormData({
              ...formData,
              nik: e.target.value.replace(/\D/g, "").slice(0, 16),
            })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          placeholder="16 digit NIK"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Jenis Kelamin
        </label>
        <select
          value={formData.jenis_kelamin}
          onChange={(e) =>
            setFormData({ ...formData, jenis_kelamin: e.target.value })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="Laki-laki">Laki-laki</option>
          <option value="Perempuan">Perempuan</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Tempat Lahir
        </label>
        <input
          type="text"
          value={formData.tempat_lahir}
          onChange={(e) =>
            setFormData({ ...formData, tempat_lahir: e.target.value })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          placeholder="Kota/Kabupaten lahir"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Tanggal Lahir
        </label>
        <input
          type="date"
          value={formData.tanggal_lahir}
          onChange={(e) =>
            setFormData({ ...formData, tanggal_lahir: e.target.value })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Agama
        </label>
        <select
          value={formData.agama}
          onChange={(e) => setFormData({ ...formData, agama: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
        >
          {AGAMA_OPTIONS.map((ag) => (
            <option key={ag} value={ag}>
              {ag}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Pendidikan Terakhir
        </label>
        <select
          value={formData.pendidikan_terakhir}
          onChange={(e) =>
            setFormData({ ...formData, pendidikan_terakhir: e.target.value })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="">Pilih Pendidikan Terakhir</option>
          {formData.pendidikan_terakhir &&
            !PENDIDIKAN_TERAKHIR_OPTIONS.includes(
              formData.pendidikan_terakhir
            ) && (
              <option value={formData.pendidikan_terakhir}>
                {formData.pendidikan_terakhir}
              </option>
            )}
          {PENDIDIKAN_TERAKHIR_OPTIONS.map((edu) => (
            <option key={edu} value={edu}>
              {edu}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Pekerjaan
        </label>
        {pekerjaanData.length > 0 ? (
          <select
            value={formData.pekerjaan}
            onChange={(e) =>
              setFormData({ ...formData, pekerjaan: e.target.value })
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">Pilih Pekerjaan</option>
            {pekerjaanData.map((job) => (
              <option key={job.id} value={job.nama_pekerjaan}>
                {job.nama_pekerjaan}
              </option>
            ))}
          </select>
        ) : (
          <input
            type="text"
            value={formData.pekerjaan}
            onChange={(e) =>
              setFormData({ ...formData, pekerjaan: e.target.value })
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="Masukkan pekerjaan"
          />
        )}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Kewarganegaraan
        </label>
        <select
          value={formData.kewarganegaraan}
          onChange={(e) =>
            setFormData({ ...formData, kewarganegaraan: e.target.value })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="WNI">WNI</option>
          <option value="WNA">WNA</option>
        </select>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Status Perkawinan
        </label>
        <select
          value={formData.status_perkawinan}
          onChange={(e) =>
            setFormData({ ...formData, status_perkawinan: e.target.value })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="Belum Kawin">Belum Kawin</option>
          <option value="Kawin">Kawin</option>
          <option value="Janda">Janda</option>
          <option value="Duda">Duda</option>
        </select>
      </div>

      {formData.status_kk === "Tetap" && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Status Hubungan dalam Keluarga
          </label>
          <select
            value={formData.status_hubungan_keluarga}
            onChange={(e) =>
              setFormData({
                ...formData,
                status_hubungan_keluarga: e.target.value,
                hubungan_lainnya:
                  e.target.value !== "Lainnya" ? "" : formData.hubungan_lainnya,
              })
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="Kepala Keluarga">Kepala Keluarga</option>
            <option value="Suami">Suami</option>
            <option value="Istri">Istri</option>
            <option value="Anak">Anak</option>
            <option value="Orang Tua">Orang Tua</option>
            <option value="Lainnya">Lainnya</option>
          </select>
        </div>
      )}

      {formData.status_kk === "Tetap" &&
        formData.status_hubungan_keluarga === "Lainnya" && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Hubungan dengan Kepala Keluarga
            </label>
            <select
              value={formData.hubungan_lainnya}
              onChange={(e) =>
                setFormData({ ...formData, hubungan_lainnya: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="">Pilih</option>
              <option value="Saudara">Saudara</option>
              <option value="Teman">Teman</option>
              <option value="Pegawai ART">Pegawai ART</option>
            </select>
          </div>
        )}

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Status Domisili
        </label>
        <select
          value={formData.status_domisili}
          onChange={(e) =>
            setFormData({
              ...formData,
              status_domisili: e.target.value,
              alamat_lain:
                e.target.value === "Tinggal" ? "" : formData.alamat_lain,
            })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
        >
          <option value="Tinggal">Sesuai Alamat</option>
          <option value="Meninggal">Meninggal</option>
          <option value="Tinggal diluar kota/wilayah lain">
            Tinggal di luar kota/wilayah lain
          </option>
          <option value="Tinggal diluar negeri">Tinggal di luar negeri</option>
        </select>
      </div>

      {formData.status_domisili !== "Tinggal" && (
        <div className="md:col-span-2">
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Alamat Selama Tinggal di Lokasi Lain / Keterangan Lain
          </label>
          <textarea
            value={formData.alamat_lain}
            onChange={(e) =>
              setFormData({ ...formData, alamat_lain: e.target.value })
            }
            rows={2}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}
    </>
  );

  const renderUserFields = ({ isEdit = false } = {}) => {
    if (isEdit && !canManageAccountLevelAndPassword) {
      return null;
    }

    return (
      <>
        <div className="md:col-span-2 pt-2 border-t border-gray-200">
          <h3 className="text-sm font-bold text-gray-800 uppercase tracking-wide">
            Akun User
          </h3>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Kategori
          </label>
          <select
            value={formData.kategori || "Tempat Tinggal"}
            onChange={(e) =>
              setFormData({ ...formData, kategori: e.target.value })
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
          >
            {KATEGORI_AKUN_OPTIONS.map((kat) => (
              <option key={kat} value={kat}>
                {kat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Level User
          </label>
          <select
            value={formData.level_akses || "Warga"}
            onChange={(e) =>
              setFormData({ ...formData, level_akses: e.target.value })
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
          >
            {LEVEL_AKSES_OPTIONS.map((lvl) => (
              <option key={lvl} value={lvl}>
                {lvl}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Password {isEdit ? "(Kosongkan jika tidak diubah)" : ""}
          </label>
          <div className="relative">
            <input
              required={!isEdit}
              type={showPassword ? "text" : "password"}
              maxLength={15}
              value={formData.password}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  password: e.target.value.slice(0, 15),
                })
              }
              className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="Maks. 15 karakter (Aa1!)"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              title={showPassword ? "Sembunyikan password" : "Lihat password"}
              aria-label={showPassword ? "Sembunyikan password" : "Lihat password"}
            >
              {showPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Ulang Password {isEdit ? "(Kosongkan jika tidak diubah)" : ""}
          </label>
          <div className="relative">
            <input
              required={!isEdit}
              type={showRepeatPassword ? "text" : "password"}
              maxLength={15}
              value={formData.ulang_password}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  ulang_password: e.target.value.slice(0, 15),
                })
              }
              className="w-full px-3 py-2 pr-10 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              placeholder="Ulangi password"
            />
            <button
              type="button"
              onClick={() => setShowRepeatPassword((prev) => !prev)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
              title={
                showRepeatPassword ? "Sembunyikan password" : "Lihat password"
              }
              aria-label={
                showRepeatPassword ? "Sembunyikan password" : "Lihat password"
              }
            >
              {showRepeatPassword ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>
          <p className="mt-1 text-xs text-gray-600">
            (PASSWORD maksimal 15 karakter yang mengandung huruf besar, huruf kecil
            angka dan tanda baca)
          </p>
        </div>

        <div className="md:col-span-2 bg-amber-50 border border-amber-300 rounded-lg p-3 text-xs text-amber-900">
          <p className="font-bold tracking-wider mb-1">W A R N I N G :</p>
          <p>
            Level Ketua RT dan Ketua PKK dalam 1 klient tidak boleh lebih dari 1.
          </p>
          <p>
            Level Sekretaris dan Bendahara dalam klient tidak boleh lebih dari 2.
          </p>
          <p>Level Warga : unliminited</p>
        </div>
      </>
    );
  };

  const renderCoreAndWargaFormFields = () => (
    <>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Nomor KK
        </label>
        <input
          required
          type="text"
          value={formData.nomor_kk}
          onChange={(e) => {
            const value = e.target.value;
            setFormData({ ...formData, nomor_kk: value });

            const editingDocId = resolveFirestoreDocId(editingKK);
            const isDuplicate = kkData.some(
              (kk) =>
                kk.nomor_kk === value &&
                (!editingKK || resolveFirestoreDocId(kk) !== editingDocId)
            );

            setKkError(isDuplicate ? "Nomor KK sudah terpakai" : "");
          }}
          className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
            kkError ? "border-red-500" : "border-gray-300"
          }`}
        />
        {kkError && <p className="mt-1 text-sm text-red-600">{kkError}</p>}
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          No. WhatsApp / HP
        </label>
        <input
          type="text"
          placeholder="Contoh: 081234567890 (+62)"
          value={formData.no_hp}
          onChange={(e) => setFormData({ ...formData, no_hp: e.target.value })}
          onBlur={(e) =>
            setFormData((prev) => ({
              ...prev,
              no_hp: normalizePhoneToPlus62(e.target.value),
            }))
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Tanggal Terbit KK
        </label>
        <input
          required
          type="date"
          value={formData.tanggal_terbit}
          onChange={(e) =>
            setFormData({
              ...formData,
              tanggal_terbit: e.target.value,
            })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="relative block-dropdown-container">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Blok Hunian
        </label>
        <div className="relative">
          <input
            required
            type="text"
            value={blockSearchTerm || selectedBlock}
            onChange={(e) => {
              setBlockSearchTerm(e.target.value);
              setShowBlockDropdown(true);
            }}
            onFocus={() => setShowBlockDropdown(true)}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
            placeholder="Pilih atau cari blok hunian..."
          />
          <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />

          {showBlockDropdown && (
            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
              {filteredBlocks.length > 0 ? (
                filteredBlocks.map((block) => (
                  <button
                    key={block}
                    type="button"
                    onClick={() => handleBlockSelection(block)}
                    className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100"
                  >
                    {block}
                  </button>
                ))
              ) : (
                <div className="px-3 py-2 text-gray-500">
                  Tidak ada blok ditemukan
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="relative address-dropdown-container">
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Alamat & No Rumah
        </label>
        <div className="relative">
          <input
            required
            type="text"
            value={
              addressSearchTerm ||
              (formData.alamat
                ? `${formData.alamat} No. ${formData.no_rumah}`
                : "")
            }
            onChange={(e) => {
              setAddressSearchTerm(e.target.value);
              setShowAddressDropdown(true);
            }}
            onFocus={() => selectedBlock && setShowAddressDropdown(true)}
            disabled={!selectedBlock}
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
            placeholder={
              selectedBlock
                ? "Pilih alamat dan nomor rumah..."
                : "Pilih blok terlebih dahulu"
            }
          />
          <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />

          {showAddressDropdown && selectedBlock && (
            <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
              {filteredAddresses.length > 0 ? (
                filteredAddresses.map((housing) => (
                  <button
                    key={`${housing.blok}-${housing.nomor_rumah}`}
                    type="button"
                    onClick={() => handleAddressSelection(housing)}
                    className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100"
                  >
                    <div className="font-medium">
                      {housing.alamat} No. {housing.nomor_rumah}
                    </div>
                    <div className="text-sm text-gray-500">
                      Status: {housing.status_hunian} | Pemilik:{" "}
                      {housing.pemilik}
                    </div>
                  </button>
                ))
              ) : (
                <div className="px-3 py-2 text-gray-500">
                  Tidak ada alamat tersedia untuk blok ini
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          RT
        </label>
        <input
          type="text"
          value={userData?.RT || userData?.rt || ""}
          readOnly
          className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          RW
        </label>
        <input
          type="text"
          value={userData?.RW || userData?.rw || ""}
          readOnly
          className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Kelurahan
        </label>
        <input
          type="text"
          value={userData?.Kelurahan || userData?.kelurahan || ""}
          readOnly
          className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Kecamatan
        </label>
        <input
          type="text"
          value={userData?.kecamatan || ""}
          readOnly
          className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Kabupaten/Kota
        </label>
        <input
          type="text"
          value={userData?.kabupaten_kota || ""}
          readOnly
          className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Provinsi
        </label>
        <input
          type="text"
          value={userData?.Provinsi || userData?.provinsi || ""}
          readOnly
          className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Negara
        </label>
        <input
          type="text"
          value={userData?.Negara || userData?.negara || ""}
          readOnly
          className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Nama Kepala Keluarga
        </label>
        <input
          required
          type="text"
          value={namaKepala}
          onChange={(e) => {
            const upperVal = toUpperNama(e.target.value);
            setNamaKepala(upperVal);
            setFormData((prev) => ({
              ...prev,
              nama_kepala_keluarga: upperVal,
            }));
          }}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 placeholder:normal-case"
          placeholder="Masukkan nama kepala keluarga"
        />
      </div>

      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Status KK
        </label>
        <select
          value={formData.status_kk}
          onChange={(e) => setFormData({ ...formData, status_kk: e.target.value })}
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        >
          <option value="">Pilih Status</option>
          <option value="Tetap">Tetap</option>
          <option value="Kontrak">Kontrak/Tidak tetap</option>
        </select>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Tanggal Mulai Tinggal
        </label>
        <input
          required
          type="date"
          value={formData.tanggal_daftar}
          onChange={(e) =>
            setFormData({
              ...formData,
              tanggal_daftar: e.target.value,
            })
          }
          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
        />
      </div>
      {formData.status_kk === "Kontrak" && (
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Tanggal Akhir Tinggal
          </label>
          <input
            type="date"
            value={formData.tanggal_pindah}
            onChange={(e) =>
              setFormData({
                ...formData,
                tanggal_pindah: e.target.value,
              })
            }
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
          />
        </div>
      )}

      {renderWargaExtraFields()}
    </>
  );

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Data Kartu Keluarga (KK)
              </h1>
              <p className="text-gray-600 mt-1">
                Kelola data kartu keluarga warga RT (diurutkan berdasarkan Blok &
                No. Rumah)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {/* <button
                type="button"
                onClick={handleSendAllToWarga}
                disabled={sendingAllWarga || loading || sortedData.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 disabled:opacity-50"
              >
                <SendHorizonal className="w-4 h-4" />
                {sendingAllWarga ? "Mengirim..." : "Kirim ke Data Warga"}
              </button> */}
              <button
                type="button"
                onClick={handleUppercaseAllKK}
                disabled={loading || kkData.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 disabled:opacity-50"
              >
                <CaseUpper className="w-4 h-4" />
                Uppercase Nama KK
              </button>
              <button
                type="button"
                onClick={handleDownloadExcel}
                disabled={loading || sortedData.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Download Excel
              </button>
              <button
                type="button"
                onClick={handleDownloadPDF}
                disabled={loading || sortedData.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-lg hover:bg-rose-700 disabled:opacity-50"
              >
                <FileText className="w-4 h-4" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowAddModal(true);
                }}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" />
                Tambah KK
              </button>
            </div>
          </div>
        </div>

        {/* Search and Filter */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Cari berdasarkan nama, nomor KK, blok, no. rumah, alamat, no. WhatsApp..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
                title="Filter Status KK"
              >
                <option value="Keseluruhan">Status KK: Keseluruhan</option>
                <option value="Tetap">Tetap</option>
                <option value="Kontrak/Tidak tetap">Kontrak/Tidak tetap</option>
              </select>

              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value={10}>10 per halaman</option>
                <option value={25}>25 per halaman</option>
                <option value={50}>50 per halaman</option>
              </select>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-2 text-gray-600">Memuat data...</span>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => handleSort("blok_hunian")}
                          className="flex items-center gap-1 hover:text-gray-700"
                        >
                          Blok
                          {sortConfig.key === "blok_hunian" &&
                            (sortConfig.direction === "asc" ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            ))}
                        </button>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => handleSort("no_rumah")}
                          className="flex items-center gap-1 hover:text-gray-700"
                        >
                          No. Rumah
                          {sortConfig.key === "no_rumah" &&
                            (sortConfig.direction === "asc" ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            ))}
                        </button>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => handleSort("nomor_kk")}
                          className="flex items-center gap-1 hover:text-gray-700"
                        >
                          Nomor KK
                          {sortConfig.key === "nomor_kk" &&
                            (sortConfig.direction === "asc" ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            ))}
                        </button>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => handleSort("nama_kepala_keluarga")}
                          className="flex items-center gap-1 hover:text-gray-700"
                        >
                          Kepala Keluarga
                          {sortConfig.key === "nama_kepala_keluarga" &&
                            (sortConfig.direction === "asc" ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            ))}
                        </button>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        No. WhatsApp
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Alamat
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Jumlah Warga
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Gambar
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {paginatedData.map((kk, index) => (
                      <motion.tr
                        key={resolveFirestoreDocId(kk) || `${kk.nomor_kk}-${index}`}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.03 }}
                        className="hover:bg-gray-50"
                      >
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {kk.blok_hunian || "-"}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {kk.no_rumah || "-"}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {kk.nomor_kk}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {kk.nama_kepala_keluarga}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {kk.no_hp ? (
                            <a
                              href={`https://wa.me/${normalizePhoneToPlus62(
                                kk.no_hp
                              ).replace(/\D/g, "")}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-green-600 hover:underline font-medium"
                            >
                              {normalizePhoneToPlus62(kk.no_hp)}
                            </a>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {kk.alamat}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              kk.status_kk === "Tetap"
                                ? "bg-green-100 text-green-800"
                                : "bg-yellow-100 text-yellow-800"
                            }`}
                          >
                            {kk.status_kk}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {kk.jumlah_warga || 0}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <div className="flex gap-2">
                            {kk.file_gambar ? (
                              <img
                                src={kk.file_gambar}
                                alt="Gambar KK"
                                className="h-10 w-10 object-cover rounded cursor-pointer border"
                                onClick={() =>
                                  Swal.fire({
                                    imageUrl: kk.file_gambar,
                                    imageAlt: "Gambar KK",
                                    showConfirmButton: false,
                                    showCloseButton: true,
                                  })
                                }
                              />
                            ) : null}
                            {kk.file_surat_kontrak ? (
                              <img
                                src={kk.file_surat_kontrak}
                                alt="Surat Kontrak"
                                className="h-10 w-10 object-cover rounded cursor-pointer border"
                                onClick={() =>
                                  Swal.fire({
                                    imageUrl: kk.file_surat_kontrak,
                                    imageAlt: "Surat Kontrak",
                                    showConfirmButton: false,
                                    showCloseButton: true,
                                  })
                                }
                              />
                            ) : null}
                            {!kk.file_gambar && !kk.file_surat_kontrak && "-"}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDetail(kk)}
                              className="text-blue-600 hover:text-blue-900"
                              title="Lihat Detail"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEdit(kk)}
                              className="text-green-600 hover:text-green-900"
                              title="Edit"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(kk)}
                              className="text-red-600 hover:text-red-900"
                              title="Hapus"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                  <div className="flex-1 flex justify-between sm:hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage(Math.max(1, currentPage - 1))
                      }
                      disabled={currentPage === 1}
                      className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage(Math.min(totalPages, currentPage + 1))
                      }
                      disabled={currentPage === totalPages}
                      className="ml-3 relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                    >
                      Next
                    </button>
                  </div>
                  <div className="hidden sm:flex-1 sm:flex sm:items-center sm:justify-between">
                    <div>
                      <p className="text-sm text-gray-700">
                        Menampilkan{" "}
                        <span className="font-medium">{startIndex + 1}</span>{" "}
                        sampai{" "}
                        <span className="font-medium">
                          {Math.min(
                            startIndex + itemsPerPage,
                            sortedData.length
                          )}
                        </span>{" "}
                        dari{" "}
                        <span className="font-medium">{sortedData.length}</span>{" "}
                        hasil
                      </p>
                    </div>
                    <div>
                      <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentPage(Math.max(1, currentPage - 1))
                          }
                          disabled={currentPage === 1}
                          className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </button>
                        {Array.from(
                          { length: totalPages },
                          (_, i) => i + 1
                        ).map((page) => (
                          <button
                            key={page}
                            type="button"
                            onClick={() => setCurrentPage(page)}
                            className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                              page === currentPage
                                ? "z-10 bg-blue-50 border-blue-500 text-blue-600"
                                : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
                            }`}
                          >
                            {page}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentPage(
                              Math.min(totalPages, currentPage + 1)
                            )
                          }
                          disabled={currentPage === totalPages}
                          className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                        >
                          <ChevronRight className="h-5 w-5" />
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  Tambah Data KK
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    resetForm();
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {renderCoreAndWargaFormFields()}
                {renderUserFields({ isEdit: false })}

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Keterangan
                  </label>
                  <textarea
                    value={formData.keterangan}
                    onChange={(e) =>
                      setFormData({ ...formData, keterangan: e.target.value })
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Masukkan keterangan (opsional)"
                  />
                </div>
              </div>

              <div className="md:col-span-2 mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Upload File Kartu Keluarga dalam format JPG Ukuran maks.300KB
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setFormData({ ...formData, file_gambar: e.target.files[0] })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
                {formData.file_gambar && (
                  <img
                    src={
                      typeof formData.file_gambar === "string"
                        ? formData.file_gambar
                        : URL.createObjectURL(formData.file_gambar)
                    }
                    alt="Preview"
                    className="mt-2 max-h-32 rounded border"
                  />
                )}
              </div>

              {formData.status_kk === "Kontrak" && (
                <div className="md:col-span-2 mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Upload Surat Kontrak dalam format JPG Ukuran maks.300KB
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        file_surat_kontrak: e.target.files[0],
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  {formData.file_surat_kontrak && (
                    <img
                      src={
                        typeof formData.file_surat_kontrak === "string"
                          ? formData.file_surat_kontrak
                          : URL.createObjectURL(formData.file_surat_kontrak)
                      }
                      alt="Preview Surat Kontrak"
                      className="mt-2 max-h-32 rounded border"
                    />
                  )}
                </div>
              )}

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={loading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {loading ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  Edit Data KK
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingKK(null);
                    resetForm();
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {renderCoreAndWargaFormFields()}
                {renderUserFields({ isEdit: true })}

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Keterangan
                  </label>
                  <textarea
                    value={formData.keterangan}
                    onChange={(e) =>
                      setFormData({ ...formData, keterangan: e.target.value })
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Masukkan keterangan (opsional)"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Ganti Gambar Kartu Keluarga maks. 300KB
                  </label>
                  {formData.file_gambar && !newImage && (
                    <div className="mb-2">
                      <img
                        src={formData.file_gambar}
                        alt="Gambar Lama"
                        className="w-32 h-32 object-cover rounded-lg border"
                      />
                    </div>
                  )}
                  {newImage && (
                    <div className="mb-2">
                      <img
                        src={URL.createObjectURL(newImage)}
                        alt="Preview Gambar Baru"
                        className="w-32 h-32 object-cover rounded-lg border"
                      />
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setNewImage(e.target.files[0])}
                  />
                </div>

                {formData.status_kk === "Kontrak" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Ganti Gambar Surat Kontrak maks. 300KB
                    </label>
                    {formData.file_surat_kontrak && !newContractImage && (
                      <div className="mb-2">
                        <img
                          src={
                            typeof formData.file_surat_kontrak === "string"
                              ? formData.file_surat_kontrak
                              : URL.createObjectURL(formData.file_surat_kontrak)
                          }
                          alt="Surat Kontrak Lama"
                          className="w-32 h-32 object-cover rounded-lg border"
                        />
                      </div>
                    )}
                    {newContractImage && (
                      <div className="mb-2">
                        <img
                          src={URL.createObjectURL(newContractImage)}
                          alt="Preview Surat Kontrak Baru"
                          className="w-32 h-32 object-cover rounded-lg border"
                        />
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setNewContractImage(e.target.files[0])}
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingKK(null);
                    resetForm();
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={loading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {loading ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedKK && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  Detail Data KK
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowDetailModal(false);
                    setSelectedKK(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nomor KK
                  </label>
                  <p className="text-gray-900">{selectedKK.nomor_kk}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    No. WhatsApp / HP
                  </label>
                  <p className="text-gray-900 font-medium text-green-600">
                    {selectedKK.no_hp || "-"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal terbit KK
                  </label>
                  <p className="text-gray-900">{selectedKK.tanggal_terbit}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nama Kepala Keluarga
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.nama_kepala_keluarga}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Pendidikan Terakhir
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.pendidikan_terakhir || "-"}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Alamat
                  </label>
                  <p className="text-gray-900">{selectedKK.alamat}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Blok Hunian
                  </label>
                  <p className="text-gray-900">{selectedKK.blok_hunian}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    No Rumah
                  </label>
                  <p className="text-gray-900">{selectedKK.no_rumah}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    RT / RW
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.rt || "-"} / {selectedKK.rw || "-"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kelurahan
                  </label>
                  <p className="text-gray-900">{selectedKK.kelurahan || "-"}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kecamatan
                  </label>
                  <p className="text-gray-900">{selectedKK.kecamatan || "-"}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kabupaten/Kota
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.kabupaten_kota || "-"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Provinsi
                  </label>
                  <p className="text-gray-900">{selectedKK.provinsi || "-"}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Negara
                  </label>
                  <p className="text-gray-900">{selectedKK.negara || "-"}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status KK
                  </label>
                  <span
                    className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      selectedKK.status_kk === "Tetap"
                        ? "bg-green-100 text-green-800"
                        : "bg-yellow-100 text-yellow-800"
                    }`}
                  >
                    {selectedKK.status_kk}
                  </span>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kategori
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.kategori || "Tempat Tinggal"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Level Akses
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.level_akses || "Warga"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Jumlah Warga
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.jumlah_warga || 0}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal Daftar
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.tanggal_daftar_kk}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal Pindah
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.tanggal_pindah || "-"}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Keterangan
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.keterangan || "-"}
                  </p>
                </div>
                {selectedKK.file_gambar && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Gambar Kartu Keluarga
                    </label>
                    <img
                      src={selectedKK.file_gambar}
                      alt="Gambar KK"
                      className="mt-2 max-h-64 rounded border"
                    />
                  </div>
                )}
                {selectedKK.file_surat_kontrak && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Gambar Surat Kontrak
                    </label>
                    <img
                      src={selectedKK.file_surat_kontrak}
                      alt="Gambar Surat Kontrak"
                      className="mt-2 max-h-64 rounded border"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowDetailModal(false);
                    setSelectedKK(null);
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDetailModal(false);
                    handleEdit(selectedKK);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Edit Data
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataKKPage;