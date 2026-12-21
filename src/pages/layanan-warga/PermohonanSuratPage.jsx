"use client"

import { useState, useEffect, useMemo } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Plus,
  Eye,
  Edit,
  Trash2,
  Download,
  X,
  Search,
  Filter,
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
  Save,
} from "lucide-react"
import Swal from "sweetalert2"
import { firestoreService } from "../../services/firebase"
import jsPDF from "jspdf"
import "jspdf-autotable"
import { PDFDocument } from "pdf-lib"
import { useAppState } from "../../contexts/AppContext"

const LOGO_SEMARANG_URL =
  "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f2/Lambang_Kota_Semarang.png/960px-Lambang_Kota_Semarang.png?utm_source=id.wikipedia.org&utm_campaign=index&utm_content=thumbnail"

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

const normalizeKK = (value) => String(value ?? "").replace(/\D+/g, "").trim()

const normalizeRole = (user) =>
  String(
    user?.role ||
      user?.level ||
      user?.level_akun ||
      user?.userRole ||
      user?.tipe_akun ||
      user?.jabatan ||
      "",
  )
    .toLowerCase()
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()

const isSuperAdminRole = (user) =>
  ["superadmin", "super admin"].includes(normalizeRole(user))

const isRtOrSekretarisRole = (user) =>
  [
    "pak rt",
    "ketua rt",
    "rt",
    "sekretaris rt",
    "sekretaris",
  ].includes(normalizeRole(user))

const isPrivilegedStatusRole = (user) => {
  const role = normalizeRole(user)
  return [
    "superadmin",
    "super admin",
    "pak rt",
    "ketua rt",
    "rt",
    "sekretaris rt",
    "sekretaris",
  ].includes(role)
}

const canDownloadPDF = (status) =>
  status !== "Antrian layanan" && status !== "Ditolak"

const createEmptyFormData = (defaults = {}) => ({
  no_kk: defaults.no_kk || "",
  kota: defaults.kota || "",
  kecamatan: defaults.kecamatan || "",
  kelurahan: defaults.kelurahan || "",
  rt: defaults.rt || "",
  rw: defaults.rw || "",
  pemohon: defaults.pemohon || "",
  nama: "",
  tempat_lahir: "",
  tanggal_lahir: "",
  kewarganegaraan: "WNI",
  agama: "",
  jenis_kelamin: "",
  status: "Belum Kawin",
  pendidikan_terakhir: "",
  pekerjaan: "",
  alamat: "",
  nik: "",
  keperluan: "",
  lampiran: null,
  status_permohonan: "Antrian layanan",
  keterangan_penolakan: "",
  tanggal_pengajuan: new Date().toISOString().split("T")[0],
})

const loadImageAsDataUrl = async (url) => {
  try {
    const res = await fetch(url, { mode: "cors" })
    if (!res.ok) return null
    const blob = await res.blob()
    return await new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.onloadend = () => resolve(reader.result)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } catch (_) {
    return null
  }
}

