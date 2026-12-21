"use client"

import { useState, useEffect, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Search,
  Plus,
  Edit,
  Eye,
  EyeOff,
  Trash2,
  FileText,
  Download,
  X,
  Users,
  UserCheck,
  UserX,
  ChevronUp,
  ChevronDown,
  Home,
  CreditCard,
  User,
} from "lucide-react"
import { firestoreService } from "../../services/firebase"
import { useAppState } from "../../contexts/AppContext"
import Swal from "sweetalert2"
import * as XLSX from "xlsx"

const LEVEL_AKSES_OPTIONS = [
  "Ketua RT",
  "Ketua PKK",
  "Sekretaris RT",
  "Sekretaris PKK",
  "Bendahara RT",
  "Bendahara PKK",
  "Warga",
]

const PENDIDIKAN_TERAKHIR_OPTIONS = [
  "SD",
  "SMP",
  "SMA Sederajat",
  "Diploma",
  "Sarjana",
  "Magister",
  "Doktor",
  "Profesor",
]

const PENGURUS_AKUN_ROLES = new Set(["ketua rt", "sekretaris rt"])

const normalizeRole = (val) =>
  String(val || "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim()

const normalizeKKNumber = (val) => String(val || "").replace(/\D/g, "").trim()

const pickFirstNonEmpty = (...values) => {
  for (const val of values) {
    if (val !== null && val !== undefined && String(val).trim() !== "") {
      return String(val).trim()
    }
  }
  return ""
}

const generateRandom8Chars = () => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"
  let result = ""
  for (let i = 0; i < 8; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length))
  }
  return result
}

const resolveUsernameFromPhoneOrRandom = (phone) => {
  const cleanedPhone = String(phone || "").trim()
  const digitsOnly = cleanedPhone.replace(/\D/g, "")
  if (digitsOnly.length >= 6) {
    return cleanedPhone
  }
  return generateRandom8Chars()
}

const validatePasswordRules = (pwd) => {
  const value = String(pwd || "")
  if (!value) return "Password wajib diisi."
  if (value.length > 15) return "Password maksimal 15 karakter."
  if (!/[A-Z]/.test(value)) return "Password harus mengandung minimal 1 huruf besar."
  if (!/[a-z]/.test(value)) return "Password harus mengandung minimal 1 huruf kecil."
  if (!/[0-9]/.test(value)) return "Password harus mengandung minimal 1 angka."
  if (!/[^A-Za-z0-9\s]/.test(value)) {
    return "Password harus mengandung minimal 1 tanda baca."
  }
  return ""
}

const formatDateISO = (dateObj) => dateObj.toISOString().split("T")[0]

const getKKKey = (kk) => String(kk?.id_kk || kk?.id || "").trim()

const extractKKIdFromWarga = (warga) => {
  if (warga?.id_kk) return String(warga.id_kk).trim()
  const idWarga = String(warga?.id_warga || "").trim()
  if (idWarga.includes(".")) {
    return idWarga.split(".")[0].trim()
  }
  return ""
}

const getHubunganKeluargaValue = (warga) =>
  String(
    warga?.status_hubungan_keluarga ||
      warga?.hubungan_kk ||
      warga?.status_dalam_keluarga ||
      "",
  ).trim()

const formatAlamatKK = (kk) => {
  if (!kk) return "-"
  const alamat = String(kk.alamat || kk.alamat_tinggal || "").trim()
  const noRumah = String(kk.no_rumah || kk.nomor_rumah || "").trim()
  const parts = []
  if (alamat) parts.push(alamat)
  if (noRumah) parts.push(`No ${noRumah}`)
  return parts.join(", ") || "-"
}

const buildKKAutofillFromSources = (userKK, activeUser, loginNoKK) => {
  const alamatDariKK = formatAlamatKK(userKK)
  const alamatFallback = pickFirstNonEmpty(
    activeUser?.alamat_tinggal,
    activeUser?.alamat,
    activeUser?.alamat_lengkap,
  )

  return {
    id_kk: pickFirstNonEmpty(userKK ? getKKKey(userKK) : "", activeUser?.id_kk),
    nama_kepala_keluarga: pickFirstNonEmpty(
      userKK?.nama_kepala_keluarga,
      activeUser?.kepala_keluarga,
      activeUser?.nama_kepala_keluarga,
      activeUser?.nama,
    ),
    alamat_tinggal: alamatDariKK !== "-" ? alamatDariKK : alamatFallback,
    rt: pickFirstNonEmpty(userKK?.rt, userKK?.RT, activeUser?.RT, activeUser?.rt),
    rw: pickFirstNonEmpty(userKK?.rw, userKK?.RW, activeUser?.RW, activeUser?.rw),
    kelurahan: pickFirstNonEmpty(
      userKK?.kelurahan,
      userKK?.Kelurahan,
      activeUser?.Kelurahan,
      activeUser?.kelurahan,
    ),
    kecamatan: pickFirstNonEmpty(
      userKK?.kecamatan,
      userKK?.Kecamatan,
      activeUser?.kecamatan,
      activeUser?.Kecamatan,
    ),
    kabupaten_kota: pickFirstNonEmpty(
      userKK?.kabupaten_kota,
      userKK?.kota,
      activeUser?.kabupaten_kota,
      activeUser?.kota,
    ),
    provinsi: pickFirstNonEmpty(
      userKK?.provinsi,
      userKK?.Provinsi,
      activeUser?.Provinsi,
      activeUser?.provinsi,
    ),
    negara: pickFirstNonEmpty(
      userKK?.negara,
      userKK?.Negara,
      activeUser?.Negara,
      activeUser?.negara,
    ),
    no_kk: pickFirstNonEmpty(
      userKK?.nomor_kk,
      userKK?.no_kk,
      activeUser?.no_kk,
      activeUser?.nomor_kk,
      loginNoKK,
    ),
    tanggal_terbit_kk: pickFirstNonEmpty(
      userKK?.tanggal_terbit,
      userKK?.tanggal_terbit_kk,
      activeUser?.tanggal_terbit_kk,
      activeUser?.tanggal_terbit,
    ),
    tanggal_register: pickFirstNonEmpty(
      userKK?.tanggal_daftar_kk,
      userKK?.tanggal_register,
      new Date().toISOString().split("T")[0],
    ),
  }
}

const createInitialFormData = () => ({
  // ================= DATA KK =================
  id_kk: "",
  nama_kepala_keluarga: "",
  alamat_tinggal: "",
  rt: "",
  rw: "",
  kelurahan: "",
  kecamatan: "",
  kabupaten_kota: "",
  provinsi: "",
  negara: "",
  no_kk: "",
  tanggal_terbit_kk: "",

  // ================= DATA WARGA =================
  id_warga: "",
  nama: "",
  jenis_kelamin: "Laki-laki",
  nik: "",
  tempat_lahir: "",
  tanggal_lahir: "",
  agama: "Islam",
  pendidikan_terakhir: "",
  pekerjaan: "",
  no_telepon: "+62",
  username: "",

  // ================= AKUN USER (LEVEL & PASSWORD) =================
  level_akses: "Warga",
  password: "",
  ulang_password: "",

  // ================= STATUS KEPENDUDUKAN =================
  kewarganegaraan: "WNI",
  status_perkawinan: "Belum Kawin",
  status_kependudukan: "Penduduk Tetap",
  status_hubungan_keluarga: "",
  hubungan_lainnya: "",
  hubungan_kk: "",
  tanggal_register: new Date().toISOString().split("T")[0],

  // ================= STATUS DOMISILI =================
  status_domisili: "Tinggal",
  alamat_lain: "",

  // ================= LAINNYA =================
  status_warga: "Aktif",
  tanggal_selesai_tinggal: null,
})

