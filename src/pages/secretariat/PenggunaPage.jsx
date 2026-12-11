"use client";

import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Edit, Trash2, Search, X, Eye, EyeOff } from "lucide-react";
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
import { buildDefaultPermissionsFromModules } from "../../utils/accessControl";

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

const getDefaultDateRange = () => {
  const now = new Date();
  const nextYear = new Date(now);
  nextYear.setFullYear(now.getFullYear() + 1);
  return {
    awal: formatDateISO(now),
    akhir: formatDateISO(nextYear),
  };
};

const DEFAULT_USER_TEMPLATE = {
  Kelurahan: "Padangsari",
  Negara: "Indonesia",
  Provinsi: "Jawa Tengah",
  RT: "005",
  RW: "008",
  date_akhirpakai: "",
  date_awalpakai: "",
  date_bayar_terakhir: "",
  email: "",
  hp: "",
  id_client: "0100500800000001",
  kabupaten_kota: "Semarang",
  kecamatan: "Banyumanik",
  level: "warga",
  logo_url: "",
  nama: "",
  password: "",
  status: "aktif",
  username: "",
  website: "https://www.0508padangsari.or.id/",
  wilayah_administratif: "Kota",
};

const PenggunaPage = () => {
  const { state } = useAppState();

  const [userAccountsData, setUserAccountsData] = useState([]);
  const [kkData, setKkData] = useState([]);
  const [wargaData, setWargaData] = useState([]);
  const [pengurusRTData, setPengurusRTData] = useState([]);
  const [modulesData, setModulesData] = useState([]);
  const [defaultPermissions, setDefaultPermissions] = useState({});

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
        const raw = localStorage.getItem("user");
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

    const unsubModules = onSnapshot(
      collection(db, "modules"),
      (snap) => {
        setModulesData(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => {
        console.error("Error listening modules:", err);
      }
    );

    const unsubDefaultPermissions = onSnapshot(
      doc(db, "permissions", "default"),
      (snap) => {
        if (snap.exists()) {
          setDefaultPermissions(snap.data());
        }
      },
      (err) => {
        console.error("Error listening default permissions:", err);
      }
    );

    return () => {
      unsubUsers();
      unsubKK();
      unsubWarga();
      unsubPengurus();
      unsubModules();
      unsubDefaultPermissions();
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

  const mapLevelToRoleKey = (levelLabel) => {
    const val = String(levelLabel || "")
      .trim()
      .toLowerCase()
      .replace(/\s+/g, " ");

    if (val === "ketua rt" || val === "pak rt") return "ketua rt";
    if (val === "ketua pkk") return "ketua pkk";
    if (val === "sekretaris rt" || val === "sekretaris") return "sekretaris rt";
    if (val === "sekretaris pkk") return "sekretaris pkk";
    if (val === "bendahara rt" || val === "bendahara") return "bendahara rt";
    if (val === "bendahara pkk") return "bendahara pkk";
    if (val === "warga" || val === "anggota") return "warga";
    return val;
  };

  const resolvePermissionsByLevel = (levelLabel) => {
    const roleKey = mapLevelToRoleKey(levelLabel);
    const fallbackMap = buildDefaultPermissionsFromModules(modulesData || []);
    const perms = {};

    const allMenuIds = new Set([
      ...Object.keys(fallbackMap || {}),
      ...(defaultPermissions && typeof defaultPermissions === "object"
        ? Object.keys(defaultPermissions)
        : []),
    ]);

    allMenuIds.forEach((moduleId) => {
      const firestoreRoleMap =
        defaultPermissions && typeof defaultPermissions === "object"
          ? defaultPermissions[moduleId]
          : null;
      const computedRoleMap = fallbackMap ? fallbackMap[moduleId] : null;

      if (roleKey === "ketua rt" || roleKey === "client") {
        perms[moduleId] = true;
        return;
      }

      if (firestoreRoleMap && typeof firestoreRoleMap === "object") {
        perms[moduleId] = Boolean(
          firestoreRoleMap[roleKey] ?? computedRoleMap?.[roleKey] ?? false
        );
      } else if (computedRoleMap && typeof computedRoleMap === "object") {
        perms[moduleId] = Boolean(computedRoleMap[roleKey]);
      } else {
        perms[moduleId] = false;
      }
    });

    return perms;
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
      const pengurus = findPengurusByNama(value);
      const resolvedLevel = (pengurus && pengurus.level) || "Warga";

      setFormData((prev) => ({
        ...prev,
        nama_pemilik_akun: value,
        username: nik,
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

    const creator = getCurrentCreator();
    const creatorInfo = creator
      ? {
          created_by_id: creator.docId || creator.id || "",
          created_by_username: creator.username || "",
          created_by_nama: creator.nama || creator.nama_pemilik_akun || "",
          created_by_level: creator.level || creator.level_akun || "",
        }
      : {
          created_by_id: "",
          created_by_username: "",
          created_by_nama: "",
          created_by_level: "",
        };

    const defaultDates = getDefaultDateRange();
    const awalPakai =
      editingItem?.date_awalpakai || creator?.date_awalpakai || defaultDates.awal;
    const akhirPakai =
      editingItem?.date_akhirpakai ||
      creator?.date_akhirpakai ||
      defaultDates.akhir;

    const resolvedPerms = resolvePermissionsByLevel(formData.level_akun);
    const normalizedLevel = String(formData.level_akun || "warga")
      .trim()
      .toLowerCase();

    const basePayload = {
      ...DEFAULT_USER_TEMPLATE,
      Kelurahan: creator?.Kelurahan || DEFAULT_USER_TEMPLATE.Kelurahan,
      Negara: creator?.Negara || DEFAULT_USER_TEMPLATE.Negara,
      Provinsi: creator?.Provinsi || DEFAULT_USER_TEMPLATE.Provinsi,
      RT: creator?.RT || DEFAULT_USER_TEMPLATE.RT,
      RW: creator?.RW || DEFAULT_USER_TEMPLATE.RW,
      date_awalpakai: awalPakai,
      date_akhirpakai: akhirPakai,
      date_bayar_terakhir: creator?.date_bayar_terakhir ?? "",
      email: formData.email || creator?.email || "",
      hp: formData.hp || creator?.hp || "",
      id_client:
        state?.auth?.idClient ||
        creator?.id_client ||
        DEFAULT_USER_TEMPLATE.id_client,
      kabupaten_kota:
        creator?.kabupaten_kota || DEFAULT_USER_TEMPLATE.kabupaten_kota,
      kecamatan: creator?.kecamatan || DEFAULT_USER_TEMPLATE.kecamatan,
      level: normalizedLevel,
      logo_url: creator?.logo_url ?? "",
      nama: formData.nama_pemilik_akun,
      password: formData.password,
      status: formData.status || "aktif",
      username: formData.username,
      website: creator?.website || DEFAULT_USER_TEMPLATE.website,
      wilayah_administratif:
        creator?.wilayah_administratif ||
        DEFAULT_USER_TEMPLATE.wilayah_administratif,
      kepala_keluarga: formData.kepala_keluarga,
      alamat: formData.alamat,
      nama_pemilik_akun: formData.nama_pemilik_akun,
      level_akun: formData.level_akun,
      permissions: resolvedPerms,
      hak_akses: resolvedPerms,
      updatedAt: serverTimestamp(),
    };

    try {
      if (editingItem) {
        await updateDoc(doc(db, "users", editingItem.docId || editingItem.id), {
          ...basePayload,
          id: editingItem.id ?? 1,
        });
        await Swal.fire(
          "Berhasil",
          "Data pengguna berhasil diperbarui",
          "success"
        );
      } else {
        await addDoc(collection(db, "users"), {
          ...basePayload,
          id: getNextNumericId(),
          createdAt: serverTimestamp(),
          ...creatorInfo,
        });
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
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => setShowModal(true)}
          className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
        >
          <Plus className="w-4 h-4" />
          Buat Akun
        </motion.button>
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