const PermohonanSuratPage = () => {
  const [permohonanList, setPermohonanList] = useState([])
  const [wargaList, setWargaList] = useState([])
  const [kkList, setKKList] = useState([])
  const [loading, setLoading] = useState(true)
  const [showModal, setShowModal] = useState(false)
  const [showDetailModal, setShowDetailModal] = useState(false)
  const [selectedPermohonan, setSelectedPermohonan] = useState(null)
  const [isEditMode, setIsEditMode] = useState(false)
  const [selectedKeluargaOption, setSelectedKeluargaOption] = useState("")
  const [keteranganDraft, setKeteranganDraft] = useState("")
  const [savingKeterangan, setSavingKeterangan] = useState(false)

  // Filter states
  const [filterKepalaKeluarga, setFilterKepalaKeluarga] = useState("Keseluruhan")
  const [filterKelurahan, setFilterKelurahan] = useState("Keseluruhan")
  const [filterRTRW, setFilterRTRW] = useState("Keseluruhan")
  const [filterTahun, setFilterTahun] = useState(new Date().getFullYear().toString())
  const [filterBulan, setFilterBulan] = useState("Keseluruhan")
  const [searchTerm, setSearchTerm] = useState("")

  const { state } = useAppState()
  const loggedInUser = useMemo(() => {
    if (state?.auth?.user) return state.auth.user
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("user")
        return raw ? JSON.parse(raw) : {}
      } catch (_) {
        return {}
      }
    }
    return {}
  }, [state?.auth?.user])

  const isSuperAdmin = useMemo(
    () => isSuperAdminRole(loggedInUser),
    [loggedInUser],
  )
  const isRtOrSekretaris = useMemo(
    () => isRtOrSekretarisRole(loggedInUser),
    [loggedInUser],
  )
  const canSelectAnyKK = isSuperAdmin || isRtOrSekretaris
  const canUpdateStatus = useMemo(
    () => isPrivilegedStatusRole(loggedInUser),
    [loggedInUser],
  )

  const userKKContext = useMemo(() => {
    const wargaUser = wargaList.find(
      (w) =>
        (loggedInUser?.id && w.userId === loggedInUser.id) ||
        (loggedInUser?.uid && w.userId === loggedInUser.uid) ||
        (loggedInUser?.nik && String(w.nik) === String(loggedInUser.nik)) ||
        (loggedInUser?.nama &&
          w.nama?.toLowerCase() === String(loggedInUser.nama).toLowerCase()),
    )

    const rawNoKK =
      loggedInUser?.no_kk ||
      loggedInUser?.nomor_kk ||
      loggedInUser?.noKK ||
      wargaUser?.no_kk ||
      wargaUser?.nomor_kk ||
      ""

    const kkUser = kkList.find((kk) => {
      const kkNum = normalizeKK(kk.nomor_kk || kk.no_kk)
      return (
        (rawNoKK && kkNum && kkNum === normalizeKK(rawNoKK)) ||
        (wargaUser?.id_kk && kk.id_kk === wargaUser.id_kk) ||
        (loggedInUser?.id_kk && kk.id_kk === loggedInUser.id_kk)
      )
    })

    const resolvedNoKK = kkUser?.nomor_kk || kkUser?.no_kk || rawNoKK || ""

    return {
      wargaUser,
      kkUser,
      no_kk: resolvedNoKK,
      normalizedNoKK: normalizeKK(resolvedNoKK),
    }
  }, [loggedInUser, wargaList, kkList])

  const kkOptions = useMemo(() => {
    return kkList
      .map((kk) => {
        const noKK = normalizeKK(kk.nomor_kk || kk.no_kk)
        if (!noKK) return null
        const kepala =
          kk.nama_kepala_keluarga ||
          kk.kepala_keluarga ||
          kk.nama ||
          "Tanpa Nama KK"
        return {
          no_kk: noKK,
          label: `${kepala} (${noKK})`,
          kepala,
          raw: kk,
        }
      })
      .filter(Boolean)
  }, [kkList])

  const userDefaults = useMemo(() => {
    const normalize = (key) =>
      loggedInUser?.[key] ||
      loggedInUser?.[key.toLowerCase()] ||
      loggedInUser?.[key.toUpperCase()] ||
      ""
    const { kkUser, wargaUser, no_kk } = userKKContext
    const namaKK =
      kkUser?.nama_kepala_keluarga ||
      kkUser?.kepala_keluarga ||
      normalize("kepala_keluarga") ||
      normalize("nama_pemilik_akun") ||
      normalize("nama") ||
      ""
    return {
      no_kk: normalizeKK(no_kk),
      kota:
        normalize("kota") ||
        normalize("kabupaten_kota") ||
        kkUser?.kabupaten_kota ||
        wargaUser?.kabupaten_kota ||
        "Semarang",
      kecamatan:
        normalize("kecamatan") ||
        kkUser?.kecamatan ||
        wargaUser?.kecamatan ||
        "",
      kelurahan:
        normalize("kelurahan") ||
        kkUser?.kelurahan ||
        wargaUser?.kelurahan ||
        "",
      rt: normalize("rt") || kkUser?.rt || wargaUser?.rt || "",
      rw: normalize("rw") || kkUser?.rw || wargaUser?.rw || "",
      pemohon: namaKK,
    }
  }, [loggedInUser, userKKContext])

  const [formData, setFormData] = useState(() => createEmptyFormData(userDefaults))

  useEffect(() => {
    loadData()
  }, [])

  useEffect(() => {
    if (loading) return
    if (!canSelectAnyKK && userKKContext.normalizedNoKK) {
      setFilterKepalaKeluarga(userKKContext.normalizedNoKK)
    }
  }, [loading, canSelectAnyKK, userKKContext.normalizedNoKK])

  useEffect(() => {
    if (loading || !loggedInUser) return

    setFormData((prev) => ({
      ...prev,
      no_kk: prev.no_kk || userDefaults.no_kk,
      kota: prev.kota || userDefaults.kota,
      kecamatan: prev.kecamatan || userDefaults.kecamatan,
      kelurahan: prev.kelurahan || userDefaults.kelurahan,
      rt: prev.rt || userDefaults.rt,
      rw: prev.rw || userDefaults.rw,
      pemohon: prev.pemohon || userDefaults.pemohon,
    }))
  }, [loading, loggedInUser, userDefaults])

  const loadData = async () => {
    try {
      setLoading(true)
      const [permohonanData, wargaData, kkData] = await Promise.all([
        firestoreService.getAll("permohonanSurat"),
        firestoreService.getAll("wargaData"),
        firestoreService.getAll("kkData"),
      ])

      setPermohonanList(permohonanData || [])
      setWargaList(wargaData || [])
      setKKList(kkData || [])
    } catch (error) {
      console.error("[v0] Error loading data:", error)
      Swal.fire("Error", "Gagal memuat data", "error")
    } finally {
      setLoading(false)
    }
  }

  const getPermohonanNoKK = (permohonan) => {
    const directKK = normalizeKK(permohonan?.no_kk || permohonan?.nomor_kk)
    if (directKK) return directKK

    const matchedWarga = wargaList.find(
      (w) =>
        (permohonan?.nik && String(w.nik) === String(permohonan.nik)) ||
        (permohonan?.nama &&
          w.nama?.toLowerCase() === String(permohonan.nama).toLowerCase()),
    )
    if (matchedWarga) {
      const wargaKK = normalizeKK(matchedWarga.no_kk || matchedWarga.nomor_kk)
      if (wargaKK) return wargaKK
      if (matchedWarga.id_kk) {
        const kkDoc = kkList.find((k) => k.id_kk === matchedWarga.id_kk)
        if (kkDoc) return normalizeKK(kkDoc.nomor_kk || kkDoc.no_kk)
      }
    }
    return ""
  }

  const selectableWargaByKK = useMemo(() => {
    const targetKK = normalizeKK(formData.no_kk || userDefaults.no_kk)
    if (!targetKK) return []

    const kkDoc = kkList.find(
      (k) => normalizeKK(k.nomor_kk || k.no_kk) === targetKK,
    )

    return wargaList.filter((w) => {
      const wKK = normalizeKK(w.no_kk || w.nomor_kk)
      const matchByIdKK = kkDoc?.id_kk && w.id_kk === kkDoc.id_kk
      return (wKK && wKK === targetKK) || matchByIdKK
    })
  }, [wargaList, kkList, formData.no_kk, userDefaults.no_kk])

  const convertToBase64 = (file) =>
    new Promise((resolve, reject) => {
      const reader = new FileReader()
      reader.readAsDataURL(file)
      reader.onload = () => resolve(reader.result)
      reader.onerror = (error) => reject(error)
    })

  const kelurahanOptions = useMemo(() => {
    const unique = [...new Set(kkList.map((kk) => kk.kelurahan).filter(Boolean))]
    return ["Keseluruhan", ...unique]
  }, [kkList])

  const rtRwOptions = useMemo(() => {
    const unique = [
      ...new Set(
        kkList
          .map((kk) => (kk.rt && kk.rw ? `${kk.rt}/${kk.rw}` : null))
          .filter(Boolean),
      ),
    ]
    return ["Keseluruhan", ...unique]
  }, [kkList])

  const tahunOptions = useMemo(() => {
    const years = permohonanList.map((p) =>
      new Date(p.tanggal_pengajuan).getFullYear(),
    )
    const unique = [...new Set(years)].sort((a, b) => b - a)
    return unique.length > 0 ? unique : [new Date().getFullYear()]
  }, [permohonanList])

  const bulanOptions = [
    "Keseluruhan",
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ]

  const filteredPermohonan = useMemo(() => {
    return permohonanList.filter((permohonan) => {
      const permKK = getPermohonanNoKK(permohonan)

      if (!canSelectAnyKK) {
        if (
          !userKKContext.normalizedNoKK ||
          permKK !== userKKContext.normalizedNoKK
        ) {
          return false
        }
      } else if (filterKepalaKeluarga !== "Keseluruhan") {
        if (permKK !== normalizeKK(filterKepalaKeluarga)) {
          return false
        }
      }

      if (
        filterKelurahan !== "Keseluruhan" &&
        permohonan.kelurahan !== filterKelurahan
      ) {
        return false
      }

      if (filterRTRW !== "Keseluruhan") {
        const rtRw = `${permohonan.rt}/${permohonan.rw}`
        if (rtRw !== filterRTRW) return false
      }

      const tahunPermohonan = new Date(permohonan.tanggal_pengajuan)
        .getFullYear()
        .toString()
      if (tahunPermohonan !== filterTahun) return false

      if (filterBulan !== "Keseluruhan") {
        const bulanIndex = bulanOptions.indexOf(filterBulan) - 1
        const bulanPermohonan = new Date(
          permohonan.tanggal_pengajuan,
        ).getMonth()
        if (bulanPermohonan !== bulanIndex) return false
      }

      if (searchTerm) {
        const search = searchTerm.toLowerCase()
        return (
          permohonan.nama?.toLowerCase().includes(search) ||
          permohonan.pemohon?.toLowerCase().includes(search) ||
          permohonan.nik?.toLowerCase().includes(search) ||
          permohonan.keperluan?.toLowerCase().includes(search)
        )
      }

      return true
    })
  }, [
    permohonanList,
    canSelectAnyKK,
    userKKContext.normalizedNoKK,
    filterKepalaKeluarga,
    wargaList,
    kkList,
    filterKelurahan,
    filterRTRW,
    filterTahun,
    filterBulan,
    searchTerm,
  ])

  const openDetail = (permohonan) => {
    setSelectedPermohonan(permohonan)
    setKeteranganDraft(permohonan.keterangan_penolakan || "")
    setShowDetailModal(true)
  }

  const handleOpenModal = (permohonan = null) => {
    setSelectedKeluargaOption("")
    if (permohonan) {
      setIsEditMode(true)
      setSelectedPermohonan(permohonan)
      setFormData({
        ...createEmptyFormData(userDefaults),
        ...permohonan,
        no_kk: normalizeKK(
          permohonan.no_kk ||
            getPermohonanNoKK(permohonan) ||
            userDefaults.no_kk,
        ),
        kota: permohonan.kota || userDefaults.kota,
        kecamatan: permohonan.kecamatan || userDefaults.kecamatan,
        kelurahan: permohonan.kelurahan || userDefaults.kelurahan,
        rt: permohonan.rt || userDefaults.rt,
        rw: permohonan.rw || userDefaults.rw,
        pemohon: permohonan.pemohon || userDefaults.pemohon,
      })
    } else {
      setIsEditMode(false)
      setSelectedPermohonan(null)
      setFormData(createEmptyFormData(userDefaults))
    }
    setShowModal(true)
  }

  const handleCloseModal = () => {
    setShowModal(false)
    setIsEditMode(false)
    setSelectedPermohonan(null)
    setSelectedKeluargaOption("")
  }

  const handleKKChange = (noKKValue) => {
    const cleanKK = normalizeKK(noKKValue)
    const kkDoc = kkList.find(
      (k) => normalizeKK(k.nomor_kk || k.no_kk) === cleanKK,
    )
    const kepala =
      kkDoc?.nama_kepala_keluarga ||
      kkDoc?.kepala_keluarga ||
      kkDoc?.nama ||
      ""

    setSelectedKeluargaOption("")
    setFormData((prev) => ({
      ...prev,
      no_kk: cleanKK,
      pemohon: kepala || prev.pemohon,
      kota: isSuperAdmin
        ? prev.kota
        : kkDoc?.kabupaten_kota || prev.kota,
      kecamatan: isSuperAdmin
        ? prev.kecamatan
        : kkDoc?.kecamatan || prev.kecamatan,
      kelurahan: isSuperAdmin
        ? prev.kelurahan
        : kkDoc?.kelurahan || prev.kelurahan,
      rt: isSuperAdmin ? prev.rt : kkDoc?.rt || prev.rt,
      rw: isSuperAdmin ? prev.rw : kkDoc?.rw || prev.rw,
      nama: "",
      tempat_lahir: "",
      tanggal_lahir: "",
      kewarganegaraan: "WNI",
      agama: "",
      jenis_kelamin: "",
      status: "Belum Kawin",
      pendidikan_terakhir: "",
      pekerjaan: "",
      alamat: kkDoc?.alamat || "",
      nik: "",
    }))
  }

  const handleKeluargaSelect = (optionValue) => {
    setSelectedKeluargaOption(optionValue)

    if (!optionValue || optionValue === "__lain_lain__") {
      setFormData((prev) => ({
        ...prev,
        nama: "",
        tempat_lahir: "",
        tanggal_lahir: "",
        kewarganegaraan: "WNI",
        agama: "",
        jenis_kelamin: "",
        status: "Belum Kawin",
        pendidikan_terakhir: "",
        pekerjaan: "",
        alamat: "",
        nik: "",
      }))
      return
    }

    const warga = wargaList.find((w) => w.id === optionValue)
    if (!warga) return

    const kk = kkList.find(
      (k) =>
        (warga.id_kk && k.id_kk === warga.id_kk) ||
        (warga.no_kk &&
          normalizeKK(k.nomor_kk || k.no_kk) === normalizeKK(warga.no_kk)),
    )

    setFormData((prev) => ({
      ...prev,
      no_kk: normalizeKK(warga.no_kk || kk?.nomor_kk || kk?.no_kk || prev.no_kk),
      kota: isSuperAdmin
        ? prev.kota
        : kk?.kabupaten_kota || warga.kabupaten_kota || prev.kota,
      kecamatan: isSuperAdmin
        ? prev.kecamatan
        : kk?.kecamatan || warga.kecamatan || prev.kecamatan,
      kelurahan: isSuperAdmin
        ? prev.kelurahan
        : kk?.kelurahan || warga.kelurahan || prev.kelurahan,
      rt: isSuperAdmin ? prev.rt : kk?.rt || warga.rt || prev.rt,
      rw: isSuperAdmin ? prev.rw : kk?.rw || warga.rw || prev.rw,
      nama: warga.nama || "",
      tempat_lahir: warga.tempat_lahir || "",
      tanggal_lahir: warga.tanggal_lahir || "",
      kewarganegaraan: warga.kewarganegaraan || "WNI",
      agama: warga.agama || "",
      jenis_kelamin: warga.jenis_kelamin || "",
      status: warga.status_perkawinan || "Belum Kawin",
      pendidikan_terakhir: warga.pendidikan_terakhir || "",
      pekerjaan: warga.pekerjaan || "",
      alamat: warga.alamat_tinggal || kk?.alamat || "",
      nik: warga.nik || "",
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()

    if (!formData.nama || !formData.nik || !formData.keperluan) {
      Swal.fire("Error", "Nama, NIK, dan Keperluan wajib diisi", "error")
      return
    }

    try {
      const resolvedKK = canSelectAnyKK
        ? normalizeKK(formData.no_kk || userDefaults.no_kk)
        : userDefaults.no_kk

      const dataToSave = {
        ...formData,
        no_kk: resolvedKK || "",
        createdByUserId:
          loggedInUser?.id ||
          loggedInUser?.uid ||
          loggedInUser?.username ||
          null,
        updatedAt: new Date().toISOString(),
      }

      if (isEditMode && selectedPermohonan) {
        await firestoreService.update(
          "permohonanSurat",
          selectedPermohonan.id,
          dataToSave,
        )
        Swal.fire("Berhasil", "Permohonan berhasil diperbarui", "success")
      } else {
        dataToSave.createdAt = new Date().toISOString()
        await firestoreService.add("permohonanSurat", dataToSave)
        Swal.fire("Berhasil", "Permohonan berhasil ditambahkan", "success")
      }

      handleCloseModal()
      loadData()
    } catch (error) {
      console.error("[v0] Error saving permohonan:", error)
      Swal.fire("Error", "Gagal menyimpan permohonan", "error")
    }
  }

  const handleDelete = async (permohonan) => {
    if (permohonan.status_permohonan === "Disetujui Pak RT") {
      Swal.fire(
        "Tidak Diizinkan",
        "Permohonan yang sudah disetujui Pak RT tidak dapat dihapus.",
        "warning",
      )
      return
    }

    const result = await Swal.fire({
      title: "Konfirmasi Hapus",
      text: `Apakah Anda yakin ingin menghapus permohonan dari ${permohonan.nama}?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d33",
      cancelButtonColor: "#3085d6",
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
    })

    if (result.isConfirmed) {
      try {
        await firestoreService.delete("permohonanSurat", permohonan.id)
        Swal.fire("Berhasil", "Permohonan berhasil dihapus", "success")
        loadData()
      } catch (error) {
        console.error("[v0] Error deleting permohonan:", error)
        Swal.fire("Error", "Gagal menghapus permohonan", "error")
      }
    }
  }

  const handleUpdateStatus = async (permohonan, newStatus) => {
    if (!canUpdateStatus) {
      Swal.fire(
        "Akses Ditolak",
        "Perubahan status hanya dapat dilakukan oleh akun Pak RT, Sekretaris, atau Superadmin.",
        "warning",
      )
      return
    }

    let keterangan = permohonan.keterangan_penolakan || ""

    if (newStatus === "Ditolak") {
      const result = await Swal.fire({
        title: "Keterangan Penolakan",
        input: "textarea",
        inputLabel: "Masukkan alasan penolakan permohonan",
        inputValue: keterangan,
        inputPlaceholder: "Contoh: Data KK belum sesuai / lampiran kurang jelas...",
        showCancelButton: true,
        confirmButtonText: "Simpan Penolakan",
        cancelButtonText: "Batal",
        inputValidator: (value) => {
          if (!value || !value.trim()) {
            return "Keterangan penolakan wajib diisi"
          }
          return null
        },
      })

      if (!result.isConfirmed) return
      keterangan = result.value.trim()
    }

    try {
      const payload = {
        status_permohonan: newStatus,
        keterangan_penolakan: newStatus === "Ditolak" ? keterangan : "",
        updatedAt: new Date().toISOString(),
      }

      await firestoreService.update("permohonanSurat", permohonan.id, payload)
      setSelectedPermohonan((prev) =>
        prev && prev.id === permohonan.id ? { ...prev, ...payload } : prev,
      )
      setKeteranganDraft(payload.keterangan_penolakan)
      Swal.fire("Berhasil", `Status diubah menjadi: ${newStatus}`, "success")
      loadData()
    } catch (error) {
      console.error("[v0] Error updating status:", error)
      Swal.fire("Error", "Gagal mengubah status", "error")
    }
  }

  const handleSaveKeterangan = async () => {
    if (!selectedPermohonan || !canUpdateStatus) return

    try {
      setSavingKeterangan(true)
      const trimmed = keteranganDraft.trim()
      await firestoreService.update("permohonanSurat", selectedPermohonan.id, {
        keterangan_penolakan: trimmed,
        updatedAt: new Date().toISOString(),
      })
      setSelectedPermohonan((prev) =>
        prev ? { ...prev, keterangan_penolakan: trimmed } : prev,
      )
      Swal.fire("Berhasil", "Keterangan berhasil diperbarui", "success")
      loadData()
    } catch (error) {
      console.error("[v0] Error saving keterangan:", error)
      Swal.fire("Error", "Gagal menyimpan keterangan", "error")
    } finally {
      setSavingKeterangan(false)
    }
  }

  const generatePDF = async (permohonan) => {
    if (!canDownloadPDF(permohonan.status_permohonan)) {
      Swal.fire(
        "Belum Tersedia",
        "PDF hanya dapat diunduh setelah permohonan disetujui.",
        "info",
      )
      return
    }

    const doc = new jsPDF({ unit: "mm", format: "a4" })

    const kotaUpper = String(
      permohonan.kota || userDefaults.kota || "KOTA SEMARANG",
    )
      .toUpperCase()
      .replace(/^KOTA\s+/i, "KOTA ")
    const kecamatanUpper = String(
      permohonan.kecamatan || userDefaults.kecamatan || "BANYUMANIK",
    ).toUpperCase()
    const kelurahanVal =
      permohonan.kelurahan || userDefaults.kelurahan || "PADANGSARI"
    const kelurahanUpper = String(kelurahanVal).toUpperCase()
    const rtVal = permohonan.rt || userDefaults.rt || "..........."
    const rwVal = permohonan.rw || userDefaults.rw || "..........."

    const logoDataUrl = await loadImageAsDataUrl(LOGO_SEMARANG_URL)
    if (logoDataUrl) {
      const format = logoDataUrl.includes("image/png") ? "PNG" : "JPEG"
      doc.addImage(logoDataUrl, format, 22, 11, 20, 25)
    }

    doc.setFont("helvetica", "bold")
    doc.setFontSize(16)
    doc.text(
      kotaUpper.startsWith("KOTA ") ? kotaUpper : `KOTA ${kotaUpper}`,
      115,
      18,
      { align: "center" },
    )
    doc.setFontSize(12)
    doc.text(`KECAMATAN ${kecamatanUpper}`, 115, 25, { align: "center" })
    doc.text(`KELURAHAN ${kelurahanUpper}`, 115, 32, { align: "center" })
    doc.setFontSize(10.5)
    doc.text(`RT. ${rtVal}  /  RW. ${rwVal}`, 115, 39, { align: "center" })

    doc.setLineWidth(0.9)
    doc.line(18, 44, 192, 44)
    doc.setLineWidth(0.35)
    doc.line(18, 45.5, 192, 45.5)

    doc.setFont("helvetica", "normal")
    doc.setFontSize(10)
    const leftX = 20
    const topY = 54

    doc.text("Nomor", leftX, topY)
    doc.text(":", leftX + 24, topY)
    doc.text("Lampiran", leftX, topY + 5.5)
    doc.text(":", leftX + 24, topY + 5.5)
    doc.text("Hal", leftX, topY + 11)
    doc.text(":", leftX + 24, topY + 11)

    const currentDate = new Date().toLocaleDateString("id-ID", {
      day: "numeric",
      month: "long",
      year: "numeric",
    })

    const rightX = 112
    doc.text(`Semarang, ${currentDate}`, rightX, topY)
    doc.text("Kepada Yth.", rightX + 18, topY + 6.5)
    doc.text(`Kepala Kelurahan ${kelurahanVal}`, rightX, topY + 12.5)
    doc.text(
      `Kecamatan ${permohonan.kecamatan || userDefaults.kecamatan || ""}`,
      rightX,
      topY + 18,
    )
    doc.text("di", rightX, topY + 23.5)
    doc.setFont("helvetica", "bold")
    const kotaBawah = String(permohonan.kota || "SEMARANG")
      .toUpperCase()
      .replace(/^KOTA\s+/i, "")
    doc.text(kotaBawah, rightX + 22, topY + 29.5)
    doc.setLineWidth(0.35)
    doc.line(rightX + 22, topY + 30.3, rightX + 46, topY + 30.3)
    doc.setFont("helvetica", "normal")

    const pembukaY = 93
    doc.text("Bersama ini menerangkan bahwa :", 32, pembukaY)

    const numX = 22
    const labelX = 30
    const colonX = 86
    const valueX = 90
    const valueRightX = 188
    const lineHeight = 7.2
    let cursorY = pembukaY + 8

    const genderFlag =
      permohonan.jenis_kelamin === "Perempuan"
        ? "P"
        : permohonan.jenis_kelamin === "Laki-laki"
          ? "L"
          : "L/P"

    const ttlText = [
      permohonan.tempat_lahir || "-",
      permohonan.tanggal_lahir || "-",
    ]
      .filter(Boolean)
      .join(", ")

    const kewarganegaraanAgamaText = `${permohonan.kewarganegaraan || "-"} / ${permohonan.agama || "-"}`

    const infoRows = [
      { label: "Nama", value: permohonan.nama || "-", rightTag: genderFlag },
      { label: "Tempat / Tgl. Lahir", value: ttlText },
      { label: "Kewarganegaraan/ Agama", value: kewarganegaraanAgamaText },
      {
        label: "Status",
        value: permohonan.status || "Belum Kawin/Kawin/Janda/Duda",
      },
      {
        label: "Pendidikan terakhir",
        value: permohonan.pendidikan_terakhir || "-",
      },
      { label: "Pekerjaan", value: permohonan.pekerjaan || "-" },
      { label: "Alamat", value: permohonan.alamat || "-" },
      { label: "No. NIK", value: permohonan.nik || "-" },
      { label: "Keperluan", value: permohonan.keperluan || "-" },
      { label: "Keterangan lain-lain", value: "-" },
    ]

    infoRows.forEach((row, index) => {
      const valueWidth = row.rightTag
        ? valueRightX - valueX - 16
        : valueRightX - valueX
      const wrapped = doc.splitTextToSize(String(row.value), valueWidth)

      doc.text(`${index + 1}.`, numX, cursorY)
      doc.text(row.label, labelX, cursorY)
      doc.text(":", colonX, cursorY)
      doc.text(wrapped, valueX, cursorY)

      if (row.rightTag) {
        doc.text(row.rightTag, valueRightX, cursorY, { align: "right" })
      }

      cursorY += Math.max(wrapped.length, 1) * lineHeight
    })

    const closingY = cursorY + 6
    doc.text("Demikian untuk menjadikan periksa dan guna seperlunya.", 32, closingY)

    const signTopY = closingY + 13
    doc.text("Mengetahui", 47, signTopY, { align: "center" })
    doc.text(`Ketua RW. ${rwVal}`, 47, signTopY + 6, { align: "center" })
    doc.text(`Ketua RT. ${rtVal}  / RW ${rwVal}`, 148, signTopY + 6, {
      align: "center",
    })

    const signLineY = signTopY + 34
    doc.text("__________________________", 47, signLineY, { align: "center" })
    doc.text("__________________________", 148, signLineY, { align: "center" })

    const mainPdfBytes = doc.output("arraybuffer")
    const filename = `Surat_Pengantar_${(permohonan.nama || "pemohon").replace(/\s+/g, "_")}_${Date.now()}.pdf`

    if (!permohonan.lampiran) {
      doc.save(filename)
      return
    }

    try {
      const mainPdfDoc = await PDFDocument.load(mainPdfBytes)

      if (permohonan.lampiran.startsWith("data:image")) {
        const imageBytes = await fetch(permohonan.lampiran).then((r) =>
          r.arrayBuffer(),
        )
        const mime = permohonan.lampiran.split(";")[0].split(":")[1]
        const embeddedImage =
          mime === "image/png"
            ? await mainPdfDoc.embedPng(imageBytes)
            : await mainPdfDoc.embedJpg(imageBytes)
        const page = mainPdfDoc.addPage()
        const { width, height } = page.getSize()
        const maxImageWidth = width - 40
        const scale = Math.min(1, maxImageWidth / embeddedImage.width)
        const imgWidth = embeddedImage.width * scale
        const imgHeight = embeddedImage.height * scale

        page.drawImage(embeddedImage, {
          x: (width - imgWidth) / 2,
          y: (height - imgHeight) / 2,
          width: imgWidth,
          height: imgHeight,
        })
      } else if (permohonan.lampiran.startsWith("data:application/pdf")) {
        const pdfBase64 = permohonan.lampiran.split(",")[1] || ""
        const pdfBytes = Uint8Array.from(atob(pdfBase64), (c) => c.charCodeAt(0))
        const pdfDocToMerge = await PDFDocument.load(pdfBytes)
        const copiedPages = await mainPdfDoc.copyPages(
          pdfDocToMerge,
          pdfDocToMerge.getPageIndices(),
        )
        copiedPages.forEach((p) => mainPdfDoc.addPage(p))
      }

      const mergedBytes = await mainPdfDoc.save()
      const blob = new Blob([mergedBytes], { type: "application/pdf" })
      const url = URL.createObjectURL(blob)
      const a = document.createElement("a")
      a.href = url
      a.download = filename
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error("Error saat menggabungkan lampiran:", err)
      doc.save(filename)
    }
  }

  const getStatusBadge = (status) => {
    const statusConfig = {
      "Antrian layanan": {
        color: "bg-yellow-100 text-yellow-800",
        icon: Clock,
      },
      "Disetujui Pak RT": {
        color: "bg-blue-100 text-blue-800",
        icon: CheckCircle,
      },
      "TIDAK BISA edit surat": {
        color: "bg-red-100 text-red-800",
        icon: XCircle,
      },
      Ditolak: { color: "bg-red-100 text-red-800", icon: XCircle },
    }

    const config = statusConfig[status] || {
      color: "bg-gray-100 text-gray-800",
      icon: AlertCircle,
    }
    const Icon = config.icon

    return (
      <span
        className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-medium ${config.color}`}
      >
        <Icon className="w-3 h-3 mr-1" />
        {status}
      </span>
    )
  }

  const wilayahInputClass = isSuperAdmin
    ? "w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
    : "w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed"

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-800">Permohonan Surat</h1>
          <p className="text-sm text-gray-600 mt-1">
            Layanan Warga - Permohonan Surat
            {!canSelectAnyKK && userKKContext.no_kk
              ? ` • No. KK: ${userKKContext.no_kk}`
              : ""}
          </p>
        </div>
        <motion.button
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={() => handleOpenModal()}
          className="flex items-center px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus className="w-4 h-4 mr-2" />
          Buat Permohonan
        </motion.button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="flex items-center gap-2 mb-4">
          <Filter className="w-4 h-4 text-gray-600" />
          <h3 className="font-semibold text-gray-800">Filter</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Kepala Keluarga
            </label>
            {canSelectAnyKK ? (
              <select
                value={filterKepalaKeluarga}
                onChange={(e) => setFilterKepalaKeluarga(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="Keseluruhan">Keseluruhan</option>
                {kkOptions.map((item) => (
                  <option key={item.no_kk} value={item.no_kk}>
                    {item.label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                readOnly
                value={
                  kkOptions.find((k) => k.no_kk === userKKContext.normalizedNoKK)
                    ?.label ||
                  userDefaults.pemohon ||
                  userKKContext.no_kk ||
                  "-"
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed"
              />
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Kelurahan
            </label>
            <select
              value={filterKelurahan}
              onChange={(e) => setFilterKelurahan(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {kelurahanOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              RT / RW
            </label>
            <select
              value={filterRTRW}
              onChange={(e) => setFilterRTRW(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {rtRwOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Tahun Pembuatan
            </label>
            <select
              value={filterTahun}
              onChange={(e) => setFilterTahun(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {tahunOptions.map((year) => (
                <option key={year} value={year}>
                  {year}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Bulan Permohonan
            </label>
            <select
              value={filterBulan}
              onChange={(e) => setFilterBulan(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {bulanOptions.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Cari data permohonan..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                  Tanggal
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                  Nama Warga
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                  Pengajuan
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                  Disetujui Pak RT
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                  Perihal
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                  Alamat
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider">
                  Aksi
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {loading ? (
                <tr>
                  <td
                    colSpan="8"
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    Memuat data...
                  </td>
                </tr>
              ) : filteredPermohonan.length === 0 ? (
                <tr>
                  <td
                    colSpan="8"
                    className="px-4 py-8 text-center text-gray-500"
                  >
                    Tidak ada data permohonan
                  </td>
                </tr>
              ) : (
                filteredPermohonan.map((permohonan) => {
                  const isApproved =
                    permohonan.status_permohonan === "Disetujui Pak RT"
                  const showDownload = canDownloadPDF(
                    permohonan.status_permohonan,
                  )

                  return (
                    <tr key={permohonan.id} className="hover:bg-gray-50">
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {new Date(
                          permohonan.tanggal_pengajuan,
                        ).toLocaleDateString("id-ID")}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {permohonan.nama}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {permohonan.tanggal_pengajuan}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {isApproved ? "Ya" : "-"}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {permohonan.keperluan}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {permohonan.alamat}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {getStatusBadge(permohonan.status_permohonan)}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => openDetail(permohonan)}
                            className="text-blue-600 hover:text-blue-800"
                            title="Lihat Detail"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenModal(permohonan)}
                            className="text-green-600 hover:text-green-800"
                            title="Edit"
                          >
                            <Edit className="w-4 h-4" />
                          </button>
                          {showDownload && (
                            <button
                              onClick={() => generatePDF(permohonan)}
                              className="text-purple-600 hover:text-purple-800"
                              title="Unduh PDF"
                            >
                              <Download className="w-4 h-4" />
                            </button>
                          )}
                          {!isApproved && (
                            <button
                              onClick={() => handleDelete(permohonan)}
                              className="text-red-600 hover:text-red-800"
                              title="Hapus"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={handleCloseModal}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] overflow-y-auto"
            >
              <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
                <h2 className="text-xl font-bold text-gray-800">
                  {isEditMode
                    ? "Edit Permohonan Surat"
                    : "Form Online Pengajuan Surat Pengantar"}
                </h2>
                <button
                  onClick={handleCloseModal}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <form onSubmit={handleSubmit} className="p-6 space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Kota
                    </label>
                    <input
                      type="text"
                      value={formData.kota}
                      onChange={(e) =>
                        setFormData({ ...formData, kota: e.target.value })
                      }
                      className={wilayahInputClass}
                      readOnly={!isSuperAdmin}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Kecamatan
                    </label>
                    <input
                      type="text"
                      value={formData.kecamatan}
                      onChange={(e) =>
                        setFormData({ ...formData, kecamatan: e.target.value })
                      }
                      className={wilayahInputClass}
                      readOnly={!isSuperAdmin}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Kelurahan
                    </label>
                    <input
                      type="text"
                      value={formData.kelurahan}
                      onChange={(e) =>
                        setFormData({ ...formData, kelurahan: e.target.value })
                      }
                      className={wilayahInputClass}
                      readOnly={!isSuperAdmin}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        RT
                      </label>
                      <input
                        type="text"
                        value={formData.rt}
                        onChange={(e) =>
                          setFormData({ ...formData, rt: e.target.value })
                        }
                        className={wilayahInputClass}
                        readOnly={!isSuperAdmin}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        RW
                      </label>
                      <input
                        type="text"
                        value={formData.rw}
                        onChange={(e) =>
                          setFormData({ ...formData, rw: e.target.value })
                        }
                        className={wilayahInputClass}
                        readOnly={!isSuperAdmin}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pemohon / Nama KK
                    </label>
                    {canSelectAnyKK ? (
                      <select
                        value={formData.no_kk}
                        onChange={(e) => handleKKChange(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                      >
                        {kkOptions.map((item) => (
                          <option key={item.no_kk} value={item.no_kk}>
                            {item.label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type="text"
                        value={
                          formData.pemohon
                            ? `${formData.pemohon}${formData.no_kk ? ` (${formData.no_kk})` : ""}`
                            : formData.no_kk || "-"
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100 text-gray-600 cursor-not-allowed"
                        readOnly
                      />
                    )}
                    <p className="text-xs text-gray-500 mt-1">
                      {canSelectAnyKK
                        ? "Default KK akun login; dapat memilih KK warga lain"
                        : "Terkunci sesuai KK akun login"}
                    </p>
                  </div>

                  {!isEditMode && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Pilih Keluarga
                      </label>
                      <select
                        value={selectedKeluargaOption}
                        onChange={(e) => handleKeluargaSelect(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                      >
                        <option value="">-- Pilih Keluarga --</option>
                        {selectableWargaByKK.map((warga) => (
                          <option key={warga.id} value={warga.id}>
                            {warga.nama + (warga.nik ? ` - ${warga.nik}` : "")}
                          </option>
                        ))}
                        <option value="__lain_lain__">Lain-lain</option>
                      </select>
                      <p className="text-xs text-gray-500 mt-1">
                        Pilih anggota KK untuk autofill, atau Lain-lain untuk isi manual
                      </p>
                    </div>
                  )}
                </div>

                <div className="border-t border-gray-200 pt-4 space-y-4">
                  <h3 className="font-semibold text-gray-800">
                    Bersama ini mengajukan permohonan sbb:
                  </h3>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Nama <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.nama}
                      onChange={(e) =>
                        setFormData({ ...formData, nama: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      required
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Tempat Lahir
                      </label>
                      <input
                        type="text"
                        value={formData.tempat_lahir}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            tempat_lahir: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg"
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
                          setFormData({
                            ...formData,
                            tanggal_lahir: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Kewarganegaraan
                      </label>
                      <select
                        value={formData.kewarganegaraan}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            kewarganegaraan: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                      >
                        <option value="WNI">WNI</option>
                        <option value="WNA">WNA</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Agama
                      </label>
                      <select
                        value={formData.agama}
                        onChange={(e) =>
                          setFormData({ ...formData, agama: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                      >
                        <option value="">Pilih Agama</option>
                        <option value="Islam">Islam</option>
                        <option value="Kristen">Kristen</option>
                        <option value="Katholik">Katholik</option>
                        <option value="Hindu">Hindu</option>
                        <option value="Budha">Budha</option>
                        <option value="Kepercayaan">Kepercayaan</option>
                        <option value="Lain-Lain">Lain-Lain</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Jenis Kelamin
                      </label>
                      <select
                        value={formData.jenis_kelamin}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            jenis_kelamin: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                      >
                        <option value="">Pilih Jenis Kelamin</option>
                        <option value="Laki-laki">Laki-laki</option>
                        <option value="Perempuan">Perempuan</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Status
                      </label>
                      <select
                        value={formData.status}
                        onChange={(e) =>
                          setFormData({ ...formData, status: e.target.value })
                        }
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
                      >
                        <option value="Belum Kawin">Belum Kawin</option>
                        <option value="Kawin">Kawin</option>
                        <option value="Janda">Janda</option>
                        <option value="Duda">Duda</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pendidikan Terakhir
                    </label>
                    <select
                      value={formData.pendidikan_terakhir}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          pendidikan_terakhir: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white"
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
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Pekerjaan
                    </label>
                    <input
                      type="text"
                      value={formData.pekerjaan}
                      onChange={(e) =>
                        setFormData({ ...formData, pekerjaan: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Alamat
                    </label>
                    <textarea
                      value={formData.alamat}
                      onChange={(e) =>
                        setFormData({ ...formData, alamat: e.target.value })
                      }
                      rows="2"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      N.I.K <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.nik}
                      onChange={(e) =>
                        setFormData({ ...formData, nik: e.target.value })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Keperluan <span className="text-red-500">*</span>
                    </label>
                    <textarea
                      value={formData.keperluan}
                      onChange={(e) =>
                        setFormData({ ...formData, keperluan: e.target.value })
                      }
                      rows="3"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Lampiran (optional)
                    </label>
                    <input
                      type="file"
                      onChange={async (e) => {
                        const file = e.target.files[0]
                        if (file) {
                          const base64 = await convertToBase64(file)
                          setFormData({ ...formData, lampiran: base64 })
                        }
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                      ← File akan disimpan sebagai Base64
                    </p>
                  </div>
                </div>

                <div className="border-t border-gray-200 pt-4">
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                    <p className="text-sm text-gray-700 mb-2">
                      <strong>Mohon Perhatian,</strong>
                    </p>
                    <p className="text-sm text-gray-700">
                      Untuk percepatan pelayanan, sebaiknya sebelum anda
                      menyimpan proses permohonan ini, dapat
                      memberitahukan/melaporkan permohonan melalui RT dimohon
                      layanan (no_ayanan_Online+).
                    </p>
                  </div>
                  <div className="flex items-center mt-4">
                    <input
                      type="checkbox"
                      id="confirm"
                      className="mr-2"
                      required
                    />
                    <label htmlFor="confirm" className="text-sm text-gray-700">
                      menyatakan dengan ini data telah diisi dengan
                      sebenar-benarnya.
                    </label>
                  </div>
                </div>

                <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                  >
                    Simpan
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Detail Modal */}
      <AnimatePresence>
        {showDetailModal && selectedPermohonan && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
            onClick={() => setShowDetailModal(false)}
          >
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-lg shadow-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
            >
              <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between z-10">
                <h2 className="text-xl font-bold text-gray-800">
                  Detail Permohonan
                </h2>
                <button
                  onClick={() => setShowDetailModal(false)}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm font-medium text-gray-500">Nama</p>
                    <p className="text-base text-gray-900">
                      {selectedPermohonan.nama}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">NIK</p>
                    <p className="text-base text-gray-900">
                      {selectedPermohonan.nik}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">
                      Tempat, Tanggal Lahir
                    </p>
                    <p className="text-base text-gray-900">
                      {selectedPermohonan.tempat_lahir},{" "}
                      {selectedPermohonan.tanggal_lahir}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">
                      Jenis Kelamin
                    </p>
                    <p className="text-base text-gray-900">
                      {selectedPermohonan.jenis_kelamin}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Agama</p>
                    <p className="text-base text-gray-900">
                      {selectedPermohonan.agama}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">Status</p>
                    <p className="text-base text-gray-900">
                      {selectedPermohonan.status}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">
                      Pendidikan
                    </p>
                    <p className="text-base text-gray-900">
                      {selectedPermohonan.pendidikan_terakhir}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">
                      Pekerjaan
                    </p>
                    <p className="text-base text-gray-900">
                      {selectedPermohonan.pekerjaan}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm font-medium text-gray-500">Alamat</p>
                    <p className="text-base text-gray-900">
                      {selectedPermohonan.alamat}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <p className="text-sm font-medium text-gray-500">
                      Keperluan
                    </p>
                    <p className="text-base text-gray-900">
                      {selectedPermohonan.keperluan}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">
                      Status Permohonan
                    </p>
                    <div className="mt-1">
                      {getStatusBadge(selectedPermohonan.status_permohonan)}
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-gray-500">
                      Tanggal Pengajuan
                    </p>
                    <p className="text-base text-gray-900">
                      {new Date(
                        selectedPermohonan.tanggal_pengajuan,
                      ).toLocaleDateString("id-ID")}
                    </p>
                  </div>
                </div>

                {(selectedPermohonan.status_permohonan === "Ditolak" ||
                  selectedPermohonan.keterangan_penolakan) && (
                  <div className="border border-red-200 bg-red-50 rounded-lg p-4 space-y-2">
                    <p className="text-sm font-semibold text-red-800">
                      Keterangan Penolakan
                    </p>
                    {canUpdateStatus ? (
                      <div className="space-y-2">
                        <textarea
                          rows="3"
                          value={keteranganDraft}
                          onChange={(e) => setKeteranganDraft(e.target.value)}
                          placeholder="Tuliskan keterangan penolakan..."
                          className="w-full px-3 py-2 border border-red-300 rounded-lg bg-white text-sm text-gray-900 focus:ring-2 focus:ring-red-500"
                        />
                        <div className="flex justify-end">
                          <button
                            type="button"
                            onClick={handleSaveKeterangan}
                            disabled={savingKeterangan}
                            className="inline-flex items-center px-3 py-1.5 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm disabled:opacity-60"
                          >
                            <Save className="w-4 h-4 mr-1.5" />
                            {savingKeterangan
                              ? "Menyimpan..."
                              : "Simpan Keterangan"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-red-900">
                        {selectedPermohonan.keterangan_penolakan || "-"}
                      </p>
                    )}
                  </div>
                )}

                {canUpdateStatus && (
                  <div className="border-t border-gray-200 pt-4">
                    <p className="text-sm font-medium text-gray-700 mb-2">
                      Ubah Status:
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() =>
                          handleUpdateStatus(
                            selectedPermohonan,
                            "Antrian layanan",
                          )
                        }
                        className="px-3 py-1 bg-yellow-100 text-yellow-800 rounded-lg hover:bg-yellow-200 text-sm"
                      >
                        Antrian layanan
                      </button>
                      <button
                        onClick={() =>
                          handleUpdateStatus(
                            selectedPermohonan,
                            "Disetujui Pak RT",
                          )
                        }
                        className="px-3 py-1 bg-blue-100 text-blue-800 rounded-lg hover:bg-blue-200 text-sm"
                      >
                        Disetujui Pak RT
                      </button>
                      <button
                        onClick={() =>
                          handleUpdateStatus(selectedPermohonan, "Ditolak")
                        }
                        className="px-3 py-1 bg-red-100 text-red-800 rounded-lg hover:bg-red-200 text-sm"
                      >
                        Ditolak
                      </button>
                    </div>
                  </div>
                )}

                {selectedPermohonan.lampiran && (
                  <div className="col-span-2 mt-4">
                    <p className="text-sm font-medium text-gray-500">
                      Lampiran
                    </p>
                    {selectedPermohonan.lampiran.startsWith("data:image") ? (
                      <img
                        src={selectedPermohonan.lampiran}
                        alt="Lampiran"
                        className="mt-2 rounded-md border border-gray-200 max-h-64 object-contain"
                      />
                    ) : selectedPermohonan.lampiran.startsWith(
                        "data:application/pdf",
                      ) ? (
                      <iframe
                        src={selectedPermohonan.lampiran}
                        title="Lampiran PDF"
                        className="mt-2 w-full h-64 border rounded-md"
                      />
                    ) : (
                      <a
                        href={selectedPermohonan.lampiran}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-blue-600 underline mt-2 block"
                      >
                        Buka Lampiran
                      </a>
                    )}
                  </div>
                )}

                <div className="flex justify-end gap-3 border-t border-gray-200 pt-4">
                  {canDownloadPDF(selectedPermohonan.status_permohonan) && (
                    <button
                      onClick={() => generatePDF(selectedPermohonan)}
                      className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 transition-colors flex items-center"
                    >
                      <Download className="w-4 h-4 mr-2" />
                      Unduh PDF
                    </button>
                  )}
                  <button
                    onClick={() => setShowDetailModal(false)}
                    className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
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

export default PermohonanSuratPage