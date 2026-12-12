"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Edit, Trash2, Search, X, Eye, EyeOff, Send } from "lucide-react";
import Swal from "sweetalert2";
import {
  collection,
  addDoc,
  updateDoc,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../../services/firebase";
import { useAppState } from "../../contexts/AppContext";

const ACCOUNT_LEVELS = [
  "Ketua RT",
  "Ketua PKK",
  "Sekretaris RT",
  "Sekretaris PKK",
  "Bendahara RT",
  "Bendahara PKK",
  "Warga",
];

const formatDateISO = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

// Default: tanggal kemarin sampai 1 tahun ke depan
const getDefaultDateRange = () => {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);

  const oneYearAhead = new Date(yesterday);
  oneYearAhead.setFullYear(yesterday.getFullYear() + 1);

  return {
    awal: formatDateISO(yesterday),
    akhir: formatDateISO(oneYearAhead),
    bayarTerakhir: formatDateISO(yesterday),
  };
};

const DEFAULT_USER_TEMPLATE = {
  Kelurahan: "Padangsari",
  Negara: "Indonesia",
  Provinsi: "Jawa Tengah",
  RT: "005",
  RW: "008",
  alamat: "",
  created_by_id: "",
  created_by_level: "",
  created_by_nama: "",
  created_by_username: "",
  date_akhirpakai: "",
  date_awalpakai: "",
  date_bayar_terakhir: "",
  email: "",
  hp: "",
  id: 1,
  id_client: "0100500800000001",
  kabupaten_kota: "Semarang",
  kecamatan: "Banyumanik",
  kepala_keluarga: "",
  level: "warga",
  level_akun: "Warga",
  logo_url: "",
  nama: "",
  nama_pemilik_akun: "",
  password: "",
  status: "aktif",
  username: "",
  website: "https://www.0508padangsari.or.id/",
  wilayah_administratif: "Kota",
};

// Hapus field permissions & hak_akses jika ada pada objek
const stripAccessFields = (obj) => {
  const cleaned = { ...obj };
  delete cleaned.permissions;
  delete cleaned.hak_akses;
  return cleaned;
};

