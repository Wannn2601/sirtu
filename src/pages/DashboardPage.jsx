"use client"

import { useState, useEffect, useMemo } from "react"
import { motion } from "framer-motion"
import { Users, Database, Home, Wallet, Building2 } from "lucide-react"
import { useAppState, useAppContext } from "../contexts/AppContext"
import { firestoreService } from "../services/firebase"
import { toKey } from "../utils/helpers"
import Swal from "sweetalert2"

const MONTH_KEYS = [
  "januari",
  "februari",
  "maret",
  "april",
  "mei",
  "juni",
  "juli",
  "agustus",
  "september",
  "oktober",
  "november",
  "desember",
]

const safeParseJSON = (raw) => {
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

const expandMonthRange = (startKey, endKey) => {
  const result = []
  let cursor = startKey

  while (cursor <= endKey) {
    result.push(cursor)
    const [y, m] = cursor.split("-")
    const next = new Date(Number(y), Number(m), 1)
    cursor = `${next.getFullYear()}-${String(next.getMonth()).padStart(2, "0")}`
  }
  return result
}

const getRewardMonths = (reward) => {
  if (!reward?.start || !reward?.end) return []
  const [sM, sY] = String(reward.start).split(":")
  const [eM, eY] = String(reward.end).split(":")
  if (!sM || !sY || !eM || !eY) return []
  const startKey = `${sY}-${sM.padStart(2, "0")}`
  const endKey = `${eY}-${eM.padStart(2, "0")}`
  const allMonths = expandMonthRange(startKey, endKey)
  const count = Number(reward.bebasBulan || 1)
  return allMonths.slice(Math.max(0, allMonths.length - count))
}

const isRewardMonth = (monthYM, reward) => {
  const rewardMonths = getRewardMonths(reward)
  return rewardMonths.includes(monthYM)
}

const DashboardPage = () => {
  const state = useAppState()
  const { syncDummyDataToFirebase } = useAppContext()

  const [syncing, setSyncing] = useState(false)
  const [loadingStats, setLoadingStats] = useState(true)
  const [kkData, setKkData] = useState([])
  const [wargaData, setWargaData] = useState([])
  const [hunianData, setHunianData] = useState([])
  const [laporanKeuanganData, setLaporanKeuanganData] = useState([])
  const [rewardData, setRewardData] = useState([])
  const [keringananData, setKeringananData] = useState([])
  const [iurRates, setIurRates] = useState([])
  const [usersList, setUsersList] = useState([])
  const [storedUser, setStoredUser] = useState(null)

  useEffect(() => {
    if (typeof window === "undefined") return
    const parsedUser = safeParseJSON(localStorage.getItem("app_user"))
    setStoredUser(parsedUser)
  }, [state?.auth])

  const loadDashboardData = async () => {
    try {
      setLoadingStats(true)
      const [
        kkRes,
        wargaRes,
        hunianRes,
        keuanganRes,
        usersRes,
        rewardsRes,
        keringananRes,
        ratesRes,
      ] = await Promise.all([
        firestoreService.getAll("kkData"),
        firestoreService.getAll("wargaData"),
        firestoreService.getAll("hunian"),
        firestoreService.getAll("laporanKeuangan"),
        firestoreService.getAll("users"),
        firestoreService.getAll("rewardSadarIW"),
        firestoreService.getAll("keringananIUR"),
        firestoreService.getAll("iurRates"),
      ])

      setKkData(Array.isArray(kkRes) ? kkRes : [])
      setWargaData(Array.isArray(wargaRes) ? wargaRes : [])

      if (Array.isArray(hunianRes) && hunianRes.length > 0) {
        setHunianData(hunianRes)
      } else if (Array.isArray(state?.dataHunian?.data)) {
        setHunianData(state.dataHunian.data)
      } else {
        setHunianData([])
      }

      setLaporanKeuanganData(Array.isArray(keuanganRes) ? keuanganRes : [])
      setUsersList(Array.isArray(usersRes) ? usersRes : [])
      setRewardData(Array.isArray(rewardsRes) ? rewardsRes : [])
      setKeringananData(Array.isArray(keringananRes) ? keringananRes : [])
      setIurRates(Array.isArray(ratesRes) ? ratesRes : [])
    } catch (error) {
      console.error("Error loading dashboard stats:", error)
    } finally {
      setLoadingStats(false)
    }
  }

  useEffect(() => {
    loadDashboardData()
  }, [])

  useEffect(() => {
    if (
      Array.isArray(state?.dataHunian?.data) &&
      state.dataHunian.data.length > 0
    ) {
      setHunianData(state.dataHunian.data)
    }
  }, [state?.dataHunian?.data])

  const currentUser = useMemo(() => {
    const contextUser =
      state?.auth?.user && Object.keys(state.auth.user).length > 0
        ? state.auth.user
        : null

    const baseUser = contextUser || storedUser || {}

    const matchedFirestoreUser = usersList.find((u) => {
      if (
        baseUser?.id !== undefined &&
        baseUser?.id !== null &&
        u?.id !== undefined
      ) {
        return String(u.id) === String(baseUser.id)
      }
      if (baseUser?.username && u?.username) {
        return (
          String(u.username).toLowerCase() ===
          String(baseUser.username).toLowerCase()
        )
      }
      return false
    })

    return {
      ...(matchedFirestoreUser || {}),
      ...baseUser,
    }
  }, [state?.auth?.user, storedUser, usersList])

  const levelAkses = useMemo(() => {
    const rawLevel = currentUser?.level_akun || ""
    return String(rawLevel).trim() || "-"
  }, [currentUser])

  useEffect(() => {
    console.log("=== CEK LOG LEVEL USER ===")
    console.log("state?.auth:", state?.auth)
    console.log("state?.auth?.userLevel:", state?.auth?.userLevel)
    console.log("currentUser:", currentUser)
    console.log("currentUser?.level:", currentUser?.level)
    console.log("currentUser?.level_akun:", currentUser?.level_akun)
    console.log("levelAkses (hasil akhir):", levelAkses)
    console.log("===========================")
  }, [state?.auth, currentUser, levelAkses])

  const namaKkLogin =
    currentUser?.nama_kepala_keluarga ||
    currentUser?.nama ||
    currentUser?.username ||
    "-"

  const rt = currentUser?.rt || currentUser?.RT || "-"
  const rw = currentUser?.rw || currentUser?.RW || "-"
  const kelurahan = currentUser?.kelurahan || currentUser?.Kelurahan || "-"
  const kabKota =
    currentUser?.kabupaten_kota ||
    currentUser?.kota ||
    currentUser?.Kota ||
    "-"

  const handleSyncToFirebase = async () => {
    const result = await Swal.fire({
      title: "Konfirmasi Sync Data",
      text: "Apakah Anda yakin ingin mengirim data dummy ke Firebase? Data yang sudah ada akan ditambahkan.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Ya, Sync Data",
      cancelButtonText: "Batal",
    })

    if (result.isConfirmed) {
      try {
        setSyncing(true)
        await syncDummyDataToFirebase()
        await loadDashboardData()

        Swal.fire({
          icon: "success",
          title: "Sync Berhasil!",
          text: "Data dummy berhasil dikirim ke Firebase",
          timer: 2000,
          showConfirmButton: false,
        })
      } catch (error) {
        Swal.fire({
          icon: "error",
          title: "Sync Gagal!",
          text: "Terjadi kesalahan saat sync data ke Firebase",
        })
      } finally {
        setSyncing(false)
      }
    }
  }

  const formatRupiahNumber = (amount) => {
    return new Intl.NumberFormat("id-ID", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount || 0)
  }

  const metrics = useMemo(() => {
    const jumlahKKTerdata = kkData.length
    const jmlKKTetap = kkData.filter(
      (kk) => (kk.status_kk || "").trim().toLowerCase() === "tetap",
    ).length
    const jmlKKTidakTetap = kkData.filter(
      (kk) =>
        (kk.status_kk || "").trim().toLowerCase() !== "tetap" &&
        (kk.status_kk || "").trim() !== "",
    ).length

    const jmlhDataWarga = wargaData.length
    const jmlWargaL = wargaData.filter((w) => {
      const jk = (w.jenis_kelamin || "").trim().toLowerCase()
      return jk === "laki-laki" || jk === "l"
    }).length
    const jmlWargaP = wargaData.filter((w) => {
      const jk = (w.jenis_kelamin || "").trim().toLowerCase()
      return jk === "perempuan" || jk === "p"
    }).length

    // Data Hunian & Peruntukan
    const jml_hunian = hunianData.length
    const peruntuk_tempat_tinggal = hunianData.filter(
      (h) =>
        (h.status_peruntukan || "").trim().toLowerCase() === "tempat tinggal",
    ).length
    const peruntuk_kost = hunianData.filter((h) => {
      const p = (h.status_peruntukan || "").trim().toLowerCase()
      return p === "kos" || p === "kost"
    }).length
    const peruntuk_kantor = hunianData.filter(
      (h) => (h.status_peruntukan || "").trim().toLowerCase() === "kantor",
    ).length

    // Saldo Keuangan: IV. Saldo Kas (I - II) + III
    const today = new Date()
    const selectedYear = today.getFullYear()
    const selectedMonth = String(today.getMonth() + 1).padStart(2, "0")
    const selectedPembukuan = "RT"

    const filteredBulanIni = laporanKeuanganData.filter((item) => {
      if (!item.tanggal) return false
      const [yearStr, monthStr] = String(item.tanggal).split("-")
      const itemYear = Number.parseInt(yearStr, 10)
      const pembukuan = (item.pembukuan || "").trim().toUpperCase()

      return (
        itemYear === selectedYear &&
        monthStr === selectedMonth &&
        pembukuan === selectedPembukuan
      )
    })

    const totalPenerimaan = filteredBulanIni.reduce((sum, trans) => {
      if (
        trans.jenis_pembukuan === "Penerimaan" ||
        Number(trans.penerimaan) > 0
      ) {
        const val =
          Number(trans.pengeluaran) > 0
            ? Number(trans.pengeluaran)
            : Number(trans.penerimaan) || 0
        return sum + val
      }
      return sum
    }, 0)

    const totalPengeluaran = filteredBulanIni.reduce((sum, trans) => {
      if (
        trans.jenis_pembukuan === "Pengeluaran" ||
        Number(trans.pengeluaran) > 0
      ) {
        const val =
          Number(trans.pengeluaran) > 0
            ? Number(trans.pengeluaran)
            : Number(trans.penerimaan) || 0
        return sum + val
      }
      return sum
    }, 0)

    const currentMonthNum = Number.parseInt(selectedMonth, 10)
    const lastMonth = currentMonthNum === 1 ? 12 : currentMonthNum - 1
    const lastMonthYear = currentMonthNum === 1 ? selectedYear - 1 : selectedYear

    const transaksiBulanSebelumnya = laporanKeuanganData.filter((item) => {
      if (!item.tanggal) return false
      const [yearStr, monthStr] = String(item.tanggal).split("-")
      const year = Number.parseInt(yearStr, 10)
      const month = Number.parseInt(monthStr, 10)
      const pembukuan = (item.pembukuan || "").trim().toUpperCase()

      if (pembukuan !== selectedPembukuan) return false
      if (year < lastMonthYear) return true
      if (year === lastMonthYear && month <= lastMonth) return true
      return false
    })

    const totalPenerimaanSebelumnya = transaksiBulanSebelumnya.reduce(
      (sum, item) => sum + (Number(item.penerimaan) || 0),
      0,
    )
    const totalPengeluaranSebelumnya = transaksiBulanSebelumnya.reduce(
      (sum, item) => sum + (Number(item.pengeluaran) || 0),
      0,
    )

    const saldoKasBulanLalu =
      totalPenerimaanSebelumnya - totalPengeluaranSebelumnya

    const saldoKeuangan =
      totalPenerimaan - totalPengeluaran + saldoKasBulanLalu

    // Piutang IPL Warga: akumulasi tunggakan iuran warga yang belum dibayar
    const getNominalForMonth = (monthKey, year) => {
      const monthIndex = MONTH_KEYS.indexOf(monthKey) + 1
      const key = `${monthIndex}-${year}`
      const keyZeroPad = `${String(monthIndex).padStart(2, "0")}-${year}`

      let rate = iurRates.find((r) => {
        const formatted = (r.bulan_berlaku || "").replace(/^(\d{1})-/, "$1-")
        return (
          formatted === key ||
          formatted === keyZeroPad ||
          (Number(r.bulan) === monthIndex && Number(r.tahun) === year)
        )
      })

      if (!rate && iurRates.length > 0) {
        const sortedRates = [...iurRates].sort((a, b) => {
          const [mA, yA] = (a.bulan_berlaku || "1-2026").split("-").map(Number)
          const [mB, yB] = (b.bulan_berlaku || "1-2026").split("-").map(Number)
          return yA * 12 + mA - (yB * 12 + mB)
        })

        const validRates = sortedRates.filter((r) => {
          const [m, y] = (r.bulan_berlaku || "1-2026").split("-").map(Number)
          return y * 12 + m <= year * 12 + monthIndex
        })

        rate = validRates.length > 0 ? validRates[validRates.length - 1] : sortedRates[0]
      }

      return rate ? Number(rate.besaran_iuran) || 0 : 15000
    }

    const getAdjustedPaymentStatus = (warga, monthKey, year, nominalAmount) => {
      try {
        const monthIndex = MONTH_KEYS.indexOf(monthKey) + 1
        const monthYM = `${year}-${String(monthIndex).padStart(2, "0")}`
        const namaKK = warga.nama_kepala_keluarga || warga.nama
        const pembukuan = warga.pembukuan || "RT"

        for (const reward of rewardData) {
          if ((reward.pembukuan || "").toUpperCase() !== pembukuan.toUpperCase())
            continue
          if (
            !reward.kepalaWarga ||
            !namaKK ||
            reward.kepalaWarga.toLowerCase() !== namaKK.toLowerCase()
          )
            continue

          const [sM, sY] = String(reward.start || "").split(":")
          const [eM, eY] = String(reward.end || "").split(":")
          if (!sM || !sY || !eM || !eY) continue
          const startKey = `${sY}-${sM.padStart(2, "0")}`
          const endKey = `${eY}-${eM.padStart(2, "0")}`

          if (startKey <= monthYM && monthYM <= endKey) {
            if (isRewardMonth(monthYM, reward)) {
              return { status: "reward", amount: 0 }
            }
          }
        }

        for (const k of keringananData) {
          if ((k.pembukuan || "").toUpperCase() !== pembukuan.toUpperCase())
            continue
          if (
            !k.kepalaWarga ||
            !namaKK ||
            k.kepalaWarga.toLowerCase() !== namaKK.toLowerCase()
          )
            continue

          const kStart = toKey(k.start)
          const kEnd = toKey(k.end)
          if (!kStart || !kEnd) continue

          if (kStart <= monthYM && monthYM <= kEnd) {
            if (k.jenis === "PEMBEBASAN" || k.jenis === "PENGHAPUSAN") {
              return { status: k.jenis, amount: 0 }
            }

            if (k.jenis === "KERINGANAN") {
              let amount = nominalAmount
              if (k.bentuk === "rupiah") {
                amount = Math.max(0, nominalAmount - (k.potongan || 0))
              } else {
                amount = Math.max(
                  0,
                  nominalAmount * (1 - (k.persen || 0) / 100),
                )
              }
              return { status: "keringanan", amount }
            }
          }
        }

        return null
      } catch (err) {
        console.error("Error adjustment:", err)
        return null
      }
    }

    const currentRealYear = today.getFullYear()
    const currentRealMonth = today.getMonth() + 1

    const piutangIplWarga = Array.isArray(kkData)
      ? kkData.reduce((sumAllWarga, w) => {
          let totalTunggakanWarga = 0

          MONTH_KEYS.forEach((monthKey, index) => {
            const monthNumber = index + 1
            const raw = w[`payments_${selectedYear}`]?.[monthKey] || null
            const nominal = getNominalForMonth(monthKey, selectedYear)

            const base = {
              amount: raw?.amount ?? nominal,
              originalAmount: nominal,
              status: raw?.status ?? "belum_bayar",
              isReward: false,
              isPembebasan: false,
              isPenghapusan: false,
              isKeringanan: false,
            }

            const adj = getAdjustedPaymentStatus(
              w,
              monthKey,
              selectedYear,
              nominal,
            )

            if (adj) {
              base.amount = adj.amount
              if (adj.status === "reward") {
                base.isReward = true
                base.status = "reward"
                base.amount = 0
                base.originalAmount = nominal
              } else if (adj.status === "PEMBEBASAN") {
                base.isPembebasan = true
                base.status = "bebas"
                base.amount = 0
              } else if (adj.status === "PENGHAPUSAN") {
                base.isPenghapusan = true
                base.status = "hapus"
                base.amount = 0
              } else if (adj.status === "keringanan") {
                base.isKeringanan = true
                base.status = "keringanan"
              }
            } else {
              base.status = raw?.status ?? "belum_bayar"
              base.amount =
                raw?.status === "lunas" ? raw?.amount ?? nominal : nominal
            }

            const nominalRate =
              base.originalAmount || getNominalForMonth(monthKey, selectedYear)
            const isFutureMonthInCurrentYear =
              selectedYear === currentRealYear && monthNumber > currentRealMonth
            const isPastOrCurrentYear = selectedYear <= currentRealYear

            if (base.isPembebasan || base.isPenghapusan || base.isReward) {
              return
            }

            if (base.isKeringanan) {
              if (
                base.status !== "lunas" &&
                (isPastOrCurrentYear || !isFutureMonthInCurrentYear)
              ) {
                totalTunggakanWarga += base.amount > 0 ? base.amount : nominalRate
              }
              return
            }

            if (
              base.status !== "lunas" &&
              (isPastOrCurrentYear || !isFutureMonthInCurrentYear)
            ) {
              totalTunggakanWarga += nominalRate
            }
          })

          return sumAllWarga + totalTunggakanWarga
        }, 0)
      : 0

    return {
      jumlahKKTerdata,
      jmlKKTetap,
      jmlKKTidakTetap,
      jmlhDataWarga,
      jmlWargaL,
      jmlWargaP,
      jml_hunian,
      peruntuk_tempat_tinggal,
      peruntuk_kost,
      peruntuk_kantor,
      saldoKeuangan,
      piutangIplWarga,
    }
  }, [
    kkData,
    wargaData,
    hunianData,
    laporanKeuanganData,
    rewardData,
    keringananData,
    iurRates,
  ])

  return (
    <div className="space-y-6">
      {/* Header Sambutan */}
      <div className="bg-white rounded-lg shadow-sm p-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
        >
          <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-xl md:text-2xl font-bold text-gray-800">
                Selamat Datang, {namaKkLogin} di Sistem Informasi Layanan RT-KU
              </h1>
              <p className="text-gray-700">
                Warga RT {rt} RW {rw} Kelurahan {kelurahan} Kab./Kota {kabKota}
              </p>
              <p className="text-sm font-medium text-blue-700 pt-1">
                Anda login sebagai :{" "}
                <span className="uppercase font-bold">{levelAkses}</span>
              </p>
            </div>

            {/* {String(levelAkses).toLowerCase() === "superadmin" && (
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handleSyncToFirebase}
                disabled={syncing}
                className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors duration-200 disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
              >
                {syncing ? (
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white" />
                ) : (
                  <Database className="w-4 h-4" />
                )}
                <span>{syncing ? "Syncing..." : "Sync ke Firebase"}</span>
              </motion.button>
            )} */}
          </div>
        </motion.div>
      </div>

      {/* Ringkasan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {/* Total Kepala Keluarga */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.05 }}
          className="bg-white rounded-lg shadow-sm p-6 border border-gray-100"
        >
          <div className="flex items-start justify-between">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-gray-600">
                Total Kepala Keluarga :
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {loadingStats ? "..." : `${metrics.jumlahKKTerdata} KK`}
              </p>
              <div className="pt-2 space-y-1 text-sm text-gray-700">
                <p>
                  Penduduk Tetap :{" "}
                  <span className="font-semibold">
                    {loadingStats ? "..." : `${metrics.jmlKKTetap} KK`}
                  </span>
                </p>
                <p>
                  Penduduk Tidak Tetap :{" "}
                  <span className="font-semibold">
                    {loadingStats ? "..." : `${metrics.jmlKKTidakTetap} KK`}
                  </span>
                </p>
              </div>
            </div>
            <div className="bg-indigo-500 p-3 rounded-lg">
              <Home className="w-6 h-6 text-white" />
            </div>
          </div>
        </motion.div>

        {/* Jumlah Warga Terdata */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
          className="bg-white rounded-lg shadow-sm p-6 border border-gray-100"
        >
          <div className="flex items-start justify-between">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-gray-600">
                Jumlah Warga Terdata :
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {loadingStats ? "..." : `${metrics.jmlhDataWarga} Jiwa`}
              </p>
              <div className="pt-2 space-y-1 text-sm text-gray-700">
                <p>
                  Laki-Laki :{" "}
                  <span className="font-semibold">
                    {loadingStats ? "..." : `${metrics.jmlWargaL} Jiwa`}
                  </span>
                </p>
                <p>
                  Perempuan :{" "}
                  <span className="font-semibold">
                    {loadingStats ? "..." : `${metrics.jmlWargaP} Jiwa`}
                  </span>
                </p>
              </div>
            </div>
            <div className="bg-blue-500 p-3 rounded-lg">
              <Users className="w-6 h-6 text-white" />
            </div>
          </div>
        </motion.div>

        {/* Hunian */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.12 }}
          className="bg-white rounded-lg shadow-sm p-6 border border-gray-100"
        >
          <div className="flex items-start justify-between">
            <div className="space-y-1.5 w-full">
              <p className="text-sm font-semibold text-gray-600">Hunian :</p>
              <p className="text-sm text-gray-700">
                Jumlah rumah terdata :{" "}
                <span className="text-lg font-bold text-gray-900">
                  {loadingStats ? "..." : `${metrics.jml_hunian} rumah`}
                </span>
              </p>
              <div className="pt-2 space-y-1 text-sm text-gray-700">
                <p className="font-semibold text-gray-600">Peruntukan :</p>
                <div className="flex justify-between pr-2">
                  <span>Tempat Tinggal</span>
                  <span className="font-semibold">
                    {loadingStats
                      ? "..."
                      : `${metrics.peruntuk_tempat_tinggal} rumah`}
                  </span>
                </div>
                <div className="flex justify-between pr-2">
                  <span>Kos</span>
                  <span className="font-semibold">
                    {loadingStats ? "..." : `${metrics.peruntuk_kost} rumah`}
                  </span>
                </div>
                <div className="flex justify-between pr-2">
                  <span>Kantor</span>
                  <span className="font-semibold">
                    {loadingStats ? "..." : `${metrics.peruntuk_kantor} rumah`}
                  </span>
                </div>
              </div>
            </div>
            <div className="bg-amber-500 p-3 rounded-lg shrink-0">
              <Building2 className="w-6 h-6 text-white" />
            </div>
          </div>
        </motion.div>

        {/* Saldo Keuangan */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.15 }}
          className="bg-white rounded-lg shadow-sm p-6 border border-gray-100"
        >
          <div className="flex items-start justify-between">
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-gray-600">
                Saldo Keuangan :
              </p>
              <p className="text-2xl font-bold text-gray-900">
                {loadingStats
                  ? "..."
                  : `Rp. ${formatRupiahNumber(metrics.saldoKeuangan)},-`}
              </p>
              <div className="pt-2 text-sm text-gray-700">
                <p>
                  Piutang IPL Warga :{" "}
                  <span className="font-semibold text-rose-600">
                    {loadingStats
                      ? "..."
                      : `Rp. ${formatRupiahNumber(metrics.piutangIplWarga)},-`}
                  </span>
                </p>
              </div>
              {/* <p className="text-xs text-gray-500 pt-2">
                IV. Saldo Kas (I - II) + III
              </p> */}
            </div>
            <div className="bg-emerald-500 p-3 rounded-lg">
              <Wallet className="w-6 h-6 text-white" />
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}

export default DashboardPage