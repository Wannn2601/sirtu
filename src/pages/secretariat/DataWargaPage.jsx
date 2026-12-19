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
  "S3",
  "S2",
  "S1",
  "D IV",
  "D III",
  "SMA",
  "SMP",
  "SD",
  "Tidak sekolah",
]

const normalizePhoneToPlus62 = (phone) => {
  const raw = String(phone || "").trim()
  if (!raw) return ""

  const digits = raw.replace(/\D/g, "")
  if (!digits) return raw.startsWith("+") ? "+" : ""

  if (digits.startsWith("0")) {
    return `+62${digits.slice(1)}`
  }
  if (digits.startsWith("62")) {
    return `+${digits}`
  }
  return `+62${digits}`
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
  const normalizedPhone = normalizePhoneToPlus62(phone)
  const digitsOnly = normalizedPhone.replace(/\D/g, "")
  if (digitsOnly.length >= 6) {
    return normalizedPhone
  }
  return generateRandom8Chars()
}

const validatePasswordRules = (pwd) => {
  const value = String(pwd || "")
  if (!value) {
    return "Password wajib diisi."
  }
  if (value.length > 15) {
    return "Password maksimal 15 karakter."
  }
  if (!/[A-Z]/.test(value)) {
    return "Password harus mengandung minimal 1 huruf besar."
  }
  if (!/[a-z]/.test(value)) {
    return "Password harus mengandung minimal 1 huruf kecil."
  }
  if (!/[0-9]/.test(value)) {
    return "Password harus mengandung minimal 1 angka."
  }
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

const isAllowedToEditWargaAndUsers = (userObj) => {
  const rawRoles = [
    userObj?.level_akun,
    userObj?.level_akses,
    userObj?.level,
    userObj?.role,
  ]
    .map((v) => String(v || "").trim().toLowerCase())
    .filter(Boolean)

  if (rawRoles.length === 0) return false

  return rawRoles.some(
    (r) =>
      r === "superadmin" ||
      r === "super admin" ||
      r === "pak rt" ||
      r === "ketua rt" ||
      r === "rt" ||
      r === "sekretaris" ||
      r === "sekretaris rt" ||
      r === "sekretaris pkk",
  )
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
  status_kependudukan: "",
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

const DataWargaPage = () => {
  const { state } = useAppState()

  const [wargaData, setWargaData] = useState([])
  const [kkData, setKkData] = useState([])
  const [usersList, setUsersList] = useState([])
  const [pekerjaanData, setPekerjaanData] = useState([])
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const [showRepeatPassword, setShowRepeatPassword] = useState(false)

  // State management
  const [searchTerm, setSearchTerm] = useState("")
  const [statusPenduduk, setStatusPenduduk] = useState("Keseluruhan")
  const [statusWarga, setStatusWarga] = useState("Aktif")
  const [agamaFilter, setAgamaFilter] = useState("Keseluruhan")
  const [statusDomisili, setStatusDomisili] = useState("Keseluruhan")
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

  const canEditWargaAndUsers = useMemo(
    () => isAllowedToEditWargaAndUsers(activeUser),
    [activeUser],
  )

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

  const validateLevelAksesLimit = (selectedLevel, targetWargaDoc = null) => {
    const level = String(selectedLevel || "Warga").trim()
    if (level === "Warga") return ""

    const activeClientId = String(
      state?.auth?.idClient || activeUser?.id_client || "",
    ).trim()

    const matchesClient = (recordClientId) => {
      if (!activeClientId) return true
      return String(recordClientId || "").trim() === activeClientId
    }

    const editingWargaId = targetWargaDoc?.id
    const editingLinkedUserId =
      targetWargaDoc?.user_doc_id || targetWargaDoc?.id_user

    const wargaCountByLevel = (lvl) =>
      wargaData.filter(
        (item) =>
          item.id !== editingWargaId &&
          matchesClient(item.id_client) &&
          String(item.level_akses || "").trim() === lvl,
      ).length

    const userCountByLevel = (lvl) =>
      usersList.filter((u) => {
        if (!matchesClient(u.id_client)) return false
        if (editingLinkedUserId && u.id === editingLinkedUserId) return false
        if (
          targetWargaDoc &&
          String(u.nama || "").trim().toLowerCase() ===
            String(targetWargaDoc.nama || "").trim().toLowerCase() &&
          String(u.no_kk || "").trim() ===
            String(targetWargaDoc.no_kk || "").trim()
        ) {
          return false
        }
        const uLvl = String(u.level_akun || u.level || "")
          .trim()
          .toLowerCase()
        return uLvl === lvl.toLowerCase()
      }).length

    if (level === "Ketua RT" || level === "Ketua PKK") {
      const total = wargaCountByLevel(level) + userCountByLevel(level)
      if (total >= 1) {
        return `Level ${level} dalam 1 klient tidak boleh lebih dari 1.`
      }
    }

    if (
      level === "Sekretaris RT" ||
      level === "Sekretaris PKK" ||
      level === "Bendahara RT" ||
      level === "Bendahara PKK"
    ) {
      const total = wargaCountByLevel(level) + userCountByLevel(level)
      if (total >= 2) {
        return `Level ${level} (Sekretaris & Bendahara) dalam klient tidak boleh lebih dari 2.`
      }
    }

    return ""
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
    const hpClean = normalizePhoneToPlus62(wargaRecord?.no_telepon)
    const username =
      existingWargaDoc?.username ||
      wargaRecord?.username ||
      resolveUsernameFromPhoneOrRandom(hpClean)
    const levelLabel = String(levelAkses || "Warga").trim()
    const levelLower = levelLabel.toLowerCase()
    const alamatLengkap = String(wargaRecord?.alamat_tinggal || "").trim()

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
          (wargaRecord?.id_kk &&
            u.id_kk === wargaRecord.id_kk &&
            String(u.nama || "").trim().toLowerCase() ===
              namaClean.toLowerCase()) ||
          (wargaRecord?.no_kk &&
            u.no_kk === wargaRecord.no_kk &&
            String(u.nama || "").trim().toLowerCase() ===
              namaClean.toLowerCase()),
      ) || null

    const resolvedPassword = String(
      password ||
        matchedUser?.password ||
        existingWargaDoc?.password ||
        "",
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

  const findMatchingKK = (warga, listKK = kkData) => {
    if (!warga || !Array.isArray(listKK) || listKK.length === 0) return null

    const targetIdKK = extractKKIdFromWarga(warga)
    const targetNoKK = String(warga.no_kk || "").trim()
    const targetNamaKK = String(
      warga.nama_kepala_keluarga ||
        (getHubunganKeluargaValue(warga) === "Kepala Keluarga"
          ? warga.nama
          : ""),
    )
      .trim()
      .toLowerCase()

    return (
      listKK.find((kk) => {
        const kkKey = getKKKey(kk)
        const docId = String(kk.id || "").trim()
        const fieldIdKK = String(kk.id_kk || "").trim()

        if (
          targetIdKK &&
          (kkKey === targetIdKK ||
            docId === targetIdKK ||
            fieldIdKK === targetIdKK)
        ) {
          return true
        }
        if (targetNoKK && String(kk.nomor_kk || "").trim() === targetNoKK) {
          return true
        }
        if (
          targetNamaKK &&
          String(kk.nama_kepala_keluarga || "")
            .trim()
            .toLowerCase() === targetNamaKK
        ) {
          return true
        }
        return false
      }) || null
    )
  }

  const filteredData = useMemo(() => {
    const filtered = wargaData.filter((warga) => {
      const matchesSearch = Object.values(warga).some((value) =>
        value?.toString().toLowerCase().includes(searchTerm.toLowerCase()),
      )

      const matchesStatusPenduduk =
        statusPenduduk === "Keseluruhan" ||
        warga.status_kependudukan === statusPenduduk

      const matchesStatusWarga =
        statusWarga === "Keseluruhan" ||
        (statusWarga === "Aktif"
          ? warga.status_warga === "Aktif"
          : warga.status_warga !== "Aktif")

      const matchesAgama =
        agamaFilter === "Keseluruhan" || warga.agama === agamaFilter

      const matchesStatusDomisili =
        statusDomisili === "Keseluruhan" ||
        warga.status_domisili === statusDomisili

      return (
        matchesSearch &&
        matchesStatusPenduduk &&
        matchesStatusWarga &&
        matchesAgama &&
        matchesStatusDomisili
      )
    })

    filtered.sort((a, b) => {
      const aValue = a[sortField] || ""
      const bValue = b[sortField] || ""

      if (sortDirection === "asc") {
        return aValue.toString().localeCompare(bValue.toString(), "id", {
          numeric: true,
        })
      } else {
        return bValue.toString().localeCompare(aValue.toString(), "id", {
          numeric: true,
        })
      }
    })

    return filtered
  }, [
    wargaData,
    searchTerm,
    statusPenduduk,
    statusWarga,
    agamaFilter,
    statusDomisili,
    sortField,
    sortDirection,
  ])

  const totalPages = Math.ceil(filteredData.length / itemsPerPage)
  const startIndex = (currentPage - 1) * itemsPerPage
  const endIndex = startIndex + itemsPerPage
  const currentData = filteredData.slice(startIndex, endIndex)

  const totalWarga = wargaData.length
  const pendudukTetap = wargaData.filter(
    (w) => w.status_kependudukan === "Penduduk Tetap",
  ).length
  const pendudukTidakTetap = wargaData.filter(
    (w) => w.status_kependudukan === "Penduduk Tidak Tetap",
  ).length

  const handleInputChange = (e) => {
    const { name, value } = e.target
    setFormData((prev) => {
      const newData = { ...prev, [name]: value }

      if (name === "id_kk") {
        const selectedKK = kkData.find((kk) => getKKKey(kk) === value)
        if (selectedKK) {
          const kkKey = getKKKey(selectedKK)
          newData.id_kk = kkKey
          newData.nama_kepala_keluarga = selectedKK.nama_kepala_keluarga || ""
          newData.no_kk = selectedKK.nomor_kk || ""
          newData.alamat_tinggal = [
            String(selectedKK.alamat || "").trim(),
            selectedKK.no_rumah ? `No ${String(selectedKK.no_rumah).trim()}` : "",
          ]
            .filter(Boolean)
            .join(", ")

          newData.rt = selectedKK.rt || ""
          newData.rw = selectedKK.rw || ""
          newData.kelurahan = selectedKK.kelurahan || ""
          newData.kecamatan = selectedKK.kecamatan || ""
          newData.kabupaten_kota = selectedKK.kabupaten_kota || ""
          newData.provinsi = selectedKK.provinsi || ""
          newData.negara = selectedKK.negara || ""
          newData.tanggal_terbit_kk = selectedKK.tanggal_terbit || ""

          newData.status_kependudukan =
            selectedKK.status_kk === "Tetap"
              ? "Penduduk Tetap"
              : "Penduduk Tidak Tetap"

          if (selectedKK.tanggal_daftar_kk) {
            newData.tanggal_register = selectedKK.tanggal_daftar_kk
          }

          if (!editingWarga) {
            const existingIds = wargaData
              .filter((w) => w.id_kk === kkKey)
              .map((w) =>
                Number.parseInt(String(w.id_warga || "").split(".")[1], 10),
              )
              .filter((n) => Number.isFinite(n))
              .sort((a, b) => b - a)

            const nextNumber = existingIds.length > 0 ? existingIds[0] + 1 : 1
            newData.id_warga = `${kkKey}.${nextNumber.toString().padStart(2, "0")}`
          }
        }
      }

      if (name === "status_hubungan_keluarga") {
        newData.hubungan_kk = value
        if (
          value === "Kepala Keluarga" &&
          newData.nama &&
          !newData.nama_kepala_keluarga
        ) {
          newData.nama_kepala_keluarga = newData.nama
        }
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

    const isCreating = !editingWarga

    if (!isCreating && !canEditWargaAndUsers) {
      Swal.fire({
        title: "Akses Ditolak",
        text: "Hanya superadmin, pak rt, dan sekretaris yang dapat mengedit data warga dan menyinkronkan ke data users.",
        icon: "error",
        customClass: { popup: "max-h-screen overflow-y-auto" },
      })
      return
    }

    const selectedLevel = String(formData.level_akses || "Warga").trim()
    const levelLimitError = validateLevelAksesLimit(selectedLevel, editingWarga)
    if (levelLimitError) {
      Swal.fire({
        title: "Peringatan",
        text: levelLimitError,
        icon: "warning",
        customClass: { popup: "max-h-screen overflow-y-auto" },
      })
      return
    }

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
    } else if (trimmedPwd || trimmedRepeatPwd) {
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
      customClass: {
        popup: "max-h-screen overflow-y-auto",
      },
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

    const normalizedPhone = normalizePhoneToPlus62(formData.no_telepon)

    if (!normalizedPhone.startsWith("+62")) {
      Swal.fire({
        title: "Error",
        text: "Nomor telepon harus dimulai dengan +62",
        icon: "error",
        customClass: { popup: "max-h-screen overflow-y-auto" },
      })
      return
    }

    const resolvedIdWarga =
      String(formData.id_warga || "").trim() ||
      (editingWarga?.id_warga
        ? String(editingWarga.id_warga).trim()
        : `${formData.id_kk || "KK"}.${Date.now()}`)

    if (!editingWarga) {
      const existingWarga = wargaData.find(
        (w) => w.id_warga === resolvedIdWarga,
      )
      if (existingWarga) {
        Swal.fire({
          title: "Error",
          text: "ID Warga sudah digunakan, silahkan buat ID lain atau batal.",
          icon: "error",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
        return
      }
    }

    const hubunganFinal =
      formData.status_kependudukan === "Penduduk Tetap"
        ? formData.status_hubungan_keluarga || formData.hubungan_kk || ""
        : ""

    const finalPassword = trimmedPwd || editingWarga?.password || ""

    const payload = {
      ...formData,
      no_telepon: normalizedPhone,
      id_warga: resolvedIdWarga,
      level_akses: selectedLevel,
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
        const linkedUserDocId = await upsertUserFromWarga({
          wargaRecord: payload,
          levelAkses: selectedLevel,
          password: trimmedPwd || undefined,
          now,
          existingWargaDoc: editingWarga,
          isCreate: false,
        })

        await updateWarga(editingWarga.id, {
          ...payload,
          ...(linkedUserDocId ? { user_doc_id: linkedUserDocId } : {}),
          updatedAt: now,
        })
        await loadUsersData()

        Swal.fire({
          title: "Berhasil",
          text: "Data warga dan data users berhasil diperbarui",
          icon: "success",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
      } else {
        const generatedUsername = resolveUsernameFromPhoneOrRandom(
          normalizedPhone,
        )
        const createdWargaPayload = {
          ...payload,
          username: generatedUsername,
          createdAt: now,
          updatedAt: now,
        }

        const linkedUserDocId = await upsertUserFromWarga({
          wargaRecord: createdWargaPayload,
          levelAkses: selectedLevel,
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
          text: "Data warga dan data users berhasil ditambahkan",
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
    setFormData(createInitialFormData())
    setEditingWarga(null)
    setShowPassword(false)
    setShowRepeatPassword(false)
  }

  const handleEdit = async (warga) => {
    if (!canEditWargaAndUsers) {
      Swal.fire({
        title: "Akses Ditolak",
        text: "Hanya superadmin, pak rt, dan sekretaris yang dapat mengedit data warga dan menyinkronkan ke data users.",
        icon: "error",
        customClass: { popup: "max-h-screen overflow-y-auto" },
      })
      return
    }

    let latestKKData = kkData
    if (!Array.isArray(latestKKData) || latestKKData.length === 0) {
      try {
        const freshKK = await firestoreService.getAll("kkData")
        if (Array.isArray(freshKK)) {
          latestKKData = freshKK
          setKkData(freshKK)
        }
      } catch (err) {
        console.error("Error reloading kkData on edit:", err)
      }
    }

    let latestUsersList = usersList
    if (!Array.isArray(latestUsersList) || latestUsersList.length === 0) {
      try {
        const freshUsers = await firestoreService.getAll("users")
        if (Array.isArray(freshUsers)) {
          latestUsersList = freshUsers
          setUsersList(freshUsers)
        }
      } catch (err) {
        console.error("Error reloading users on edit:", err)
      }
    }

    const matchedKK = findMatchingKK(warga, latestKKData)
    const matchedUser =
      latestUsersList.find(
        (u) =>
          (warga.user_doc_id && u.id === warga.user_doc_id) ||
          (warga.id_user && u.id === warga.id_user) ||
          (warga.id_kk &&
            u.id_kk === warga.id_kk &&
            String(u.nama || "").trim().toLowerCase() ===
              String(warga.nama || "").trim().toLowerCase()) ||
          (warga.no_kk &&
            u.no_kk === warga.no_kk &&
            String(u.nama || "").trim().toLowerCase() ===
              String(warga.nama || "").trim().toLowerCase()),
      ) || null

    const resolvedHubungan = getHubunganKeluargaValue(warga)
    const resolvedKKKey = matchedKK
      ? getKKKey(matchedKK)
      : extractKKIdFromWarga(warga)

    const resolvedNamaKK =
      warga.nama_kepala_keluarga ||
      matchedKK?.nama_kepala_keluarga ||
      (resolvedHubungan === "Kepala Keluarga" ? warga.nama : "")

    const resolvedStatusKependudukan =
      warga.status_kependudukan ||
      (matchedKK?.status_kk === "Tetap"
        ? "Penduduk Tetap"
        : matchedKK
          ? "Penduduk Tidak Tetap"
          : "")

    setShowPassword(false)
    setShowRepeatPassword(false)
    setEditingWarga(warga)
    setFormData({
      ...createInitialFormData(),
      ...warga,
      no_telepon: normalizePhoneToPlus62(warga.no_telepon) || "+62",
      id_kk: resolvedKKKey,
      nama_kepala_keluarga: resolvedNamaKK,
      alamat_tinggal:
        warga.alamat_tinggal ||
        (matchedKK
          ? [
              String(matchedKK.alamat || "").trim(),
              matchedKK.no_rumah ? `No ${String(matchedKK.no_rumah).trim()}` : "",
            ]
              .filter(Boolean)
              .join(", ")
          : ""),
      rt: warga.rt || matchedKK?.rt || "",
      rw: warga.rw || matchedKK?.rw || "",
      kelurahan: warga.kelurahan || matchedKK?.kelurahan || "",
      kecamatan: warga.kecamatan || matchedKK?.kecamatan || "",
      kabupaten_kota: warga.kabupaten_kota || matchedKK?.kabupaten_kota || "",
      provinsi: warga.provinsi || matchedKK?.provinsi || "",
      negara: warga.negara || matchedKK?.negara || "",
      no_kk: warga.no_kk || matchedKK?.nomor_kk || "",
      tanggal_terbit_kk:
        warga.tanggal_terbit_kk || matchedKK?.tanggal_terbit || "",
      level_akses:
        warga.level_akses || matchedUser?.level_akun || matchedUser?.level || "Warga",
      password: "",
      ulang_password: "",
      jenis_kelamin: warga.jenis_kelamin || "Laki-laki",
      agama: warga.agama || "Islam",
      pendidikan_terakhir: warga.pendidikan_terakhir || "",
      pekerjaan: warga.pekerjaan || "",
      kewarganegaraan: warga.kewarganegaraan || "WNI",
      status_perkawinan: warga.status_perkawinan || "Belum Kawin",
      status_kependudukan: resolvedStatusKependudukan,
      status_hubungan_keluarga: resolvedHubungan,
      hubungan_kk: resolvedHubungan,
      hubungan_lainnya: warga.hubungan_lainnya || "",
      status_domisili: warga.status_domisili || "Tinggal",
      alamat_lain: warga.alamat_lain || "",
    })
    setShowModal(true)
  }

  const handleDelete = async (warga) => {
    if (!canEditWargaAndUsers) {
      Swal.fire({
        title: "Error",
        text: "Hanya superadmin, pak rt, dan sekretaris yang dapat menghapus data",
        icon: "error",
        customClass: { popup: "max-h-screen overflow-y-auto" },
      })
      return
    }

    const result = await Swal.fire({
      title: "Konfirmasi Hapus",
      text: `Apakah Anda yakin ingin menghapus data ${warga.nama}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#dc2626",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      customClass: {
        popup: "max-h-screen overflow-y-auto",
      },
    })

    if (result.isConfirmed) {
      try {
        await deleteWarga(warga.id)
        Swal.fire({
          title: "Berhasil",
          text: "Data warga berhasil dihapus",
          icon: "success",
          customClass: { popup: "max-h-screen overflow-y-auto" },
        })
      } catch (error) {
        console.error("[v0] Error deleting warga:", error)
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
    const hasUnsavedData = Object.values(formData).some(
      (value) => value !== "" && value !== null && value !== undefined,
    )

    if (hasUnsavedData) {
      const result = await Swal.fire({
        title: "Konfirmasi Batal",
        text: "Data yang belum disimpan akan hilang. Apakah Anda yakin ingin membatalkan?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonText: "Ya, Batal",
        cancelButtonText: "Tidak",
        confirmButtonColor: "#ef4444",
        cancelButtonColor: "#6b7280",
        customClass: {
          popup: "max-h-screen overflow-y-auto",
        },
      })

      if (!result.isConfirmed) return
    }

    setShowModal(false)
    resetForm()
  }

  const handleDetail = (warga) => {
    const matchedKK = findMatchingKK(warga)
    const resolvedHubungan = getHubunganKeluargaValue(warga)

    setSelectedWarga({
      ...warga,
      no_telepon: normalizePhoneToPlus62(warga.no_telepon) || "-",
      nama_kepala_keluarga:
        warga.nama_kepala_keluarga ||
        matchedKK?.nama_kepala_keluarga ||
        (resolvedHubungan === "Kepala Keluarga" ? warga.nama : "-"),
      alamat_tinggal:
        warga.alamat_tinggal ||
        (matchedKK
          ? [
              String(matchedKK.alamat || "").trim(),
              matchedKK.no_rumah ? `No ${String(matchedKK.no_rumah).trim()}` : "",
            ]
              .filter(Boolean)
              .join(", ")
          : "-"),
      rt: warga.rt || matchedKK?.rt || "-",
      rw: warga.rw || matchedKK?.rw || "-",
      kelurahan: warga.kelurahan || matchedKK?.kelurahan || "-",
      kabupaten_kota: warga.kabupaten_kota || matchedKK?.kabupaten_kota || "-",
      provinsi: warga.provinsi || matchedKK?.provinsi || "-",
      negara: warga.negara || matchedKK?.negara || "-",
      no_kk: warga.no_kk || matchedKK?.nomor_kk || "-",
      tanggal_terbit_kk:
        warga.tanggal_terbit_kk || matchedKK?.tanggal_terbit || "-",
      status_kependudukan:
        warga.status_kependudukan ||
        (matchedKK?.status_kk === "Tetap"
          ? "Penduduk Tetap"
          : matchedKK
            ? "Penduduk Tidak Tetap"
            : "-"),
      status_hubungan_keluarga: resolvedHubungan || "-",
      pendidikan_terakhir: warga.pendidikan_terakhir || "-",
      pekerjaan: warga.pekerjaan || "-",
    })
    setShowDetailModal(true)
  }

  const exportToPDF = () => {
    const printWindow = window.open("", "_blank")
    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Data Warga</title>
          <style>
            body { font-family: Arial, sans-serif; margin: 20px; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; }
            th, td { border: 1px solid #ddd; padding: 8px; text-align: left; font-size: 10px; }
            th { background-color: #f2f2f2; font-weight: bold; }
            .header { text-align: center; margin-bottom: 20px; }
            .sub-header { text-align: center; color: #666; }
          </style>
        </head>
        <body>
          <div class="header">
            <h2>Data Warga</h2>
            <p class="sub-header">Kelola data warga RT</p>
          </div>
          <table>
            <thead>
              <tr>
                <th rowspan="2">No</th>
                <th rowspan="2">ID Warga</th>
                <th rowspan="2">Nama</th>
                <th rowspan="2">Jenis Kelamin</th>
                <th rowspan="2">Alamat</th>
                <th rowspan="2">NIK</th>
                <th rowspan="2">Tempat</th>
                <th rowspan="2">Tanggal Lahir</th>
                <th rowspan="2">Pendidikan Terakhir</th>
                <th rowspan="2">No Telepon</th>
                <th colspan="2">Tanggal</th>
                <th rowspan="2">Status Keluarga</th>
                <th rowspan="2">Status Domisili</th>
              </tr>
              <tr>
                <th>Terdaftar</th>
                <th>Selesai Tinggal</th>
              </tr>
            </thead>
            <tbody>
              ${filteredData
                .map(
                  (warga, index) => `
                <tr>
                  <td>${index + 1}</td>
                  <td>${warga.id_warga || "-"}</td>
                  <td>${warga.nama || "-"}</td>
                  <td>${warga.jenis_kelamin || "-"}</td>
                  <td>${warga.alamat_tinggal || "-"}</td>
                  <td>${warga.nik || "-"}</td>
                  <td>${warga.tempat_lahir || "-"}</td>
                  <td>${warga.tanggal_lahir || "-"}</td>
                  <td>${warga.pendidikan_terakhir || "-"}</td>
                  <td>${normalizePhoneToPlus62(warga.no_telepon) || "-"}</td>
                  <td>${warga.tanggal_register || "-"}</td>
                  <td>${warga.tanggal_selesai_tinggal || "-"}</td>
                  <td>${getHubunganKeluargaValue(warga) || "-"}</td>
                  <td>${warga.status_domisili || "-"}</td>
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
      Nama: warga.nama || "-",
      "Jenis Kelamin": warga.jenis_kelamin || "-",
      Alamat: warga.alamat_tinggal || "-",
      NIK: warga.nik || "-",
      "Tempat Lahir": warga.tempat_lahir || "-",
      "Tanggal Lahir": warga.tanggal_lahir || "-",
      "Pendidikan Terakhir": warga.pendidikan_terakhir || "-",
      "No Telepon": normalizePhoneToPlus62(warga.no_telepon) || "-",
      "Tanggal Terdaftar": warga.tanggal_register || "-",
      "Tanggal Selesai Tinggal": warga.tanggal_selesai_tinggal || "-",
      "Status Keluarga": getHubunganKeluargaValue(warga) || "-",
      "Status Domisili": warga.status_domisili || "-",
    }))

    const ws = XLSX.utils.json_to_sheet(exportData)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, "Data Warga")
    XLSX.writeFile(wb, "data_warga.xlsx")
  }

  return (
    <div className="p-6 max-w-full overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center mb-6 gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Data Warga</h1>
          <p className="text-gray-600">Kelola data warga RT</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportToPDF}
            className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
          >
            <FileText size={16} />
            Export PDF
          </button>
          <button
            type="button"
            onClick={exportToExcel}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
          >
            <Download size={16} />
            Export Excel
          </button>
          <button
            type="button"
            onClick={() => {
              resetForm()
              setShowModal(true)
            }}
            className="bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg flex items-center gap-2 transition-colors"
          >
            <Plus size={16} />
            Tambah Warga
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border p-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status Penduduk
            </label>
            <select
              value={statusPenduduk}
              onChange={(e) => setStatusPenduduk(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="Keseluruhan">Keseluruhan</option>
              <option value="Penduduk Tetap">Penduduk Tetap</option>
              <option value="Penduduk Tidak Tetap">Penduduk Tidak Tetap</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status Warga
            </label>
            <select
              value={statusWarga}
              onChange={(e) => setStatusWarga(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="Keseluruhan">Keseluruhan</option>
              <option value="Aktif">Aktif</option>
              <option value="Tidak Aktif">Tidak Aktif</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Agama
            </label>
            <select
              value={agamaFilter}
              onChange={(e) => setAgamaFilter(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="Keseluruhan">Keseluruhan</option>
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
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Status
            </label>
            <select
              value={statusDomisili}
              onChange={(e) => setStatusDomisili(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="Keseluruhan">Keseluruhan</option>
              <option value="Tinggal">Tinggal</option>
              <option value="Meninggal">Meninggal</option>
              <option value="Tinggal diluar kota/wilayah lain">
                Tinggal di luar kota/wilayah lain
              </option>
              <option value="Tinggal diluar negeri">
                Tinggal di luar negeri
              </option>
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
                placeholder="Cari data warga..."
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
                {currentData.map((warga) => (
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
                      {warga.alamat_tinggal || "-"}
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
                      {normalizePhoneToPlus62(warga.no_telepon) || "-"}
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
                        {canEditWargaAndUsers && (
                          <button
                            type="button"
                            onClick={() => handleEdit(warga)}
                            className="text-blue-600 hover:text-blue-800 p-1"
                            title="Edit"
                          >
                            <Edit size={16} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDetail(warga)}
                          className="text-green-600 hover:text-green-800 p-1"
                          title="Detail"
                        >
                          <Eye size={16} />
                        </button>
                        {canEditWargaAndUsers && (
                          <button
                            type="button"
                            onClick={() => handleDelete(warga)}
                            className="text-red-600 hover:text-red-800 p-1"
                            title="Hapus"
                          >
                            <Trash2 size={16} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        <div className="px-6 py-3 flex items-center justify-between border-t border-gray-200">
          <div className="flex-1 flex justify-between sm:hidden">
            <button
              type="button"
              onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
              disabled={currentPage === 1}
              className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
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
                <span className="font-medium">
                  {filteredData.length === 0 ? 0 : startIndex + 1}
                </span>{" "}
                sampai{" "}
                <span className="font-medium">
                  {Math.min(endIndex, filteredData.length)}
                </span>{" "}
                dari <span className="font-medium">{filteredData.length}</span>{" "}
                data
              </p>
            </div>
            <div>
              <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                <button
                  type="button"
                  onClick={() => setCurrentPage(Math.max(1, currentPage - 1))}
                  disabled={currentPage === 1}
                  className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                >
                  Previous
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                  <button
                    key={page}
                    type="button"
                    onClick={() => setCurrentPage(page)}
                    className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                      currentPage === page
                        ? "z-10 bg-blue-50 border-blue-500 text-blue-600"
                        : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
                    }`}
                  >
                    {page}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setCurrentPage(Math.min(totalPages, currentPage + 1))}
                  disabled={currentPage === totalPages}
                  className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                >
                  Next
                </button>
              </nav>
            </div>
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
              <p className="text-sm text-gray-600">Total Warga</p>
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
                    {editingWarga ? "Edit Data Warga" : "Tambah Data Warga"}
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
                  {/* id_warga disembunyikan (hidden) */}
                  <input
                    type="hidden"
                    name="id_warga"
                    value={formData.id_warga}
                  />

                  {/* ================= DATA KK ================= */}
                  <h2 className="font-bold">DATA KK</h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium">
                        Kepala Keluarga *
                      </label>
                      <select
                        name="id_kk"
                        value={formData.id_kk}
                        onChange={handleInputChange}
                        required
                        className="w-full border px-3 py-2 rounded-lg bg-white"
                      >
                        <option value="">Pilih KK</option>
                        {formData.id_kk &&
                          !kkData.some(
                            (kk) => getKKKey(kk) === formData.id_kk,
                          ) && (
                            <option value={formData.id_kk}>
                              {formData.nama_kepala_keluarga || formData.nama}
                              {formData.alamat_tinggal
                                ? ` - ${formData.alamat_tinggal}`
                                : ""}
                            </option>
                          )}
                        {kkData.map((kk) => {
                          const kkKey = getKKKey(kk)
                          return (
                            <option key={kkKey} value={kkKey}>
                              {kk.nama_kepala_keluarga} - {kk.alamat} (No{" "}
                              {kk.no_rumah})
                            </option>
                          )
                        })}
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
                  <h2 className="font-bold">DATA WARGA</h2>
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
                        <option value="">Pilih Pendidikan Terakhir</option>
                        {formData.pendidikan_terakhir &&
                          !PENDIDIKAN_TERAKHIR_OPTIONS.includes(
                            formData.pendidikan_terakhir,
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
                        onBlur={(e) =>
                          setFormData((prev) => ({
                            ...prev,
                            no_telepon:
                              normalizePhoneToPlus62(e.target.value) || "+62",
                          }))
                        }
                        placeholder="Contoh: 081234567890 (+62)"
                        required
                        className="w-full border px-3 py-2"
                      />
                    </div>
                  </div>

                  {/* ================= AKUN USER ================= */}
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
                        Password {editingWarga ? "(Kosongkan jika tidak diubah)" : "*"}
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
                          title={
                            showPassword ? "Sembunyikan password" : "Lihat password"
                          }
                          aria-label={
                            showPassword ? "Sembunyikan password" : "Lihat password"
                          }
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
                          onClick={() => setShowRepeatPassword((prev) => !prev)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700"
                          title={
                            showRepeatPassword
                              ? "Sembunyikan password"
                              : "Lihat password"
                          }
                          aria-label={
                            showRepeatPassword
                              ? "Sembunyikan password"
                              : "Lihat password"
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
                        (PASSWORD maksimal 15 karakter yang mengandung huruf
                        besar, huruf kecil angka dan tanda baca)
                      </p>
                    </div>

                    <div className="md:col-span-2 bg-amber-50 border border-amber-300 rounded-lg p-3 text-xs text-amber-900">
                      <p className="font-bold tracking-wider mb-1">
                        W A R N I N G :
                      </p>
                      <p>
                        Level Ketua RT dan Ketua PKK dalam 1 klient tidak boleh
                        lebih dari 1.
                      </p>
                      <p>
                        Level Sekretaris dan Bendahara dalam klient tidak boleh
                        lebih dari 2.
                      </p>
                      <p>Level Warga : unliminited</p>
                    </div>
                  </div>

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
                        Status Kependudukan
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
              className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-xl font-bold text-gray-900">
                    Detail Data Warga
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowDetailModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X size={24} />
                  </button>
                </div>

                <div className="space-y-6 text-sm text-gray-900">
                  {/* ================= DATA KK ================= */}
                  <div>
                    <h3 className="font-bold mb-2">DATA KK</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <p>
                        <strong>Kepala Keluarga:</strong>{" "}
                        {selectedWarga.nama_kepala_keluarga || "-"}
                      </p>
                      <p>
                        <strong>Alamat Tinggal:</strong>{" "}
                        {selectedWarga.alamat_tinggal || "-"}
                      </p>
                      <p>
                        <strong>RT:</strong> {selectedWarga.rt || "-"}
                      </p>
                      <p>
                        <strong>RW:</strong> {selectedWarga.rw || "-"}
                      </p>
                      <p>
                        <strong>Kelurahan:</strong>{" "}
                        {selectedWarga.kelurahan || "-"}
                      </p>
                      <p>
                        <strong>Kabupaten/Kota:</strong>{" "}
                        {selectedWarga.kabupaten_kota || "-"}
                      </p>
                      <p>
                        <strong>Provinsi:</strong>{" "}
                        {selectedWarga.provinsi || "-"}
                      </p>
                      <p>
                        <strong>Negara:</strong> {selectedWarga.negara || "-"}
                      </p>
                      <p>
                        <strong>No KK:</strong> {selectedWarga.no_kk || "-"}
                      </p>
                      <p>
                        <strong>Tanggal Terbit KK:</strong>{" "}
                        {selectedWarga.tanggal_terbit_kk || "-"}
                      </p>
                    </div>
                  </div>

                  {/* ================= DATA WARGA ================= */}
                  <div>
                    <h3 className="font-bold mb-2">DATA WARGA</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <p>
                        <strong>ID Warga:</strong>{" "}
                        {selectedWarga.id_warga || "-"}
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
                        <strong>Tempat Lahir:</strong>{" "}
                        {selectedWarga.tempat_lahir || "-"}
                      </p>
                      <p>
                        <strong>Tanggal Lahir:</strong>{" "}
                        {selectedWarga.tanggal_lahir || "-"}
                      </p>
                      <p>
                        <strong>Agama:</strong> {selectedWarga.agama || "-"}
                      </p>
                      <p>
                        <strong>Pendidikan Terakhir:</strong>{" "}
                        {selectedWarga.pendidikan_terakhir || "-"}
                      </p>
                      <p>
                        <strong>Pekerjaan:</strong>{" "}
                        {selectedWarga.pekerjaan || "-"}
                      </p>
                      <p>
                        <strong>No Telepon:</strong>{" "}
                        {normalizePhoneToPlus62(selectedWarga.no_telepon) || "-"}
                      </p>
                      <p>
                        <strong>Level Akses:</strong>{" "}
                        {selectedWarga.level_akses || "Warga"}
                      </p>
                      {selectedWarga.username && (
                        <p>
                          <strong>Username:</strong> {selectedWarga.username}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* ================= STATUS KEPENDUDUKAN ================= */}
                  <div>
                    <h3 className="font-bold mb-2">STATUS KEPENDUDUKAN</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <p>
                        <strong>Kewarganegaraan:</strong>{" "}
                        {selectedWarga.kewarganegaraan || "-"}
                      </p>
                      <p>
                        <strong>Status Perkawinan:</strong>{" "}
                        {selectedWarga.status_perkawinan || "-"}
                      </p>
                      <p>
                        <strong>Status Kependudukan:</strong>{" "}
                        {selectedWarga.status_kependudukan || "-"}
                      </p>
                      {selectedWarga.status_kependudukan ===
                        "Penduduk Tetap" && (
                        <>
                          <p>
                            <strong>Status Hubungan dalam Keluarga:</strong>{" "}
                            {selectedWarga.status_hubungan_keluarga || "-"}
                          </p>
                          {selectedWarga.status_hubungan_keluarga ===
                            "Lainnya" && (
                            <p>
                              <strong>
                                Hubungan dengan Kepala Keluarga:
                              </strong>{" "}
                              {selectedWarga.hubungan_lainnya || "-"}
                            </p>
                          )}
                        </>
                      )}
                      <p>
                        <strong>Tanggal Registrasi:</strong>{" "}
                        {selectedWarga.tanggal_register || "-"}
                      </p>
                    </div>
                  </div>

                  {/* ================= STATUS DOMISILI ================= */}
                  <div>
                    <h3 className="font-bold mb-2">STATUS DOMISILI</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <p>
                        <strong>Status Domisili:</strong>{" "}
                        {selectedWarga.status_domisili || "-"}
                      </p>
                      {selectedWarga.status_domisili !== "Tinggal" && (
                        <p className="md:col-span-2">
                          <strong>
                            Alamat Selama Tinggal di Lokasi Lain / Keterangan
                            Lain:
                          </strong>{" "}
                          {selectedWarga.alamat_lain || "-"}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-6">
                  <button
                    type="button"
                    onClick={() => setShowDetailModal(false)}
                    className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                  >
                    Tutup
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const printWindow = window.open("", "_blank")
                      printWindow.document.write(
                        `<pre>${JSON.stringify(selectedWarga, null, 2)}</pre>`,
                      )
                      printWindow.document.close()
                      printWindow.print()
                    }}
                    className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                  >
                    Cetak Data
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

export default DataWargaPage