const PenggunaPage = () => {
  const { state } = useAppState();

  const [userAccountsData, setUserAccountsData] = useState([]);
  const [kkData, setKkData] = useState([]);
  const [wargaData, setWargaData] = useState([]);
  const [pengurusRTData, setPengurusRTData] = useState([]);

  const [submittingAllUsers, setSubmittingAllUsers] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formData, setFormData] = useState({
    kepala_keluarga: "",
    alamat: "",
    nama_pemilik_akun: "",
    level_akun: "",
    username: "",
    password: "",
    confirm_password: "",
    email: "",
    hp: "",
    status: "aktif",
  });

  const getCurrentCreator = () => {
    const ctxUser = state?.auth?.user;
    if (ctxUser && typeof ctxUser === "object") {
      return ctxUser;
    }
    if (typeof window !== "undefined") {
      try {
        const raw =
          localStorage.getItem("user") || localStorage.getItem("app_user");
        if (raw) return JSON.parse(raw);
      } catch (_) {
        // abaikan error parse localStorage
      }
    }
    return null;
  };

  const kkOptions = kkData.map((kk) => ({
    value: kk.nama_kepala_keluarga,
    label: kk.nama_kepala_keluarga,
    alamat: `${kk.alamat || ""} ${kk.no_rumah || ""}`.trim(),
    no_kk: kk.no_kk || "",
    no_rumah: kk.no_rumah || "",
  }));

  const getWargaByKK = (kepalaKeluarga) => {
    return (wargaData || []).filter(
      (warga) =>
        warga.kepala_keluarga === kepalaKeluarga ||
        warga.nama_kepala_keluarga === kepalaKeluarga
    );
  };

  const findPengurusByNama = (nama) => {
    if (!pengurusRTData) return null;
    return pengurusRTData.find((p) => p.nama_warga === nama || p.nama === nama);
  };

  useEffect(() => {
    const unsubUsers = onSnapshot(
      collection(db, "users"),
      (snap) => {
        setUserAccountsData(
          snap.docs.map((d) => ({ docId: d.id, ...d.data() }))
        );
      },
      (err) => {
        console.error("Error listening users:", err);
      }
    );

    const unsubKK = onSnapshot(
      collection(db, "kkData"),
      (snap) => {
        setKkData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => {
        console.error("Error listening kk:", err);
      }
    );

    const unsubWarga = onSnapshot(
      collection(db, "wargaData"),
      (snap) => {
        setWargaData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => {
        console.error("Error listening warga:", err);
      }
    );

    const unsubPengurus = onSnapshot(
      collection(db, "pengurusRT"),
      (snap) => {
        setPengurusRTData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => {
        console.error("Error listening pengurusRT:", err);
      }
    );

    return () => {
      unsubUsers();
      unsubKK();
      unsubWarga();
      unsubPengurus();
    };
  }, []);

  const filteredData = (userAccountsData || []).filter((user) => {
    const ownerName = user.nama_pemilik_akun || user.nama || "";
    const kkName = user.kepala_keluarga || "";
    const uname = user.username || "";
    const q = searchTerm.toLowerCase();
    return (
      ownerName.toLowerCase().includes(q) ||
      kkName.toLowerCase().includes(q) ||
      uname.toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filteredData.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedData = filteredData.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const getUserLevelCount = (level) => {
    return (userAccountsData || []).filter(
      (u) => (u.level_akun || u.level) === level
    ).length;
  };

  const canAddUserLevel = (level) => {
    const limits = {
      "Ketua RT": 1,
      "Sekretaris RT": 1,
      "Bendahara RT": 1,
    };
    return !limits[level] || getUserLevelCount(level) < limits[level];
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;

    if (name === "kepala_keluarga") {
      const kk = kkData.find(
        (k) => k.nama_kepala_keluarga === value || k.kepala_keluarga === value
      );
      setFormData((prev) => ({
        ...prev,
        kepala_keluarga: value,
        alamat: kk ? `${kk.alamat || ""} ${kk.no_rumah || ""}`.trim() : "",
        username: "",
        nama_pemilik_akun: "",
        email: "",
        hp: "",
      }));
      return;
    }

    if (name === "nama_pemilik_akun") {
      const selectedWarga = wargaData.find((w) => w.nama === value);
      const nik = selectedWarga ? selectedWarga.nik || "" : "";
      const phone = selectedWarga ? selectedWarga.no_telepon || "" : "";
      const emailWarga = selectedWarga ? selectedWarga.email || "" : "";
      const pengurus = findPengurusByNama(value);
      const resolvedLevel = (pengurus && pengurus.level) || "Warga";

      setFormData((prev) => ({
        ...prev,
        nama_pemilik_akun: value,
        username: nik,
        email: emailWarga || prev.email,
        hp: phone || prev.hp,
        level_akun: resolvedLevel,
      }));
      return;
    }

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const getNextNumericId = () => {
    const numericIds = (userAccountsData || [])
      .map((u) => Number(u.id))
      .filter((n) => Number.isFinite(n));
    return numericIds.length > 0 ? Math.max(...numericIds) + 1 : 1;
  };

  // Rakitan data lengkap otomatis untuk setiap user (baik user baru maupun update semua user)
  const buildCompleteUserRecord = ({
    rawUser = {},
    numericId,
    isNew = false,
  }) => {
    const range = getDefaultDateRange();
    const creator = getCurrentCreator();

    const matchedWarga = (wargaData || []).find(
      (w) =>
        w.nama === (rawUser.nama_pemilik_akun || rawUser.nama) ||
        (rawUser.username && String(w.nik || "") === String(rawUser.username))
    );

    const matchedKK = (kkData || []).find(
      (k) =>
        k.nama_kepala_keluarga ===
          (rawUser.kepala_keluarga || matchedWarga?.kepala_keluarga) ||
        k.kepala_keluarga ===
          (rawUser.kepala_keluarga || matchedWarga?.kepala_keluarga)
    );

    const resolvedNama =
      rawUser.nama_pemilik_akun ||
      rawUser.nama ||
      matchedWarga?.nama ||
      rawUser.username ||
      `Pengguna ${numericId}`;

    const resolvedKK =
      rawUser.kepala_keluarga ||
      matchedWarga?.kepala_keluarga ||
      matchedKK?.nama_kepala_keluarga ||
      resolvedNama;

    const resolvedAlamat =
      rawUser.alamat ||
      (matchedKK
        ? `${matchedKK.alamat || ""} ${matchedKK.no_rumah || ""}`.trim()
        : "") ||
      matchedWarga?.alamat ||
      creator?.alamat ||
      DEFAULT_USER_TEMPLATE.alamat;

    const resolvedLevelAkun =
      rawUser.level_akun ||
      (rawUser.level
        ? String(rawUser.level)
            .split(" ")
            .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
            .join(" ")
        : "Warga");

    const resolvedLevel = String(
      rawUser.level || resolvedLevelAkun || "warga"
    )
      .trim()
      .toLowerCase();

    const resolvedUsername =
      rawUser.username ||
      matchedWarga?.nik ||
      `user_${numericId}`;

    const resolvedPassword = rawUser.password || "123456";
    const resolvedEmail =
      rawUser.email ||
      matchedWarga?.email ||
      creator?.email ||
      `${String(resolvedUsername).replace(/\s+/g, "").toLowerCase()}@sirtu.local`;

    const resolvedHp =
      rawUser.hp ||
      matchedWarga?.no_telepon ||
      matchedWarga?.hp ||
      creator?.hp ||
      "081234567890";

    const record = stripAccessFields({
      ...DEFAULT_USER_TEMPLATE,
      ...rawUser,
      Kelurahan:
        rawUser.Kelurahan || creator?.Kelurahan || DEFAULT_USER_TEMPLATE.Kelurahan,
      Negara: rawUser.Negara || creator?.Negara || DEFAULT_USER_TEMPLATE.Negara,
      Provinsi:
        rawUser.Provinsi || creator?.Provinsi || DEFAULT_USER_TEMPLATE.Provinsi,
      RT: rawUser.RT || creator?.RT || DEFAULT_USER_TEMPLATE.RT,
      RW: rawUser.RW || creator?.RW || DEFAULT_USER_TEMPLATE.RW,
      alamat: resolvedAlamat,
      created_by_id:
        rawUser.created_by_id ||
        creator?.docId ||
        (creator?.id !== undefined ? String(creator.id) : "") ||
        DEFAULT_USER_TEMPLATE.created_by_id,
      created_by_level:
        rawUser.created_by_level ||
        creator?.level ||
        creator?.level_akun ||
        DEFAULT_USER_TEMPLATE.created_by_level,
      created_by_nama:
        rawUser.created_by_nama ||
        creator?.nama ||
        creator?.nama_pemilik_akun ||
        DEFAULT_USER_TEMPLATE.created_by_nama,
      created_by_username:
        rawUser.created_by_username ||
        creator?.username ||
        DEFAULT_USER_TEMPLATE.created_by_username,
      date_awalpakai: isNew
        ? range.awal
        : rawUser.date_awalpakai || range.awal,
      date_akhirpakai: isNew
        ? range.akhir
        : rawUser.date_akhirpakai || range.akhir,
      date_bayar_terakhir: isNew
        ? range.bayarTerakhir
        : rawUser.date_bayar_terakhir || range.bayarTerakhir,
      email: resolvedEmail,
      hp: resolvedHp,
      id: numericId,
      id_client:
        rawUser.id_client ||
        state?.auth?.idClient ||
        creator?.id_client ||
        DEFAULT_USER_TEMPLATE.id_client,
      kabupaten_kota:
        rawUser.kabupaten_kota ||
        creator?.kabupaten_kota ||
        DEFAULT_USER_TEMPLATE.kabupaten_kota,
      kecamatan:
        rawUser.kecamatan ||
        creator?.kecamatan ||
        DEFAULT_USER_TEMPLATE.kecamatan,
      kepala_keluarga: resolvedKK,
      level: resolvedLevel,
      level_akun: resolvedLevelAkun,
      logo_url:
        rawUser.logo_url !== undefined
          ? rawUser.logo_url
          : creator?.logo_url ?? DEFAULT_USER_TEMPLATE.logo_url,
      nama: resolvedNama,
      nama_pemilik_akun: resolvedNama,
      password: resolvedPassword,
      status: rawUser.status || "aktif",
      username: resolvedUsername,
      website:
        rawUser.website || creator?.website || DEFAULT_USER_TEMPLATE.website,
      wilayah_administratif:
        rawUser.wilayah_administratif ||
        creator?.wilayah_administratif ||
        DEFAULT_USER_TEMPLATE.wilayah_administratif,
      createdAt: isNew ? serverTimestamp() : rawUser.createdAt || serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    delete record.docId;
    return record;
  };

  // Satu tombol: lengkapi & kirim semua user di Firebase dengan data lengkap + masa pakai default (tanpa permissions & hak_akses)
  const handleSendAllUsersToFirebase = async () => {
    setSubmittingAllUsers(true);
    try {
      const range = getDefaultDateRange();
      const existingUsers = Array.isArray(userAccountsData)
        ? userAccountsData
        : [];

      if (existingUsers.length === 0) {
        await Swal.fire(
          "Info",
          "Tidak ada data user di koleksi users Firebase untuk diperbarui.",
          "info"
        );
        return;
      }

      let updatedCount = 0;

      for (let i = 0; i < existingUsers.length; i++) {
        const u = existingUsers[i];
        const docId = u.docId || (u.id !== undefined ? String(u.id) : "");
        const numericId =
          u.id !== undefined && u.id !== null && Number.isFinite(Number(u.id))
            ? Number(u.id)
            : i + 1;

        const completePayload = buildCompleteUserRecord({
          rawUser: u,
          numericId,
          isNew: false,
        });

        if (docId) {
          await updateDoc(doc(db, "users", docId), completePayload);
          updatedCount += 1;
        }
      }

      await Swal.fire({
        icon: "success",
        title: "Berhasil Dikirim!",
        text: `${updatedCount} user di Firebase berhasil dilengkapi & dikirim (masa pakai ${range.awal} s/d ${range.akhir}, tanpa permissions & hak_akses).`,
        timer: 2500,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Error sending all users to Firebase:", error);
      await Swal.fire(
        "Gagal",
        error?.message || "Gagal mengirim semua user ke Firebase",
        "error"
      );
    } finally {
      setSubmittingAllUsers(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (
      !formData.kepala_keluarga ||
      !formData.nama_pemilik_akun ||
      !formData.username ||
      !formData.password
    ) {
      await Swal.fire("Error", "Semua field wajib diisi", "error");
      return;
    }

    if (formData.password !== formData.confirm_password) {
      await Swal.fire(
        "Error",
        "Password tidak sama, silahkan entry ulang password.",
        "error"
      );
      return;
    }

    if (formData.password.length > 10) {
      await Swal.fire("Error", "Password maksimal 10 karakter", "error");
      return;
    }

    if (!editingItem) {
      const existingUser = (userAccountsData || []).find(
        (u) =>
          u.kepala_keluarga === formData.kepala_keluarga &&
          (u.nama_pemilik_akun || u.nama) === formData.nama_pemilik_akun
      );
      if (existingUser) {
        await Swal.fire(
          "Error",
          "Kepala Keluarga dan Nama Pemilik Akun sudah digunakan/ada dalam database",
          "error"
        );
        return;
      }

      if (!canAddUserLevel(formData.level_akun)) {
        await Swal.fire(
          "Error",
          `Level user ${formData.level_akun} sudah mencapai batas maksimal`,
          "error"
        );
        return;
      }
    }

    try {
      if (editingItem) {
        const targetDocId = editingItem.docId || String(editingItem.id);
        const numericId =
          editingItem.id !== undefined && editingItem.id !== null
            ? editingItem.id
            : 1;

        const updatedPayload = buildCompleteUserRecord({
          rawUser: {
            ...editingItem,
            kepala_keluarga: formData.kepala_keluarga,
            alamat: formData.alamat,
            nama_pemilik_akun: formData.nama_pemilik_akun,
            nama: formData.nama_pemilik_akun,
            level_akun: formData.level_akun,
            level: String(formData.level_akun || "warga")
              .trim()
              .toLowerCase(),
            username: formData.username,
            password: formData.password,
            email: formData.email,
            hp: formData.hp,
            status: formData.status || "aktif",
          },
          numericId,
          isNew: false,
        });

        await updateDoc(doc(db, "users", targetDocId), updatedPayload);
        await Swal.fire(
          "Berhasil",
          "Data pengguna berhasil diperbarui",
          "success"
        );
      } else {
        const nextId = getNextNumericId();
        const newPayload = buildCompleteUserRecord({
          rawUser: {
            kepala_keluarga: formData.kepala_keluarga,
            alamat: formData.alamat,
            nama_pemilik_akun: formData.nama_pemilik_akun,
            nama: formData.nama_pemilik_akun,
            level_akun: formData.level_akun,
            level: String(formData.level_akun || "warga")
              .trim()
              .toLowerCase(),
            username: formData.username,
            password: formData.password,
            email: formData.email,
            hp: formData.hp,
            status: formData.status || "aktif",
          },
          numericId: nextId,
          isNew: true,
        });

        await addDoc(collection(db, "users"), newPayload);
        await Swal.fire("Berhasil", "Akun pengguna berhasil dibuat", "success");
      }

      handleCloseModal();
    } catch (err) {
      console.error("Error saving user account:", err);
      await Swal.fire(
        "Error",
        "Terjadi kesalahan saat menyimpan data",
        "error"
      );
    }
  };

  const handleDelete = async (item) => {
    const targetId = item?.docId || item?.id;
    const result = await Swal.fire({
      title: "Konfirmasi Hapus",
      text: "Apakah Anda yakin ingin menghapus akun pengguna ini?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
    });

    if (result.isConfirmed) {
      try {
        await deleteDoc(doc(db, "users", targetId));
        await Swal.fire(
          "Terhapus",
          "Akun pengguna berhasil dihapus",
          "success"
        );
      } catch (err) {
        console.error("Error deleting user:", err);
        await Swal.fire("Error", "Gagal menghapus akun", "error");
      }
    }
  };

  const handleEdit = (item) => {
    setEditingItem(item);
    setFormData({
      kepala_keluarga: item.kepala_keluarga || "",
      alamat: item.alamat || "",
      nama_pemilik_akun: item.nama_pemilik_akun || item.nama || "",
      level_akun: item.level_akun || item.level || "",
      username: item.username || "",
      password: item.password || "",
      confirm_password: item.password || "",
      email: item.email || "",
      hp: item.hp || "",
      status: item.status || "aktif",
    });
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setEditingItem(null);
    setFormData({
      kepala_keluarga: "",
      alamat: "",
      nama_pemilik_akun: "",
      level_akun: "",
      username: "",
      password: "",
      confirm_password: "",
      email: "",
      hp: "",
      status: "aktif",
    });
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Pengguna</h1>
          <p className="text-gray-600">Kelola akun pengguna sistem</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {/* <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            disabled={submittingAllUsers}
            onClick={handleSendAllUsersToFirebase}
            className="bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span>
              {submittingAllUsers
                ? "Mengirim..."
                : "Kirim Semua User ke Firebase"}
            </span>
          </motion.button> */}
          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => setShowModal(true)}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Buat Akun
          </motion.button>
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
          <input
            type="text"
            placeholder="Cari pengguna..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-600">Show:</span>
          <select
            value={itemsPerPage}
            onChange={(e) => setItemsPerPage(Number(e.target.value))}
            className="border border-gray-300 rounded px-3 py-1 text-sm"
          >
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={25}>25</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow overflow-hidden">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Pemilik Akun
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Kepala Keluarga
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Alamat
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Password
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Level
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {paginatedData.map((item) => (
                <tr key={item.docId || item.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                    {item.nama_pemilik_akun || item.nama || "-"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {item.kepala_keluarga || "-"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {item.alamat || "-"}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {item.username}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                    {"*".repeat((item.password || "").length)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="px-2 py-1 text-xs font-semibold rounded-full bg-blue-100 text-blue-800">
                      {item.level_akun || item.level || "N/A"}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                    <button
                      onClick={() => handleEdit(item)}
                      className="text-blue-600 hover:text-blue-900"
                    >
                      <Edit className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(item)}
                      className="text-red-600 hover:text-red-900"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
          <div className="flex-1 flex justify-between sm:hidden">
            <button
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              Previous
            </button>
            <button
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
                <span className="font-medium">{startIndex + 1}</span> sampai{" "}
                <span className="font-medium">
                  {Math.min(startIndex + itemsPerPage, filteredData.length)}
                </span>{" "}
                dari <span className="font-medium">{filteredData.length}</span>{" "}
                data
              </p>
            </div>
            <div>
              <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                        currentPage === page
                          ? "z-10 bg-blue-50 border-blue-500 text-blue-600"
                          : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}
              </nav>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-lg shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between p-6 border-b">
                <h3 className="text-lg font-semibold text-gray-900">
                  {editingItem ? "Edit Pengguna" : "Buat Akun"}
                </h3>
                <button
                  onClick={handleCloseModal}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-4">
                <h4 className="font-medium text-gray-900 border-b pb-2">
                  Data User
                </h4>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kepala Keluarga <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="kepala_keluarga"
                    value={formData.kepala_keluarga}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  >
                    <option value="">Pilih Kepala Keluarga</option>
                    {kkOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Alamat
                  </label>
                  <input
                    type="text"
                    name="alamat"
                    value={formData.alamat}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 bg-gray-50"
                    readOnly
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nama Pemilik Akun <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="nama_pemilik_akun"
                    value={formData.nama_pemilik_akun}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  >
                    <option value="">Pilih Nama Pemilik Akun</option>
                    {formData.kepala_keluarga &&
                      getWargaByKK(formData.kepala_keluarga).map((warga) => (
                        <option key={warga.id} value={warga.nama}>
                          {warga.nama}
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Jabatan <span className="text-red-500">*</span>
                  </label>
                  <select
                    name="level_akun"
                    value={formData.level_akun}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    required
                  >
                    <option value="">Pilih Jabatan</option>
                    {ACCOUNT_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Akun <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="username"
                    value={formData.username}
                    onChange={handleInputChange}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    placeholder="Username"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      name="password"
                      value={formData.password}
                      onChange={handleInputChange}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 pr-10 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Maksimal 10 karakter"
                      maxLength={10}
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400"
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
                    Ulang Password <span className="text-red-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      type={showConfirmPassword ? "text" : "password"}
                      name="confirm_password"
                      value={formData.confirm_password}
                      onChange={handleInputChange}
                      className="w-full border border-gray-300 rounded-lg px-3 py-2 pr-10 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      placeholder="Ulangi password"
                      maxLength={10}
                      required
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setShowConfirmPassword(!showConfirmPassword)
                      }
                      className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                    >
                      {showConfirmPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-6 border-t mt-6">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default PenggunaPage;