const TambahDataWargaPage = () => {
  const { state } = useAppState()

  const [wargaData, setWargaData] = useState([])
  const [kkData, setKkData] = useState([])
  const [usersList, setUsersList] = useState([])
  const [pekerjaanData, setPekerjaanData] = useState([])
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showRepeatPassword, setShowRepeatPassword] = useState(false)

  // State filter & tabel (Agama & Status Domisili dihilangkan; Status Penduduk dikunci)
  const [searchTerm, setSearchTerm] = useState("")
  const [statusPenduduk, setStatusPenduduk] = useState("Penduduk Tetap")
  const [statusWarga, setStatusWarga] = useState("Aktif")
  const [currentPage, setCurrentPage] = useState(1)
  const [itemsPerPage, setItemsPerPage] = useState(10)
  const [sortField, setSortField] = useState("id_warga")
  const [sortDirection, setSortDirection] = useState("asc")
  const [showModal, setShowModal] = useState(false)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [editingWarga, setEditingWarga] = useState(null)
  const [selectedWarga, setSelectedWarga] = useState(null)

  const [formData, setFormData] = useState(createInitialFormData)

  const activeUser = useMemo(() => {
    if (state?.auth?.user) return state.auth.user
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("user")
        return raw ? JSON.parse(raw) : null
      } catch (_) {
        return null
      }
    }
    return null
  }, [state?.auth?.user])

  const canEditAkunUser = useMemo(() => {
    const candidates = [
      activeUser?.level_akun,
      activeUser?.level,
      state?.auth?.role,
    ]
    return candidates.some((r) => PENGURUS_AKUN_ROLES.has(normalizeRole(r)))
  }, [activeUser, state?.auth?.role])

  const showAkunUserSection = !editingWarga || canEditAkunUser

  const loginNoKK = useMemo(
    () =>
      normalizeKKNumber(
        activeUser?.no_kk || activeUser?.nomor_kk || activeUser?.noKK || "",
      ),
    [activeUser],
  )

  const userKK = useMemo(() => {
    if (!loginNoKK || !Array.isArray(kkData) || kkData.length === 0) return null

    return (
      kkData.find(
        (kk) => normalizeKKNumber(kk?.nomor_kk || kk?.no_kk) === loginNoKK,
      ) || null
    )
  }, [kkData, loginNoKK])

  const matchedKKIds = useMemo(() => {
    const ids = new Set()
    if (userKK) {
      const key = getKKKey(userKK)
      if (key) ids.add(key)
      if (userKK.id_kk) ids.add(String(userKK.id_kk).trim())
      if (userKK.id) ids.add(String(userKK.id).trim())
    }
    return ids
  }, [userKK])

  const lockedStatusPenduduk = useMemo(() => {
    if (userKK?.status_kk) {
      return String(userKK.status_kk).toLowerCase() === "tetap"
        ? "Penduduk Tetap"
        : "Penduduk Tidak Tetap"
    }
    const rawStatus = String(
      activeUser?.status_kependudukan || activeUser?.status_kk || "",
    ).toLowerCase()
    if (rawStatus.includes("tidak tetap")) return "Penduduk Tidak Tetap"
    return "Penduduk Tetap"
  }, [userKK, activeUser])

  useEffect(() => {
    setStatusPenduduk(lockedStatusPenduduk)
  }, [lockedStatusPenduduk])

  const userKKInfo = useMemo(() => {
    if (!loginNoKK) {
      return {
        id_kk: "",
        nama_kepala_keluarga: "-",
        alamat: "-",
        no_kk: "-",
        alamat_tinggal: "",
        rt: "",
        rw: "",
        kelurahan: "",
        kecamatan: "",
        kabupaten_kota: "",
        provinsi: "",
        negara: "",
        tanggal_terbit_kk: "",
        tanggal_register: new Date().toISOString().split("T")[0],
      }
    }

    const autofill = buildKKAutofillFromSources(userKK, activeUser, loginNoKK)
    return {
      ...autofill,
      nama_kepala_keluarga: autofill.nama_kepala_keluarga || "-",
      alamat: autofill.alamat_tinggal || "-",
      no_kk: autofill.no_kk || "-",
    }
  }, [userKK, activeUser, loginNoKK])

  useEffect(() => {
    if (!showModal) return
    const autofill = buildKKAutofillFromSources(userKK, activeUser, loginNoKK)
    setFormData((prev) => ({
      ...prev,
      id_kk: autofill.id_kk || prev.id_kk,
      nama_kepala_keluarga:
        autofill.nama_kepala_keluarga || prev.nama_kepala_keluarga,
      alamat_tinggal: autofill.alamat_tinggal || prev.alamat_tinggal,
      rt: autofill.rt || prev.rt,
      rw: autofill.rw || prev.rw,
      kelurahan: autofill.kelurahan || prev.kelurahan,
      kecamatan: autofill.kecamatan || prev.kecamatan,
      kabupaten_kota: autofill.kabupaten_kota || prev.kabupaten_kota,
      provinsi: autofill.provinsi || prev.provinsi,
      negara: autofill.negara || prev.negara,
      no_kk: autofill.no_kk || prev.no_kk,
      tanggal_terbit_kk: autofill.tanggal_terbit_kk || prev.tanggal_terbit_kk,
    }))
  }, [showModal, userKK, activeUser, loginNoKK])

  useEffect(() => {
    loadAllData()
  }, [])

  const loadAllData = async () => {
    try {
      setLoading(true)
      await Promise.all([
        loadWargaData(),
        loadKKData(),
        loadUsersData(),
        loadPekerjaanData(),
      ])
    } catch (error) {
      console.error("Error loading data:", error)
    } finally {
      setLoading(false)
    }
  }

  const loadWargaData = async () => {
    try {
      const data = await firestoreService.getAll("wargaData")
      const withIds = Array.isArray(data)
        ? data.map((item) => ({ ...item, id: item.id }))
        : []
      setWargaData(withIds)
    } catch (error) {
      console.error("Error loading warga data:", error)
      setWargaData([])
    }
  }

  const loadKKData = async () => {
    try {
      const data = await firestoreService.getAll("kkData")
      setKkData(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error("Error loading KK data:", error)
      setKkData([])
    }
  }

  const loadUsersData = async () => {
    try {
      const data = await firestoreService.getAll("users")
      setUsersList(Array.isArray(data) ? data : [])
    } catch (error) {
      console.error("Error loading users data:", error)
      setUsersList([])
    }
  }

  const loadPekerjaanData = async () => {
    try {
      const data = await firestoreService.getAll("pekerjaan")
      const aktif = Array.isArray(data)
        ? data.filter((p) => p.status === "Aktif")
        : []
      setPekerjaanData(aktif)
    } catch (error) {
      console.error("Error loading pekerjaan data:", error)
      setPekerjaanData([])
    }
  }

  const addWarga = async (data) => {
    const created = await firestoreService.add("wargaData", data)
    await loadWargaData()
    return created
  }

  const updateWarga = async (id, data) => {
    await firestoreService.update("wargaData", id, data)
    await loadWargaData()
  }

  const deleteWarga = async (id) => {
    await firestoreService.delete("wargaData", id)
    await loadWargaData()
  }

  const scopedWargaData = useMemo(() => {
    if (!loginNoKK || !Array.isArray(wargaData)) return []

    return wargaData.filter((w) => {
      const wNoKK = normalizeKKNumber(w?.no_kk || w?.nomor_kk)
      if (wNoKK) {
        return wNoKK === loginNoKK
      }
      const wKKId = extractKKIdFromWarga(w)
      return Boolean(wKKId && matchedKKIds.has(wKKId))
    })
  }, [wargaData, loginNoKK, matchedKKIds])

  const buildLockedFormData = (baseOverride = {}) => {
    const autofill = buildKKAutofillFromSources(userKK, activeUser, loginNoKK)
    const kkKey = autofill.id_kk || ""
    const existingIds = scopedWargaData
      .map((w) => Number.parseInt(String(w.id_warga || "").split(".")[1], 10))
      .filter((n) => Number.isFinite(n))
      .sort((a, b) => b - a)

    const nextNumber = existingIds.length > 0 ? existingIds[0] + 1 : 1
    const generatedIdWarga = kkKey
      ? `${kkKey}.${nextNumber.toString().padStart(2, "0")}`
      : ""

    return {
      ...createInitialFormData(),
      id_kk: kkKey,
      nama_kepala_keluarga: autofill.nama_kepala_keluarga,
      alamat_tinggal: autofill.alamat_tinggal,
      rt: autofill.rt,
      rw: autofill.rw,
      kelurahan: autofill.kelurahan,
      kecamatan: autofill.kecamatan,
      kabupaten_kota: autofill.kabupaten_kota,
      provinsi: autofill.provinsi,
      negara: autofill.negara,
      no_kk: autofill.no_kk,
      tanggal_terbit_kk: autofill.tanggal_terbit_kk,
      status_kependudukan: lockedStatusPenduduk,
      tanggal_register: autofill.tanggal_register,
      id_warga: generatedIdWarga,
      ...baseOverride,
    }
  }

  const upsertUserFromWarga = async ({
    wargaRecord,
    levelAkses,
    password,
    now,
    existingWargaDoc = null,
    isCreate = false,
  }) => {
    const namaClean = String(wargaRecord?.nama || "").trim()
    const hpClean = String(wargaRecord?.no_telepon || "").trim()
    const username =
      existingWargaDoc?.username ||
      wargaRecord?.username ||
      resolveUsernameFromPhoneOrRandom(hpClean)
    const levelLabel = String(levelAkses || "Warga").trim()
    const levelLower = levelLabel.toLowerCase()
    const alamatLengkap = String(wargaRecord?.alamat_tinggal || "").trim()
    const wargaNoKKNorm = normalizeKKNumber(wargaRecord?.no_kk || loginNoKK)

    const nowDate = now instanceof Date ? now : new Date()
    const awalPakaiTemplate = formatDateISO(nowDate)
    const akhirPakaiTemplate = formatDateISO(
      new Date(
        nowDate.getFullYear() + 1,
        nowDate.getMonth(),
        nowDate.getDate(),
      ),
    )

    const matchedUser =
      usersList.find(
        (u) =>
          (existingWargaDoc?.user_doc_id &&
            u.id === existingWargaDoc.user_doc_id) ||
          (existingWargaDoc?.id_user && u.id === existingWargaDoc.id_user) ||
          (wargaNoKKNorm &&
            normalizeKKNumber(u.no_kk || u.nomor_kk) === wargaNoKKNorm &&
            String(u.nama || "").trim().toLowerCase() ===
              namaClean.toLowerCase()),
      ) || null

    const resolvedPassword = String(
      password || matchedUser?.password || existingWargaDoc?.password || "",
    )

    if (matchedUser?.id) {
      const updateUserPayload = {
        Kelurahan: wargaRecord?.kelurahan || matchedUser.Kelurahan || "",
        Negara: wargaRecord?.negara || matchedUser.Negara || "",
        Provinsi: wargaRecord?.provinsi || matchedUser.Provinsi || "",
        RT: wargaRecord?.rt || matchedUser.RT || "",
        RW: wargaRecord?.rw || matchedUser.RW || "",
        alamat: alamatLengkap || matchedUser.alamat || "",
        kepala_keluarga:
          wargaRecord?.nama_kepala_keluarga ||
          matchedUser.kepala_keluarga ||
          "",
        nama_pemilik_akun: namaClean,
        level_akun: levelLabel,
        level: levelLower,
        hp: hpClean,
        id_kk: wargaRecord?.id_kk || matchedUser.id_kk || "",
        no_kk: wargaRecord?.no_kk || matchedUser.no_kk || "",
        kabupaten_kota:
          wargaRecord?.kabupaten_kota || matchedUser.kabupaten_kota || "",
        kecamatan: wargaRecord?.kecamatan || matchedUser.kecamatan || "",
        nama: namaClean,
        username,
        updatedAt: now,
      }

      if (resolvedPassword) {
        updateUserPayload.password = resolvedPassword
      }

      await firestoreService.update("users", matchedUser.id, updateUserPayload)
      return matchedUser.id
    }

    if (!isCreate && !resolvedPassword && levelLabel === "Warga") {
      return existingWargaDoc?.user_doc_id || null
    }

    const numericIds = usersList
      .map((u) => Number(u.id))
      .filter((n) => Number.isFinite(n))
    const nextIntId =
      numericIds.length > 0 ? Math.max(...numericIds) + 1 : Date.now()

    const userPayload = {
      Kelurahan: wargaRecord?.kelurahan || activeUser?.Kelurahan || "",
      Negara: wargaRecord?.negara || activeUser?.Negara || "",
      Provinsi: wargaRecord?.provinsi || activeUser?.Provinsi || "",
      RT: wargaRecord?.rt || activeUser?.RT || "",
      RW: wargaRecord?.rw || activeUser?.RW || "",
      alamat: alamatLengkap,
      kepala_keluarga: wargaRecord?.nama_kepala_keluarga || "",
      nama_pemilik_akun: namaClean,
      level_akun: levelLabel,
      level: levelLower,
      createdAt: now,
      date_akhirpakai: akhirPakaiTemplate,
      date_awalpakai: awalPakaiTemplate,
      date_bayar_terakhir: awalPakaiTemplate,
      email: "",
      hp: hpClean,
      id: nextIntId,
      id_client:
        wargaRecord?.id_client ||
        state?.auth?.idClient ||
        activeUser?.id_client ||
        "",
      id_kk: wargaRecord?.id_kk || "",
      no_kk: wargaRecord?.no_kk || "",
      kabupaten_kota: wargaRecord?.kabupaten_kota || "",
      kecamatan: wargaRecord?.kecamatan || "",
      logo_url: activeUser?.logo_url || "",
      nama: namaClean,
      password: resolvedPassword,
      status: "aktif",
      updatedAt: now,
      username,
      website: activeUser?.website || "",
      wilayah_administratif: activeUser?.wilayah_administratif || "",
    }

    const createdDoc = await firestoreService.add("users", userPayload)
    return createdDoc?.id || null
  }

  const filteredData = useMemo(() => {
    const filtered = scopedWargaData.filter((warga) => {
      const matchesSearch = Object.values(warga).some((value) =>
        value?.toString().toLowerCase().includes(searchTerm.toLowerCase()),
      )

      const matchesStatusPenduduk =
        statusPenduduk === "Keseluruhan" ||
        (warga.status_kependudukan || lockedStatusPenduduk) === statusPenduduk

      const matchesStatusWarga =
        statusWarga === "Keseluruhan" ||
        (statusWarga === "Aktif"
          ? warga.status_warga === "Aktif"
          : warga.status_warga !== "Aktif")

      return matchesSearch && matchesStatusPenduduk && matchesStatusWarga
    })

    filtered.sort((a, b) => {
      const aValue = a[sortField] || ""
      const bValue = b[sortField] || ""

      if (sortDirection === "asc") {
        return aValue.toString().localeCompare(bValue.toString(), "id", {
          numeric: true,
        })
      }
      return bValue.toString().localeCompare(aValue.toString(), "id", {
        numeric: true,
      })
    })

    return filtered
  }, [
    scopedWargaData,
    searchTerm,
    statusPenduduk,
    lockedStatusPenduduk,
    statusWarga,
    sortField,
    sortDirection,
  ])

  const totalPages = Math.ceil(filteredData.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const currentData = filteredData.slice(startIndex, endIndex)

  const totalWarga = scopedWargaData.length
  const pendudukTetap = scopedWargaData.filter(
    (w) => (w.status_kependudukan || lockedStatusPenduduk) === "Penduduk Tetap",
  ).length
  const pendudukTidakTetap = scopedWargaData.filter(
    (w) => w.status_kependudukan === "Penduduk Tidak Tetap",
  ).length

  const handleInputChange = (e) => {
    const { name, value } = e.target
    if (name === "id_kk" || name === "nama_kepala_keluarga" || name === "no_kk") {
      return
    }

    setFormData((prev) => {
      const newData = { ...prev, [name]: value }

      if (name === "status_hubungan_keluarga") {
        newData.hubungan_kk = value
        if (value !== "Lainnya") {
          newData.hubungan_lainnya = ""
        }
      }

      if (name === "status_domisili" && value === "Tinggal") {
        newData.alamat_lain = ""
      }

      return newData
    })
  }

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc")
    } else {
      setSortField(field)
      setSortDirection("asc")
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    e.stopPropagation()

    if (!loginNoKK) {
      Swal.fire({
        title: "No KK Tidak Ditemukan",
        text: "Akun yang login belum memiliki No KK yang valid.",
        icon: "warning",
        customClass: { popup: "max-h-screen overflow-y-auto" },
      })
      return
    }

    const isCreating = !editingWarga
    const selectedLevel = String(formData.level_akses || "Warga").trim()

    const trimmedPwd = String(formData.password || "")
    const trimmedRepeatPwd = String(formData.ulang_password || "")

    if (isCreating) {
      const passwordError = validatePasswordRules(trimmedPwd)
      if (passwordError) {
        Swal.fire({
          title: "Password Tidak Valid",
          text: passwordError,
          icon: "warning",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
        return
      }

      if (trimmedPwd !== trimmedRepeatPwd) {
        Swal.fire({
          title: "Password Tidak Sama",
          text: "Password dan Ulang Password harus sama.",
          icon: "warning",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
        return
      }
    } else if (canEditAkunUser && (trimmedPwd || trimmedRepeatPwd)) {
      const passwordError = validatePasswordRules(trimmedPwd)
      if (passwordError) {
        Swal.fire({
          title: "Password Tidak Valid",
          text: passwordError,
          icon: "warning",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
        return
      }

      if (trimmedPwd !== trimmedRepeatPwd) {
        Swal.fire({
          title: "Password Tidak Sama",
          text: "Password dan Ulang Password harus sama.",
          icon: "warning",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
        return
      }
    }

    const result = await Swal.fire({
      title: "Konfirmasi Simpan",
      text: `Apakah Anda yakin ingin ${
        editingWarga ? "mengubah" : "menambahkan"
      } data warga ini?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Ya, Simpan",
      cancelButtonText: "Batal",
      confirmButtonColor: "#10b981",
      cancelButtonColor: "#ef4444",
      customClass: { popup: "max-h-screen overflow-y-auto" },
    })

    if (!result.isConfirmed) return

    if (String(formData.nik || "").trim().length !== 16) {
      Swal.fire({
        title: "Error",
        text: "NIK harus 16 digit",
        icon: "error",
        customClass: { popup: "max-h-screen overflow-y-auto" },
      })
      return
    }

    if (!String(formData.no_telepon || "").startsWith("+62")) {
      Swal.fire({
        title: "Error",
        text: "Nomor telepon harus dimulai dengan +62",
        icon: "error",
        customClass: { popup: "max-h-screen overflow-y-auto" },
      })
      return
    }

    const autofill = buildKKAutofillFromSources(userKK, activeUser, loginNoKK)
    const lockedKKId = autofill.id_kk || editingWarga?.id_kk || formData.id_kk
    const lockedNamaKK =
      autofill.nama_kepala_keluarga ||
      editingWarga?.nama_kepala_keluarga ||
      formData.nama_kepala_keluarga

    const resolvedIdWarga =
      String(formData.id_warga || "").trim() ||
      (editingWarga?.id_warga
        ? String(editingWarga.id_warga).trim()
        : `${lockedKKId || "KK"}.${Date.now()}`)

    const hubunganFinal =
      lockedStatusPenduduk === "Penduduk Tetap"
        ? formData.status_hubungan_keluarga || formData.hubungan_kk || ""
        : ""

    const finalLevel =
      !isCreating && !canEditAkunUser
        ? editingWarga?.level_akses || "Warga"
        : selectedLevel

    const finalPassword =
      !isCreating && !canEditAkunUser
        ? editingWarga?.password || ""
        : trimmedPwd || editingWarga?.password || ""

    const payload = {
      ...formData,
      id_kk: lockedKKId,
      nama_kepala_keluarga: lockedNamaKK,
      alamat_tinggal: autofill.alamat_tinggal || formData.alamat_tinggal,
      no_kk: autofill.no_kk || loginNoKK,
      rt: autofill.rt || formData.rt,
      rw: autofill.rw || formData.rw,
      kelurahan: autofill.kelurahan || formData.kelurahan,
      kecamatan: autofill.kecamatan || formData.kecamatan,
      kabupaten_kota: autofill.kabupaten_kota || formData.kabupaten_kota,
      provinsi: autofill.provinsi || formData.provinsi,
      negara: autofill.negara || formData.negara,
      tanggal_terbit_kk:
        autofill.tanggal_terbit_kk || formData.tanggal_terbit_kk,
      status_kependudukan: lockedStatusPenduduk,
      pendidikan_terakhir: String(formData.pendidikan_terakhir || "").trim(),
      id_warga: resolvedIdWarga,
      level_akses: finalLevel,
      password: finalPassword,
      status_hubungan_keluarga: hubunganFinal,
      hubungan_kk: hubunganFinal,
      hubungan_lainnya:
        hubunganFinal === "Lainnya" ? formData.hubungan_lainnya || "" : "",
    }
    delete payload.ulang_password

    try {
      const now = new Date()
      if (editingWarga) {
        let linkedUserDocId = editingWarga.user_doc_id || null
        if (canEditAkunUser) {
          linkedUserDocId = await upsertUserFromWarga({
            wargaRecord: payload,
            levelAkses: finalLevel,
            password: trimmedPwd || undefined,
            now,
            existingWargaDoc: editingWarga,
            isCreate: false,
          })
        }

        await updateWarga(editingWarga.id, {
          ...payload,
          ...(linkedUserDocId ? { user_doc_id: linkedUserDocId } : {}),
          updatedAt: now,
        })
        if (canEditAkunUser) {
          await loadUsersData()
        }

        Swal.fire({
          title: "Berhasil",
          text: "Data Keluarga berhasil diperbarui",
          icon: "success",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
      } else {
        const generatedUsername = resolveUsernameFromPhoneOrRandom(
          formData.no_telepon,
        )
        const createdWargaPayload = {
          ...payload,
          username: generatedUsername,
          createdAt: now,
          updatedAt: now,
        }

        const linkedUserDocId = await upsertUserFromWarga({
          wargaRecord: createdWargaPayload,
          levelAkses: finalLevel,
          password: trimmedPwd,
          now,
          existingWargaDoc: null,
          isCreate: true,
        })

        await addWarga({
          ...createdWargaPayload,
          ...(linkedUserDocId ? { user_doc_id: linkedUserDocId } : {}),
        })
        await loadUsersData()

        Swal.fire({
          title: "Berhasil",
          text: "Data Keluarga berhasil ditambahkan",
          icon: "success",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
      }

      setShowModal(false)
      resetForm()
    } catch (error) {
      console.error("Error saving warga:", error)
      Swal.fire({
        title: "Error",
        text: "Terjadi kesalahan saat menyimpan data",
        icon: "error",
        customClass: { popup: "max-h-screen overflow-y-auto" },
      })
    }
  }

  const resetForm = () => {
    setFormData(buildLockedFormData())
    setEditingWarga(null)
    setShowPassword(false)
    setShowRepeatPassword(false)
  }

  const handleEdit = (warga) => {
    const wargaNoKKNorm = normalizeKKNumber(warga.no_kk || warga.nomor_kk)
    const matchedUser =
      usersList.find(
        (u) =>
          (warga.user_doc_id && u.id === warga.user_doc_id) ||
          (warga.id_user && u.id === warga.id_user) ||
          (wargaNoKKNorm &&
            normalizeKKNumber(u.no_kk || u.nomor_kk) === wargaNoKKNorm &&
            String(u.nama || "").trim().toLowerCase() ===
              String(warga.nama || "").trim().toLowerCase()),
      ) || null

    const autofill = buildKKAutofillFromSources(userKK, activeUser, loginNoKK)
    const resolvedHubungan = getHubunganKeluargaValue(warga)

    setShowPassword(false)
    setShowRepeatPassword(false)
    setEditingWarga(warga)
    setFormData(
      buildLockedFormData({
        ...warga,
        id_kk: autofill.id_kk || warga.id_kk || "",
        nama_kepala_keluarga:
          autofill.nama_kepala_keluarga || warga.nama_kepala_keluarga || "",
        alamat_tinggal: autofill.alamat_tinggal || warga.alamat_tinggal || "",
        rt: autofill.rt || warga.rt || "",
        rw: autofill.rw || warga.rw || "",
        kelurahan: autofill.kelurahan || warga.kelurahan || "",
        kecamatan: autofill.kecamatan || warga.kecamatan || "",
        kabupaten_kota: autofill.kabupaten_kota || warga.kabupaten_kota || "",
        provinsi: autofill.provinsi || warga.provinsi || "",
        negara: autofill.negara || warga.negara || "",
        no_kk: autofill.no_kk || warga.no_kk || loginNoKK,
        tanggal_terbit_kk:
          autofill.tanggal_terbit_kk || warga.tanggal_terbit_kk || "",
        pendidikan_terakhir: warga.pendidikan_terakhir || "",
        level_akses:
          warga.level_akses ||
          matchedUser?.level_akun ||
          matchedUser?.level ||
          "Warga",
        password: "",
        ulang_password: "",
        status_kependudukan: lockedStatusPenduduk,
        status_hubungan_keluarga: resolvedHubungan,
        hubungan_kk: resolvedHubungan,
        hubungan_lainnya: warga.hubungan_lainnya || "",
        status_domisili: warga.status_domisili || "Tinggal",
        alamat_lain: warga.alamat_lain || "",
      }),
    )
    setShowModal(true)
  }

  const handleDelete = async (warga) => {
    const result = await Swal.fire({
      title: "Konfirmasi Hapus",
      text: `Apakah Anda yakin ingin menghapus data ${warga.nama}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      customClass: { popup: "max-h-screen overflow-y-auto" },
    })

    if (result.isConfirmed) {
      try {
        await deleteWarga(warga.id)
        Swal.fire({
          title: "Berhasil",
          text: "Data Keluarga berhasil dihapus",
          icon: "success",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
      } catch (error) {
        console.error("Error deleting warga:", error)
        Swal.fire({
          title: "Error",
          text: "Terjadi kesalahan saat menghapus data",
          icon: "error",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
      }
    }
  }

  const handleCancel = async () => {
    const result = await Swal.fire({
      title: "Konfirmasi Batal",
      text: "Data yang belum disimpan akan hilang. Apakah Anda yakin ingin membatalkan?",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Batal",
      cancelButtonText: "Tidak",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      customClass: { popup: "max-h-screen overflow-y-auto" },
    })

    if (!result.isConfirmed) return
    setShowModal(false)
    resetForm()
  }

  const handleDetail = (warga) => {
    setSelectedWarga({
      ...warga,
      nama_kepala_keluarga:
        userKKInfo.nama_kepala_keluarga !== "-"
          ? userKKInfo.nama_kepala_keluarga
          : warga.nama_kepala_keluarga || "-",
      alamat_tinggal:
        userKKInfo.alamat !== "-"
          ? userKKInfo.alamat
          : warga.alamat_tinggal || "-",
      no_kk: userKKInfo.no_kk !== "-" ? userKKInfo.no_kk : loginNoKK || "-",
      status_kependudukan: warga.status_kependudukan || lockedStatusPenduduk,
      status_hubungan_keluarga: getHubunganKeluargaValue(warga) || "-",
      pendidikan_terakhir: warga.pendidikan_terakhir || "-",
      pekerjaan: warga.pekerjaan || "-",
    })
    setShowDetailModal(true)
  }

  const exportToPDF = () => {
    const printWindow = window.open("", "_blank")
    if (!printWindow) return
    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Tambah Data Keluarga</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 16px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 10px; }
            th { background-color: #f2f2f2; font-weight: bold; }
            .header { text-align: center; margin-bottom: 12px; }
            .meta { font-size: 11px; margin-bottom: 12px; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>Data Keluarga & Warga</h2>
          </div>
          <div class="meta">
            <strong>Kepala Keluarga:</strong> ${userKKInfo.nama_kepala_keluarga} |
            <strong>No KK:</strong> ${userKKInfo.no_kk} |
            <strong>Alamat:</strong> ${userKKInfo.alamat}
          </div>
          <table>
            <thead>
              <tr>
                <th>No</th>
                <th>ID Warga</th>
                <th>Nama</th>
                <th>Jenis Kelamin</th>
                <th>NIK</th>
                <th>Pendidikan Terakhir</th>
                <th>No Telepon</th>
                <th>Status Keluarga</th>
              </tr>
            </thead>
            <tbody>
              ${filteredData
                .map(
                  (warga, idx) => `
                <tr>
                  <td>${idx + 1}</td>
                  <td>${warga.id_warga || "-"}</td>
                  <td>${warga.nama || "-"}</td>
                  <td>${warga.jenis_kelamin || "-"}</td>
                  <td>${warga.nik || "-"}</td>
                  <td>${warga.pendidikan_terakhir || "-"}</td>
                  <td>${warga.no_telepon || "-"}</td>
                  <td>${getHubunganKeluargaValue(warga) || "-"}</td>
                </tr>
              `,
                )
                .join("")}
            </tbody>
          </table>
        </body>
      </html>
    `
    printWindow.document.write(htmlContent)
    printWindow.document.close()
    printWindow.print()
  }

  const exportToExcel = () => {
    const exportData = filteredData.map((warga, index) => ({
      No: index + 1,
      "ID Warga": warga.id_warga || "-",
      "Kepala Keluarga": userKKInfo.nama_kepala_keluarga,
      "No KK": userKKInfo.no_kk,
      Alamat: userKKInfo.alamat,
      Nama: warga.nama || "-",
      "Jenis Kelamin": warga.jenis_kelamin || "-",
      NIK: warga.nik || "-",
      "Pendidikan Terakhir": warga.pendidikan_terakhir || "-",
      "No Telepon": warga.no_telepon || "-",
      "Status Keluarga": getHubunganKeluargaValue(warga) || "-",
    }))

    const ws = XLSX.utils.json_to_sheet(exportData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Data Keluarga")
    XLSX.writeFile(wb, "tambah_data_keluarga.xlsx")
  }

  return (
    <div className="p-6 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Tambah Data Keluarga
          </h1>
          <p className="text-gray-600">
            Kelola anggota keluarga sesuai No. KK akun yang login
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportToPDF}
            disabled={!loginNoKK || filteredData.length === 0}
            className="bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
          >
            <FileText size={16} />
            Export PDF
          </button>
          <button
            type="button"
            onClick={exportToExcel}
            disabled={!loginNoKK || filteredData.length === 0}
            className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
          >
            <Download size={16} />
            Export Excel
          </button>
          <button
            type="button"
            disabled={!loginNoKK}
            onClick={() => {
              resetForm()
              setShowModal(true)
            }}
            className="bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
          >
            <Plus size={16} />
            Tambah Warga
          </button>
        </div>
      </div>

      {/* Ringkasan Nama Kepala Keluarga, Alamat, dan Nomor KK sesuai User Login */}
      <div className="bg-white rounded-lg shadow-sm border p-4 mb-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div className="p-2 bg-blue-100 rounded-lg text-blue-600 shrink-0">
            <User size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Nama Kepala Keluarga
            </p>
            <p className="text-sm font-bold text-gray-900 truncate mt-0.5">
              {userKKInfo.nama_kepala_keluarga}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div className="p-2 bg-emerald-100 rounded-lg text-emerald-600 shrink-0">
            <Home size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Alamat
            </p>
            <p className="text-sm font-bold text-gray-900 break-words mt-0.5">
              {userKKInfo.alamat}
            </p>
          </div>
        </div>

        <div className="flex items-start gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
          <div className="p-2 bg-indigo-100 rounded-lg text-indigo-600 shrink-0">
            <CreditCard size={20} />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-500">
              Nomor KK
            </p>
            <p className="text-sm font-bold text-gray-900 truncate mt-0.5">
              {userKKInfo.no_kk}
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status Penduduk (Terkunci)
            </label>
            <select
              value={statusPenduduk}
              disabled
              className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed"
            >
              <option value="Penduduk Tetap">Penduduk Tetap</option>
              <option value="Penduduk Tidak Tetap">Penduduk Tidak Tetap</option>
            </select>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1">
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400"
                size={20}
              />
              <input
                type="text"
                placeholder="Cari data keluarga..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-600">Show:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => setItemsPerPage(Number(e.target.value))}
              className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm border overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600"></div>
            <span className="ml-2 text-gray-600">Memuat data...</span>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort("id_warga")}
                      className="flex items-center gap-1 hover:text-gray-700"
                    >
                      ID Warga
                      {sortField === "id_warga" &&
                        (sortDirection === "asc" ? (
                          <ChevronUp size={14} />
                        ) : (
                          <ChevronDown size={14} />
                        ))}
                    </button>
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    <button
                      type="button"
                      onClick={() => handleSort("nama")}
                      className="flex items-center gap-1 hover:text-gray-700"
                    >
                      Nama
                      {sortField === "nama" &&
                        (sortDirection === "asc" ? (
                          <ChevronUp size={14} />
                        ) : (
                          <ChevronDown size={14} />
                        ))}
                    </button>
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    Jenis Kelamin
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    Alamat
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    NIK
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    Tempat
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    Tanggal Lahir
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    No Telepon
                  </th>
                  <th
                    colSpan={2}
                    className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    Tanggal
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    Status Keluarga
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r"
                  >
                    Status Domisili
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
                  >
                    AKSI
                  </th>
                </tr>
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r">
                    Terdaftar
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-r">
                    Selesai Tinggal
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {currentData.length === 0 ? (
                  <tr>
                    <td
                      colSpan={13}
                      className="px-4 py-8 text-center text-sm text-gray-500"
                    >
                      {loginNoKK
                        ? `Tidak ada data keluarga dengan No. KK ${loginNoKK}.`
                        : "No. KK pada akun login tidak ditemukan."}
                    </td>
                  </tr>
                ) : (
                  currentData.map((warga) => (
                    <tr key={warga.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.id_warga || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.nama || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.jenis_kelamin || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.alamat_tinggal || userKKInfo.alamat}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.nik || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.tempat_lahir || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.tanggal_lahir || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.no_telepon || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.tanggal_register || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.tanggal_selesai_tinggal || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {getHubunganKeluargaValue(warga) || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 border-r">
                        {warga.status_domisili || "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleEdit(warga)}
                            className="text-blue-600 hover:text-blue-800 p-1"
                            title="Edit"
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDetail(warga)}
                            className="text-green-600 hover:text-green-800 p-1"
                            title="Detail"
                          >
                            <Eye size={16} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(warga)}
                            className="text-red-600 hover:text-red-800 p-1"
                            title="Hapus"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="px-6 py-3 flex items-center justify-between border-t border-gray-200">
          <div className="text-sm text-gray-700">
            Menampilkan{" "}
            <span className="font-medium">
              {filteredData.length === 0 ? 0 : startIndex + 1}
            </span>{" "}
            sampai{" "}
            <span className="font-medium">
              {Math.min(endIndex, filteredData.length)}
            </span>{" "}
            dari <span className="font-medium">{filteredData.length}</span> data
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 border rounded-md text-sm disabled:opacity-50"
            >
              Previous
            </button>
            <span className="text-sm font-medium text-gray-700">
              {currentPage} / {totalPages || 1}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
              disabled={currentPage === totalPages || totalPages === 0}
              className="px-3 py-1.5 border rounded-md text-sm disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* Statistics */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 rounded-lg">
              <Users className="text-blue-600" size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-600">Total Anggota Keluarga</p>
              <p className="text-2xl font-bold text-gray-900">{totalWarga}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <UserCheck className="text-green-600" size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-600">Penduduk Tetap</p>
              <p className="text-2xl font-bold text-gray-900">{pendudukTetap}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border p-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-100 rounded-lg">
              <UserX className="text-orange-600" size={24} />
            </div>
            <div>
              <p className="text-sm text-gray-600">Penduduk Tidak Tetap</p>
              <p className="text-2xl font-bold text-gray-900">
                {pendudukTidakTetap}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-gray-900">
                    {editingWarga ? "Edit Data Keluarga" : "Tambah Data Keluarga"}
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      setShowModal(false)
                      resetForm()
                    }}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X size={24} />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                  <input
                    type="hidden"
                    name="id_warga"
                    value={formData.id_warga}
                  />

                  {/* ================= DATA KK (TERKUNCI SESUAI NO KK USER LOGIN) ================= */}
                  <h2 className="font-bold">DATA KK</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium">
                        Kepala Keluarga (Terkunci) *
                      </label>
                      <select
                        name="id_kk"
                        value={formData.id_kk}
                        disabled
                        className="w-full border px-3 py-2 rounded-lg bg-gray-100 text-gray-700 cursor-not-allowed"
                      >
                        <option value={formData.id_kk}>
                          {formData.nama_kepala_keluarga ||
                            userKKInfo.nama_kepala_keluarga}
                          {formData.no_kk ? ` - No KK: ${formData.no_kk}` : ""}
                        </option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm">Alamat Tinggal</label>
                      <input
                        type="text"
                        value={formData.alamat_tinggal}
                        readOnly
                        className="w-full border px-3 py-2 bg-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">RT</label>
                      <input
                        type="text"
                        name="rt"
                        value={formData.rt}
                        readOnly
                        className="w-full border px-3 py-2 bg-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">RW</label>
                      <input
                        type="text"
                        name="rw"
                        value={formData.rw}
                        readOnly
                        className="w-full border px-3 py-2 bg-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">Kelurahan</label>
                      <input
                        type="text"
                        name="kelurahan"
                        value={formData.kelurahan}
                        readOnly
                        className="w-full border px-3 py-2 bg-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">Kabupaten/Kota</label>
                      <input
                        type="text"
                        name="kabupaten_kota"
                        value={formData.kabupaten_kota}
                        readOnly
                        className="w-full border px-3 py-2 bg-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">Provinsi</label>
                      <input
                        type="text"
                        name="provinsi"
                        value={formData.provinsi}
                        readOnly
                        className="w-full border px-3 py-2 bg-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">Negara</label>
                      <input
                        type="text"
                        name="negara"
                        value={formData.negara}
                        readOnly
                        className="w-full border px-3 py-2 bg-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">No KK</label>
                      <input
                        type="text"
                        name="no_kk"
                        value={formData.no_kk}
                        readOnly
                        className="w-full border px-3 py-2 bg-gray-100"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">Tanggal Terbit KK</label>
                      <input
                        type="date"
                        name="tanggal_terbit_kk"
                        value={formData.tanggal_terbit_kk}
                        readOnly
                        className="w-full border px-3 py-2 bg-gray-100"
                      />
                    </div>
                  </div>

                  {/* ================= DATA WARGA ================= */}
                  <h2 className="font-bold">DATA KELUARGA</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm">Nama *</label>
                      <input
                        type="text"
                        name="nama"
                        value={formData.nama}
                        onChange={handleInputChange}
                        required
                        className="w-full border px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">Jenis Kelamin *</label>
                      <select
                        name="jenis_kelamin"
                        value={formData.jenis_kelamin}
                        onChange={handleInputChange}
                        required
                        className="w-full border px-3 py-2 bg-white"
                      >
                        <option value="Laki-laki">Laki-laki</option>
                        <option value="Perempuan">Perempuan</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm">NIK (16 digit) *</label>
                      <input
                        type="text"
                        name="nik"
                        value={formData.nik}
                        onChange={handleInputChange}
                        maxLength={16}
                        pattern="[0-9]{16}"
                        required
                        className="w-full border px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">Tempat Lahir *</label>
                      <input
                        type="text"
                        name="tempat_lahir"
                        value={formData.tempat_lahir}
                        onChange={handleInputChange}
                        required
                        className="w-full border px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">Tanggal Lahir *</label>
                      <input
                        type="date"
                        name="tanggal_lahir"
                        value={formData.tanggal_lahir}
                        onChange={handleInputChange}
                        required
                        className="w-full border px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="block text-sm">Agama *</label>
                      <select
                        name="agama"
                        value={formData.agama}
                        onChange={handleInputChange}
                        required
                        className="w-full border px-3 py-2 bg-white"
                      >
                        <option value="Islam">Islam</option>
                        <option value="Kristen">Kristen</option>
                        <option value="Katholik">Katholik</option>
                        <option value="Hindu">Hindu</option>
                        <option value="Budha">Budha</option>
                        <option value="Kepercayaan">Kepercayaan</option>
                        <option value="Lain-Lain">Lain-Lain</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm">Pendidikan Terakhir *</label>
                      <select
                        name="pendidikan_terakhir"
                        value={formData.pendidikan_terakhir}
                        onChange={handleInputChange}
                        required
                        className="w-full border px-3 py-2 bg-white"
                      >
                        <option value="">Pilih</option>
                        {PENDIDIKAN_TERAKHIR_OPTIONS.map((pendidikan) => (
                          <option key={pendidikan} value={pendidikan}>
                            {pendidikan}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm">Pekerjaan *</label>
                      <select
                        name="pekerjaan"
                        value={formData.pekerjaan}
                        onChange={handleInputChange}
                        required
                        className="w-full border px-3 py-2 bg-white"
                      >
                        <option value="">Pilih</option>
                        {formData.pekerjaan &&
                          !pekerjaanData.some(
                            (job) => job.nama_pekerjaan === formData.pekerjaan,
                          ) && (
                            <option value={formData.pekerjaan}>
                              {formData.pekerjaan}
                            </option>
                          )}
                        {pekerjaanData.map((job) => (
                          <option key={job.id} value={job.nama_pekerjaan}>
                            {job.nama_pekerjaan}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm">No Telepon *</label>
                      <input
                        type="text"
                        name="no_telepon"
                        value={formData.no_telepon}
                        onChange={handleInputChange}
                        placeholder="+62xxxxx"
                        required
                        className="w-full border px-3 py-2"
                      />
                    </div>
                  </div>

                  {/* ================= AKUN USER (HANYA TAMBAH ATAU EDIT OLEH KETUA RT / SEKRETARIS RT) ================= */}
                  {showAkunUserSection && (
                    <>
                      <h2 className="font-bold">AKUN USER</h2>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Level Akses
                          </label>
                          <select
                            name="level_akses"
                            value={formData.level_akses || "Warga"}
                            onChange={handleInputChange}
                            className="w-full border px-3 py-2 rounded-lg bg-white focus:ring-2 focus:ring-blue-500"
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
                            Password{" "}
                            {editingWarga ? "(Kosongkan jika tidak diubah)" : "*"}
                          </label>
                          <div className="relative">
                            <input
                              required={!editingWarga}
                              type={showPassword ? "text" : "password"}
                              maxLength={15}
                              name="password"
                              value={formData.password}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  password: e.target.value.slice(0, 15),
                                }))
                              }
                              className="w-full border px-3 py-2 pr-10 rounded-lg focus:ring-2 focus:ring-blue-500"
                              placeholder="Maks. 15 karakter (Aa1!)"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((prev) => !prev)}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            >
                              {showPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>

                        <div className="md:col-span-2">
                          <label className="block text-sm font-medium text-gray-700 mb-1">
                            Ulang Password{" "}
                            {editingWarga ? "(Kosongkan jika tidak diubah)" : "*"}
                          </label>
                          <div className="relative">
                            <input
                              required={!editingWarga}
                              type={showRepeatPassword ? "text" : "password"}
                              maxLength={15}
                              name="ulang_password"
                              value={formData.ulang_password}
                              onChange={(e) =>
                                setFormData((prev) => ({
                                  ...prev,
                                  ulang_password: e.target.value.slice(0, 15),
                                }))
                              }
                              className="w-full border px-3 py-2 pr-10 rounded-lg focus:ring-2 focus:ring-blue-500"
                              placeholder="Ulangi password"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setShowRepeatPassword((prev) => !prev)
                              }
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                            >
                              {showRepeatPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    </>
                  )}

                  {/* ================= STATUS KEPENDUDUKAN ================= */}
                  <h2 className="font-bold">STATUS KEPENDUDUKAN</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm">Kewarganegaraan *</label>
                      <select
                        name="kewarganegaraan"
                        value={formData.kewarganegaraan}
                        onChange={handleInputChange}
                        className="w-full border px-3 py-2 bg-white"
                      >
                        <option value="WNI">WNI</option>
                        <option value="WNA">WNA</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm">Status Perkawinan *</label>
                      <select
                        name="status_perkawinan"
                        value={formData.status_perkawinan}
                        onChange={handleInputChange}
                        className="w-full border px-3 py-2 bg-white"
                      >
                        <option value="Belum Kawin">Belum Kawin</option>
                        <option value="Kawin">Kawin</option>
                        <option value="Janda">Janda</option>
                        <option value="Duda">Duda</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm">
                        Status Kependudukan (Terkunci)
                      </label>
                      <input
                        type="text"
                        name="status_kependudukan"
                        value={formData.status_kependudukan}
                        readOnly
                        className="w-full border px-3 py-2 bg-gray-100"
                      />
                    </div>
                    {formData.status_kependudukan === "Penduduk Tetap" && (
                      <>
                        <div>
                          <label className="block text-sm">
                            Status Hubungan dalam Keluarga *
                          </label>
                          <select
                            name="status_hubungan_keluarga"
                            value={formData.status_hubungan_keluarga}
                            onChange={handleInputChange}
                            className="w-full border px-3 py-2 bg-white"
                          >
                            <option value="">Pilih</option>
                            <option value="Kepala Keluarga">
                              Kepala Keluarga
                            </option>
                            <option value="Suami">Suami</option>
                            <option value="Istri">Istri</option>
                            <option value="Anak">Anak</option>
                            <option value="Orang Tua">Orang Tua</option>
                            <option value="Lainnya">Lainnya</option>
                          </select>
                        </div>
                        {formData.status_hubungan_keluarga === "Lainnya" && (
                          <div>
                            <label className="block text-sm">
                              Hubungan dengan Kepala Keluarga
                            </label>
                            <select
                              name="hubungan_lainnya"
                              value={formData.hubungan_lainnya}
                              onChange={handleInputChange}
                              className="w-full border px-3 py-2 bg-white"
                            >
                              <option value="">Pilih</option>
                              <option value="Saudara">Saudara</option>
                              <option value="Teman">Teman</option>
                              <option value="Pegawai ART">Pegawai ART</option>
                            </select>
                          </div>
                        )}
                      </>
                    )}
                    <div>
                      <label className="block text-sm">
                        Tanggal Registrasi *
                      </label>
                      <input
                        type="date"
                        name="tanggal_register"
                        value={formData.tanggal_register}
                        onChange={handleInputChange}
                        required
                        className="w-full border px-3 py-2"
                      />
                    </div>
                  </div>

                  {/* ================= STATUS DOMISILI ================= */}
                  <h2 className="font-bold">STATUS DOMISILI</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm">Status Domisili *</label>
                      <select
                        name="status_domisili"
                        value={formData.status_domisili}
                        onChange={handleInputChange}
                        className="w-full border px-3 py-2 bg-white"
                      >
                        <option value="Tinggal">Sesuai Alamat</option>
                        <option value="Meninggal">Meninggal</option>
                        <option value="Tinggal diluar kota/wilayah lain">
                          Merantau
                        </option>
                        <option value="Pindah">Pindah</option>
                      </select>
                    </div>
                    {formData.status_domisili !== "Tinggal" && (
                      <div className="md:col-span-2">
                        <label className="block text-sm">
                          Alamat Selama Tinggal di Lokasi Lain / Keterangan Lain
                        </label>
                        <textarea
                          name="alamat_lain"
                          value={formData.alamat_lain}
                          onChange={handleInputChange}
                          rows={3}
                          className="w-full border px-3 py-2"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-3 pt-6">
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="px-4 py-2 border rounded-lg"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 bg-green-600 text-white rounded-lg"
                    >
                      Simpan
                    </button>
                  </div>
                </form>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Detail Modal */}
      <AnimatePresence>
        {showDetailModal && selectedWarga && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-gray-900">
                    Detail Data Keluarga
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowDetailModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X size={24} />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-gray-900">
                  <p>
                    <strong>Kepala Keluarga:</strong>{" "}
                    {selectedWarga.nama_kepala_keluarga || "-"}
                  </p>
                  <p>
                    <strong>No KK:</strong> {selectedWarga.no_kk || "-"}
                  </p>
                  <p className="md:col-span-2">
                    <strong>Alamat:</strong>{" "}
                    {selectedWarga.alamat_tinggal || "-"}
                  </p>
                  <p>
                    <strong>ID Warga:</strong> {selectedWarga.id_warga || "-"}
                  </p>
                  <p>
                    <strong>Nama:</strong> {selectedWarga.nama || "-"}
                  </p>
                  <p>
                    <strong>Jenis Kelamin:</strong>{" "}
                    {selectedWarga.jenis_kelamin || "-"}
                  </p>
                  <p>
                    <strong>NIK:</strong> {selectedWarga.nik || "-"}
                  </p>
                  <p>
                    <strong>Tempat / Tanggal Lahir:</strong>{" "}
                    {selectedWarga.tempat_lahir || "-"},{" "}
                    {selectedWarga.tanggal_lahir || "-"}
                  </p>
                  <p>
                    <strong>Pendidikan Terakhir:</strong>{" "}
                    {selectedWarga.pendidikan_terakhir || "-"}
                  </p>
                  <p>
                    <strong>No Telepon:</strong>{" "}
                    {selectedWarga.no_telepon || "-"}
                  </p>
                  <p>
                    <strong>Status Kependudukan:</strong>{" "}
                    {selectedWarga.status_kependudukan || "-"}
                  </p>
                  <p>
                    <strong>Status Hubungan Keluarga:</strong>{" "}
                    {selectedWarga.status_hubungan_keluarga || "-"}
                  </p>
                </div>

                <div className="flex justify-end gap-3 pt-6">
                  <button
                    type="button"
                    onClick={() => setShowDetailModal(false)}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export default TambahDataWargaPage