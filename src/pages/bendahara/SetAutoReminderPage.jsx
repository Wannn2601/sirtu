"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import {
  Calendar,
  Clock,
  Send,
  Save,
  BellRing,
  CheckCircle2,
  Search,
} from "lucide-react";
import Swal from "sweetalert2";
import { firestoreService } from "../../services/firebase";
import { toKey } from "../../utils/helpers";

const KATEGORI_OPTIONS = [
  "Tempat Tinggal",
  "Tempat Usaha",
  "Kantor",
  "Kos/Perseorangan",
];

const DEFAULT_KATEGORI = "Tempat Tinggal";

const FONNTE_TOKEN = "znnG3G6TfBh2g7z2Hcgf";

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
];

const MONTH_LABELS_ID = [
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
];

const normalizeKategori = (rawKategori) => {
  const cleaned = String(rawKategori || "")
    .trim()
    .toLowerCase();

  if (!cleaned) return DEFAULT_KATEGORI;

  const matched = KATEGORI_OPTIONS.find(
    (opt) => opt.toLowerCase() === cleaned
  );
  if (matched) return matched;

  if (
    cleaned.includes("kos") ||
    cleaned.includes("perseorangan") ||
    cleaned.includes("kontrakan")
  ) {
    return "Kos/Perseorangan";
  }
  if (
    cleaned.includes("usaha") ||
    cleaned.includes("toko") ||
    cleaned.includes("warung")
  ) {
    return "Tempat Usaha";
  }
  if (cleaned.includes("kantor") || cleaned.includes("instansi")) {
    return "Kantor";
  }
  if (
    cleaned.includes("tinggal") ||
    cleaned.includes("rumah") ||
    cleaned.includes("hunian")
  ) {
    return "Tempat Tinggal";
  }

  return DEFAULT_KATEGORI;
};

const resolveWargaKategori = (warga) =>
  normalizeKategori(warga?.kategori || warga?.kategori_akun);

const resolveWargaPhone = (warga) =>
  String(
    warga?.no_hp ||
      warga?.whatsapp ||
      warga?.telepon ||
      warga?.no_telepon ||
      ""
  ).trim();

const formatAlamat = (data) => {
  const alamat = String(data?.alamat || data?.alamat_tinggal || "").trim();
  const noRumah = String(data?.no_rumah || data?.nomor_rumah || "").trim();
  const parts = [];
  if (alamat) parts.push(alamat);
  if (noRumah) parts.push(`No. ${noRumah}`);
  return parts.join(" ") || "-";
};

const formatRupiah = (amount) => {
  const num = Number(amount) || 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(num);
};

const formatNominalPlain = (amount) => {
  const num = Number(amount) || 0;
  return num.toLocaleString("id-ID");
};

const getTodayDateStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getCurrentTimeStr = () => {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return `${h}:${min}`;
};

const SetAutoReminderPage = () => {
  const now = new Date();

  const [wargaData, setWargaData] = useState([]);
  const [rewardData, setRewardData] = useState([]);
  const [keringananData, setKeringananData] = useState([]);
  const [iurRates, setIurRates] = useState([]);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [savingSchedule, setSavingSchedule] = useState(false);

  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedMonthIndex, setSelectedMonthIndex] = useState(now.getMonth()); // 0..11
  const [reminderDate, setReminderDate] = useState(getTodayDateStr());
  const [reminderTime, setReminderTime] = useState("08:00");
  const [autoEnabled, setAutoEnabled] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedWargaIds, setSelectedWargaIds] = useState([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const lastTriggeredKeyRef = useRef("");
  const sendingRef = useRef(false);

  const loadAllData = async () => {
    try {
      setLoading(true);
      const userId = localStorage.getItem("userId") || "1";

      const [kkResult, rewards, keringanan, rates, schedules, usersList] =
        await Promise.all([
          firestoreService.getAll("kkData"),
          firestoreService.getAll("rewardSadarIW"),
          firestoreService.getAll("keringananIUR"),
          firestoreService.getAll("iurRates"),
          firestoreService.getAll("autoReminderSchedule").catch(() => []),
          firestoreService.getAll("users").catch(() => []),
        ]);

      const currentUser =
        (usersList || []).find((u) => u.id?.toString() === userId) ||
        (usersList || []).find(
          (u) => u.level === "superadmin" && u.status === "aktif"
        ) ||
        null;

      setUserData(currentUser);
      setWargaData(kkResult || []);
      setRewardData(rewards || []);
      setKeringananData(keringanan || []);
      setIurRates(rates || []);

      if (Array.isArray(schedules) && schedules.length > 0) {
        const sorted = [...schedules].sort((a, b) => {
          const tA = a.updatedAt?.seconds || a.updatedAt || 0;
          const tB = b.updatedAt?.seconds || b.updatedAt || 0;
          return Number(tB) - Number(tA);
        });
        const activeConfig = sorted[0];
        if (activeConfig.tanggal_pengiriman) {
          setReminderDate(activeConfig.tanggal_pengiriman);
        }
        if (activeConfig.jam_pengiriman) {
          setReminderTime(activeConfig.jam_pengiriman);
        }
        if (activeConfig.tahun_buku) {
          setSelectedYear(Number(activeConfig.tahun_buku));
        }
        if (
          typeof activeConfig.bulan_penagihan_index === "number" &&
          activeConfig.bulan_penagihan_index >= 0 &&
          activeConfig.bulan_penagihan_index <= 11
        ) {
          setSelectedMonthIndex(activeConfig.bulan_penagihan_index);
        }
        if (typeof activeConfig.aktif === "boolean") {
          setAutoEnabled(activeConfig.aktif);
        }
      }
    } catch (error) {
      console.error("Error loading auto reminder data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const pickRateForKategori = (candidates, kategori) => {
    if (!Array.isArray(candidates) || candidates.length === 0) return null;
    const targetCat = normalizeKategori(kategori).toLowerCase();

    const exactCatRate = candidates.find(
      (r) =>
        String(r.kategori || r.kategori_akun || "")
          .trim()
          .toLowerCase() === targetCat
    );
    if (exactCatRate) return exactCatRate;

    const generalRate = candidates.find(
      (r) => !String(r.kategori || r.kategori_akun || "").trim()
    );
    return generalRate || candidates[0];
  };

  const getNominalForMonth = (monthKey, year, kategori = DEFAULT_KATEGORI) => {
    const monthIndex = MONTH_KEYS.indexOf(monthKey) + 1;
    const key = `${monthIndex}-${year}`;
    const keyZeroPad = `${String(monthIndex).padStart(2, "0")}-${year}`;

    const matchingRates = iurRates.filter((r) => {
      const formatted = (r.bulan_berlaku || "").replace(/^(\d{1})-/, "$1-");
      return (
        formatted === key ||
        formatted === keyZeroPad ||
        (Number(r.bulan) === monthIndex && Number(r.tahun) === year)
      );
    });

    let rate = pickRateForKategori(matchingRates, kategori);

    if (!rate && iurRates.length > 0) {
      const sortedRates = [...iurRates].sort((a, b) => {
        const [mA, yA] = (a.bulan_berlaku || "1-2026").split("-").map(Number);
        const [mB, yB] = (b.bulan_berlaku || "1-2026").split("-").map(Number);
        return yA * 12 + mA - (yB * 12 + mB);
      });

      const validRates = sortedRates.filter((r) => {
        const [m, y] = (r.bulan_berlaku || "1-2026").split("-").map(Number);
        return y * 12 + m <= year * 12 + monthIndex;
      });

      if (validRates.length > 0) {
        const maxYM = validRates[validRates.length - 1].bulan_berlaku;
        const sameMonthPool = validRates.filter(
          (r) => r.bulan_berlaku === maxYM
        );
        rate = pickRateForKategori(sameMonthPool, kategori);
      } else {
        rate = pickRateForKategori(sortedRates, kategori);
      }
    }

    return rate ? Number(rate.besaran_iuran) || 0 : 15000;
  };

  function expandRange(startKey, endKey) {
    const result = [];
    let cursor = startKey;

    while (cursor <= endKey) {
      result.push(cursor);
      const [y, m] = cursor.split("-");
      const next = new Date(Number(y), Number(m), 1);
      cursor = `${next.getFullYear()}-${String(next.getMonth()).padStart(
        2,
        "0"
      )}`;
    }
    return result;
  }

  function getRewardMonths(reward) {
    const [sM, sY] = reward.start.split(":");
    const [eM, eY] = reward.end.split(":");
    const startKey = `${sY}-${sM.padStart(2, "0")}`;
    const endKey = `${eY}-${eM.padStart(2, "0")}`;
    const allMonths = expandRange(startKey, endKey);
    const count = Number(reward.bebasBulan || 1);
    return allMonths.slice(allMonths.length - count);
  }

  function isRewardMonth(monthYM, reward) {
    const rewardMonths = getRewardMonths(reward);
    return rewardMonths.includes(monthYM);
  }

  const getAdjustedPaymentStatus = (warga, monthKey, year, nominalAmount) => {
    try {
      const monthIndex = MONTH_KEYS.indexOf(monthKey) + 1;
      const monthYM = `${year}-${String(monthIndex).padStart(2, "0")}`;
      const namaKK = warga.nama_kepala_keluarga || warga.nama;
      const pembukuan = warga.pembukuan || "RT";

      for (const reward of rewardData) {
        if ((reward.pembukuan || "").toUpperCase() !== pembukuan.toUpperCase())
          continue;
        if (reward.kepalaWarga?.toLowerCase() !== namaKK?.toLowerCase())
          continue;

        const [sM, sY] = reward.start.split(":");
        const [eM, eY] = reward.end.split(":");
        const startKey = `${sY}-${sM.padStart(2, "0")}`;
        const endKey = `${eY}-${eM.padStart(2, "0")}`;

        if (startKey <= monthYM && monthYM <= endKey) {
          if (isRewardMonth(monthYM, reward)) {
            return { status: "reward", amount: 0 };
          }
        }
      }

      for (const k of keringananData) {
        if ((k.pembukuan || "").toUpperCase() !== pembukuan.toUpperCase())
          continue;
        if (k.kepalaWarga?.toLowerCase() !== namaKK?.toLowerCase()) continue;

        const kStart = toKey(k.start);
        const kEnd = toKey(k.end);
        if (!kStart || !kEnd) continue;

        if (kStart <= monthYM && monthYM <= kEnd) {
          if (k.jenis === "PEMBEBASAN" || k.jenis === "PENGHAPUSAN") {
            return { status: k.jenis, amount: 0 };
          }

          if (k.jenis === "KERINGANAN") {
            let amount = nominalAmount;
            if (k.bentuk === "rupiah") {
              amount = Math.max(0, nominalAmount - (k.potongan || 0));
            } else {
              amount = Math.max(
                0,
                nominalAmount * (1 - (k.persen || 0) / 100)
              );
            }
            return { status: "keringanan", amount };
          }
        }
      }

      return null;
    } catch (err) {
      console.error("Error adjustment:", err);
      return null;
    }
  };

  // Hitung tunggakan mulai dari Januari tahun buku terpilih sampai dengan bulan penagihan
  const wargaTunggakanList = useMemo(() => {
    if (!Array.isArray(wargaData)) return [];

    const maxMonthIdx = Math.max(0, Math.min(11, Number(selectedMonthIndex)));
    const targetMonths = MONTH_KEYS.slice(0, maxMonthIdx + 1);

    return wargaData.map((w) => {
      const kategori = resolveWargaKategori(w);
      const nama = w.nama_kepala_keluarga || w.nama || "Warga";
      const alamat = formatAlamat(w);
      const noHp = resolveWargaPhone(w);
      const hasPhone = Boolean(noHp);

      const rtVal = String(
        w?.rt || w?.RT || userData?.rt || userData?.RT || "-"
      ).trim();
      const rwVal = String(
        w?.rw || w?.RW || userData?.rw || userData?.RW || "-"
      ).trim();
      const kelurahanVal = String(
        w?.kelurahan ||
          w?.Kelurahan ||
          userData?.kelurahan ||
          userData?.Kelurahan ||
          "-"
      ).trim();

      let totalTunggakan = 0;
      const tunggakanBulan = [];

      targetMonths.forEach((monthKey, idx) => {
        const raw = w[`payments_${selectedYear}`]?.[monthKey] || null;
        const nominalRate = getNominalForMonth(monthKey, selectedYear, kategori);

        const adj = getAdjustedPaymentStatus(
          w,
          monthKey,
          selectedYear,
          nominalRate
        );

        let isReward = false;
        let isPembebasan = false;
        let isPenghapusan = false;
        let isKeringanan = false;
        let adjustedAmount = nominalRate;
        let status = raw?.status ?? "belum_bayar";

        if (adj) {
          adjustedAmount = adj.amount;
          if (adj.status === "reward") {
            isReward = true;
            adjustedAmount = 0;
          } else if (adj.status === "PEMBEBASAN") {
            isPembebasan = true;
            adjustedAmount = 0;
          } else if (adj.status === "PENGHAPUSAN") {
            isPenghapusan = true;
            adjustedAmount = 0;
          } else if (adj.status === "keringanan") {
            isKeringanan = true;
          }
        } else {
          status = raw?.status ?? "belum_bayar";
          adjustedAmount =
            raw?.status === "lunas" ? raw?.amount ?? nominalRate : nominalRate;
        }

        if (isPembebasan || isPenghapusan || isReward || status === "lunas") {
          return;
        }

        const tagihanBulan = isKeringanan
          ? Math.max(0, Math.round(adjustedAmount))
          : Math.max(0, Math.round(nominalRate));

        if (tagihanBulan > 0) {
          totalTunggakan += tagihanBulan;
          tunggakanBulan.push({
            monthKey,
            label: MONTH_LABELS_ID[idx],
            amount: tagihanBulan,
          });
        }
      });

      const bulanLabel = MONTH_LABELS_ID[maxMonthIdx] || "Desember";
      const pesanWa = `Izin reminder pembayaran IPL. Berdasarkan pencatatan keuangan s.d. ${bulanLabel} ${selectedYear} Bpk/Ibu ${nama} terdapat kewajiban IPL RT ${rtVal} RW ${rwVal} KEL.${kelurahanVal} sebesar Rp. ${formatNominalPlain(
        totalTunggakan
      )},-. Mohon berkenan segera melakukan pembayaran, hubungi bendahara untuk info lebih lanjut. Abaikan pesan ini, jika Bapak/Ibu/Sdr sudah melakukan pembayaran. Terima kasih.`;

      return {
        id: w.id,
        nama,
        alamat,
        blok_hunian: w.blok_hunian || "",
        no_rumah: w.no_rumah || w.nomor_rumah || "",
        no_hp: noHp,
        has_phone: hasPhone,
        kategori,
        jumlah_tunggakan: totalTunggakan,
        tunggakan_bulan: tunggakanBulan,
        pesan_wa: pesanWa,
      };
    });
  }, [
    wargaData,
    userData,
    selectedYear,
    selectedMonthIndex,
    rewardData,
    keringananData,
    iurRates,
  ]);

  // Bersihkan pilihan jika ada warga yang tidak punya nomor WA
  useEffect(() => {
    setSelectedWargaIds((prev) =>
      prev.filter((id) => {
        const w = wargaTunggakanList.find((item) => item.id === id);
        return Boolean(w && w.has_phone);
      })
    );
  }, [wargaTunggakanList]);

  const sortedAndFilteredWarga = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return wargaTunggakanList
      .filter((item) => {
        if (!q) return true;
        return (
          item.nama.toLowerCase().includes(q) ||
          item.alamat.toLowerCase().includes(q) ||
          item.kategori.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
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

        return a.nama.localeCompare(b.nama, "id", { sensitivity: "base" });
      });
  }, [wargaTunggakanList, searchTerm]);

  const totalTunggakanKeseluruhan = useMemo(() => {
    return wargaTunggakanList.reduce(
      (sum, item) => sum + (Number(item.jumlah_tunggakan) || 0),
      0
    );
  }, [wargaTunggakanList]);

  const jumlahWargaMenunggak = useMemo(() => {
    return wargaTunggakanList.filter(
      (item) => item.jumlah_tunggakan > 0 && item.has_phone
    ).length;
  }, [wargaTunggakanList]);

  const totalPages = Math.max(
    1,
    Math.ceil(sortedAndFilteredWarga.length / itemsPerPage)
  );
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedWarga = sortedAndFilteredWarga.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const selectablePageIds = useMemo(
    () => paginatedWarga.filter((item) => item.has_phone).map((item) => item.id),
    [paginatedWarga]
  );

  const isAllPageSelected =
    selectablePageIds.length > 0 &&
    selectablePageIds.every((id) => selectedWargaIds.includes(id));

  const handleToggleSelectAllPage = () => {
    if (isAllPageSelected) {
      const pageSet = new Set(selectablePageIds);
      setSelectedWargaIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      setSelectedWargaIds((prev) =>
        Array.from(new Set([...prev, ...selectablePageIds]))
      );
    }
  };

  const handleToggleWargaRow = (item) => {
    if (!item?.has_phone) return;
    setSelectedWargaIds((prev) =>
      prev.includes(item.id)
        ? prev.filter((id) => id !== item.id)
        : [...prev, item.id]
    );
  };

  const sendWhatsApp = async (targetPhone, messageContent) => {
    if (!targetPhone) return false;
    let formattedPhone = targetPhone.toString().replace(/\D/g, "");
    if (formattedPhone.startsWith("0")) {
      formattedPhone = "62" + formattedPhone.slice(1);
    }

    try {
      const response = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: {
          Authorization: FONNTE_TOKEN,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          target: formattedPhone,
          message: messageContent,
        }),
      });
      const resData = await response.json();
      return Boolean(resData.status);
    } catch (err) {
      console.error("Error kirim WA:", err);
      return false;
    }
  };

  const handleSaveSchedule = async () => {
    if (!reminderDate || !reminderTime) {
      Swal.fire(
        "Peringatan",
        "Tanggal dan jam pengiriman wajib diisi.",
        "warning"
      );
      return;
    }

    try {
      setSavingSchedule(true);
      await firestoreService.add("autoReminderSchedule", {
        tanggal_pengiriman: reminderDate,
        jam_pengiriman: reminderTime,
        tahun_buku: Number(selectedYear),
        bulan_penagihan_index: Number(selectedMonthIndex),
        bulan_penagihan: MONTH_LABELS_ID[selectedMonthIndex],
        aktif: autoEnabled,
        updatedAt: new Date(),
      });

      Swal.fire({
        icon: "success",
        title: "Jadwal Tersimpan",
        text: `Auto reminder diset pada ${reminderDate} pukul ${reminderTime} s.d. ${MONTH_LABELS_ID[selectedMonthIndex]} ${selectedYear}.`,
        timer: 2200,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error("Error save schedule:", err);
      Swal.fire("Error", "Gagal menyimpan jadwal reminder.", "error");
    } finally {
      setSavingSchedule(false);
    }
  };

  const sendToRecipients = async (
    recipients,
    mode = "manual",
    showPopup = true
  ) => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);

    let sentCount = 0;
    let failedCount = 0;
    let noPhoneCount = 0;
    let noDebtCount = 0;

    try {
      for (const item of recipients) {
        if (!item.no_hp) {
          noPhoneCount += 1;
          continue;
        }
        if (!item.jumlah_tunggakan || item.jumlah_tunggakan <= 0) {
          noDebtCount += 1;
          continue;
        }

        const ok = await sendWhatsApp(item.no_hp, item.pesan_wa);
        if (ok) {
          sentCount += 1;
        } else {
          failedCount += 1;
        }

        await firestoreService.add("waReminders", {
          warga_id: item.id,
          nama_kk: item.nama,
          no_hp: item.no_hp,
          mode,
          tahun_buku: Number(selectedYear),
          bulan_penagihan: MONTH_LABELS_ID[selectedMonthIndex],
          tanggal_jadwal: reminderDate,
          jam_jadwal: reminderTime,
          total_tagihan: item.jumlah_tunggakan,
          pesan: item.pesan_wa,
          status_wa: ok ? "terkirim" : "gagal",
          createdAt: new Date(),
        });
      }

      if (showPopup) {
        Swal.fire({
          icon: sentCount > 0 ? "success" : "info",
          title: "Proses Pengiriman WA Selesai",
          html: `
            <div style="text-align:left;font-size:13.5px;line-height:1.65;">
              <p><strong>Terkirim:</strong> ${sentCount} warga</p>
              <p><strong>Gagal:</strong> ${failedCount} warga</p>
              <p><strong>Tidak menunggak:</strong> ${noDebtCount} warga</p>
              <p><strong>No. WA kosong (diabaikan):</strong> ${noPhoneCount} warga</p>
            </div>
          `,
        });
      }
    } catch (err) {
      console.error("Error sending reminder messages:", err);
      if (showPopup) {
        Swal.fire("Error", "Gagal mengirimkan pesan WA.", "error");
      }
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  };

  // Cek otomatis bila sudah masuk tanggal & jam penagihan yang di-set
  useEffect(() => {
    if (loading || !autoEnabled || !reminderDate || !reminderTime) return;

    const checkSchedule = async () => {
      const currentDateStr = getTodayDateStr();
      const currentTimeStr = getCurrentTimeStr();
      const triggerKey = `${reminderDate}T${reminderTime}`;

      if (
        currentDateStr >= reminderDate &&
        currentTimeStr >= reminderTime &&
        lastTriggeredKeyRef.current !== triggerKey &&
        !sendingRef.current
      ) {
        const targets = wargaTunggakanList.filter(
          (w) => w.jumlah_tunggakan > 0 && w.has_phone
        );
        if (targets.length === 0) return;

        lastTriggeredKeyRef.current = triggerKey;
        await sendToRecipients(targets, "otomatis_jadwal", false);
      }
    };

    checkSchedule();
    const timerId = setInterval(checkSchedule, 15000);
    return () => clearInterval(timerId);
  }, [
    loading,
    autoEnabled,
    reminderDate,
    reminderTime,
    wargaTunggakanList,
  ]);

  const handleSendSingleWarga = async (wargaItem) => {
    if (!wargaItem.has_phone || !wargaItem.no_hp) {
      Swal.fire(
        "Peringatan",
        `Nomor WA untuk ${wargaItem.nama} belum tersedia sehingga pesan tidak dapat dikirim.`,
        "warning"
      );
      return;
    }

    if (!wargaItem.jumlah_tunggakan || wargaItem.jumlah_tunggakan <= 0) {
      Swal.fire(
        "Info",
        `${wargaItem.nama} tidak memiliki tunggakan s.d. ${MONTH_LABELS_ID[selectedMonthIndex]} ${selectedYear}.`,
        "info"
      );
      return;
    }

    const confirm = await Swal.fire({
      title: `Kirim WA ke ${wargaItem.nama}?`,
      width: 540,
      html: `
        <div style="text-align:left;font-size:13px;color:#334155;">
          <p style="margin-bottom:8px;"><strong>No. WA:</strong> ${wargaItem.no_hp}</p>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;font-size:12.5px;line-height:1.55;color:#0f172a;">${wargaItem.pesan_wa}</div>
        </div>
      `,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Kirim Pesan",
      cancelButtonText: "Batal",
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#64748b",
    });

    if (confirm.isConfirmed) {
      await sendToRecipients([wargaItem], "manual_individu", true);
    }
  };

  const handleSendAllDebtors = async () => {
    const pool =
      selectedWargaIds.length > 0
        ? wargaTunggakanList.filter(
            (w) => selectedWargaIds.includes(w.id) && w.has_phone
          )
        : wargaTunggakanList.filter((w) => w.has_phone);

    const debtors = pool.filter((w) => w.jumlah_tunggakan > 0);
    if (debtors.length === 0) {
      Swal.fire(
        "Info",
        `Tidak ada warga ber-No. WA yang memiliki tunggakan s.d. ${MONTH_LABELS_ID[selectedMonthIndex]} ${selectedYear}.`,
        "info"
      );
      return;
    }

    const totalTarget = debtors.reduce(
      (sum, item) => sum + (Number(item.jumlah_tunggakan) || 0),
      0
    );
    const sampleMsg = debtors[0]?.pesan_wa || "";

    const confirm = await Swal.fire({
      title: `Kirim Pesan ke ${debtors.length} Warga Menunggak?`,
      width: 560,
      html: `
        <div style="text-align:left;font-size:13px;color:#334155;">
          <p style="margin-bottom:8px;">Pesan akan dikirimkan sesuai nomor WA masing-masing warga dengan total tunggakan target <strong>${formatRupiah(
            totalTarget
          )}</strong>.</p>
          <div style="font-size:11.5px;font-weight:600;color:#475569;margin-bottom:4px;">Contoh format pesan:</div>
          <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:11px;font-size:12px;line-height:1.55;color:#0f172a;">${sampleMsg}</div>
        </div>
      `,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Kirim Pesan",
      cancelButtonText: "Batal",
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#64748b",
    });

    if (confirm.isConfirmed) {
      await sendToRecipients(
        debtors,
        selectedWargaIds.length > 0 ? "manual_terpilih" : "manual_massal",
        true
      );
      if (selectedWargaIds.length > 0) {
        setSelectedWargaIds([]);
      }
    }
  };

  if (loading) {
    return (
      <div className="p-6 max-w-7xl mx-auto">
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mx-auto mb-3"></div>
          <p className="text-slate-500 font-medium">
            Memuat data tunggakan & jadwal auto reminder...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Set Auto Reminder
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Atur tanggal & jam pengiriman reminder tagihan IPL warga mulai awal
            tahun buku s.d. bulan penagihan
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleSaveSchedule}
            disabled={savingSchedule || sending}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 text-white rounded-xl hover:bg-slate-900 disabled:opacity-50 transition-colors text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Save className="w-4 h-4" />
            {savingSchedule ? "Menyimpan..." : "Simpan Jadwal"}
          </button>

          <button
            type="button"
            onClick={handleSendAllDebtors}
            disabled={sending || jumlahWargaMenunggak === 0}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors text-sm font-semibold shadow-sm cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {sending
              ? "Mengirim..."
              : selectedWargaIds.length > 0
              ? `Kirim Pesan (${selectedWargaIds.length})`
              : "Kirim Pesan"}
          </button>
        </div>
      </div>

      {/* Pengaturan Tanggal, Jam & Periode */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              <Calendar className="w-3.5 h-3.5 text-indigo-600" />
              Tanggal Pengiriman Reminder/Tagihan
            </label>
            <input
              type="date"
              value={reminderDate}
              onChange={(e) => setReminderDate(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800"
            />
          </div>

          <div>
            <label className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              <Clock className="w-3.5 h-3.5 text-indigo-600" />
              Jam Pengiriman
            </label>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Tahun Buku
            </label>
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(Number.parseInt(e.target.value));
                setCurrentPage(1);
              }}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800"
            >
              {[2023, 2024, 2025, 2026, 2027].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              S.d. Bulan Penagihan
            </label>
            <select
              value={selectedMonthIndex}
              onChange={(e) => {
                setSelectedMonthIndex(Number.parseInt(e.target.value));
                setCurrentPage(1);
              }}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800"
            >
              {MONTH_LABELS_ID.map((label, idx) => (
                <option key={label} value={idx}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center justify-between bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
            <span className="text-xs font-semibold text-slate-700">
              Auto Kirim Jadwal
            </span>
            <input
              type="checkbox"
              checked={autoEnabled}
              onChange={(e) => setAutoEnabled(e.target.checked)}
              className="w-4 h-4 accent-indigo-600 cursor-pointer rounded"
            />
          </div>
        </div>
      </div>

      {/* Card Jumlah Tunggakan Total dari Warga */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Jumlah Tunggakan Total Warga
            </p>
            <p className="text-2xl font-extrabold text-rose-600 mt-1">
              {formatRupiah(totalTunggakanKeseluruhan)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Periode: Jan – {MONTH_LABELS_ID[selectedMonthIndex]} {selectedYear}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600">
            <BellRing className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Warga Memiliki Tunggakan
            </p>
            <p className="text-2xl font-extrabold text-slate-900 mt-1">
              {jumlahWargaMenunggak}{" "}
              <span className="text-sm font-medium text-slate-500">
                / {wargaTunggakanList.length} warga
              </span>
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Ber-No. WA & siap menerima reminder
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Jadwal Pengiriman Terpasang
            </p>
            <p className="text-lg font-bold text-slate-900 mt-1">
              {reminderDate || "-"} · {reminderTime || "-"} WIB
            </p>
            <p className="text-xs mt-1">
              {autoEnabled ? (
                <span className="text-emerald-600 font-semibold">
                  Aktif (otomatis kirim saat masuk waktu)
                </span>
              ) : (
                <span className="text-slate-400 font-medium">Nonaktif</span>
              )}
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
            <Clock className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Tabel List (Pilih, No, Nama, Alamat, Jumlah Tunggakan, Aksi) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              Daftar Tunggakan Warga
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Dihitung dari awal tahun buku {selectedYear} sampai dengan{" "}
              {MONTH_LABELS_ID[selectedMonthIndex]} {selectedYear}
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Cari nama atau alamat..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full pl-9 pr-3.5 py-2 bg-slate-50 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full border-collapse bg-white text-left text-sm">
            <thead>
              <tr className="bg-slate-900 text-white text-xs uppercase tracking-wider">
                <th className="px-3 py-3 text-center w-12 border-r border-slate-700">
                  <input
                    type="checkbox"
                    checked={isAllPageSelected}
                    disabled={selectablePageIds.length === 0}
                    onChange={handleToggleSelectAllPage}
                    title="Pilih warga ber-No. WA di halaman ini"
                    className="w-4 h-4 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 accent-blue-600 rounded"
                  />
                </th>
                <th className="px-4 py-3 text-center w-16 border-r border-slate-700">
                  No
                </th>
                <th className="px-4 py-3 border-r border-slate-700 min-w-[180px]">
                  Nama
                </th>
                <th className="px-4 py-3 border-r border-slate-700 min-w-[260px]">
                  Alamat
                </th>
                <th className="px-4 py-3 text-right border-r border-slate-700 min-w-[160px]">
                  Jumlah Tunggakan
                </th>
                <th className="px-4 py-3 text-center min-w-[130px]">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {paginatedWarga.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-slate-500 text-sm"
                  >
                    Tidak ada data warga yang cocok.
                  </td>
                </tr>
              ) : (
                paginatedWarga.map((item, idx) => {
                  const isChecked =
                    item.has_phone && selectedWargaIds.includes(item.id);
                  const canSend =
                    item.has_phone && item.jumlah_tunggakan > 0 && !sending;

                  return (
                    <tr
                      key={item.id}
                      className={
                        isChecked
                          ? "bg-blue-50/40"
                          : "hover:bg-slate-50/80 transition-colors"
                      }
                    >
                      <td className="px-3 py-3 text-center border-r border-slate-200">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={!item.has_phone}
                          onChange={() => handleToggleWargaRow(item)}
                          title={
                            item.has_phone
                              ? `Pilih ${item.nama}`
                              : `${item.nama} belum memiliki No. WA`
                          }
                          className="w-4 h-4 cursor-pointer disabled:cursor-not-allowed disabled:opacity-35 accent-blue-600 rounded"
                        />
                      </td>
                      <td className="px-4 py-3 text-center font-medium text-slate-500 border-r border-slate-200">
                        {startIndex + idx + 1}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-900 border-r border-slate-200">
                        <div>{item.nama}</div>
                        {item.has_phone ? (
                          <div className="text-[11px] font-normal text-slate-400">
                            WA: {item.no_hp}
                          </div>
                        ) : (
                          <div className="text-[11px] font-normal text-amber-600">
                            No. WA belum ada
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-600 border-r border-slate-200">
                        {item.alamat}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-bold border-r border-slate-200 ${
                          item.jumlah_tunggakan > 0
                            ? "text-rose-600 bg-rose-50/30"
                            : "text-emerald-600"
                        }`}
                      >
                        {formatRupiah(item.jumlah_tunggakan)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleSendSingleWarga(item)}
                          disabled={!canSend}
                          title={
                            !item.has_phone
                              ? "Warga belum memiliki nomor WA"
                              : item.jumlah_tunggakan <= 0
                              ? "Tidak ada tunggakan"
                              : `Kirim WA ke ${item.nama}`
                          }
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs font-semibold cursor-pointer transition-colors"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Kirim
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="px-5 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-3">
          <div className="flex items-center gap-2 text-sm text-slate-600">
            <span>Show:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number.parseInt(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-sm text-slate-700"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
            </select>
            <span>data per halaman</span>
          </div>

          <div className="text-sm text-slate-600">
            Menampilkan{" "}
            <span className="font-semibold text-slate-900">
              {sortedAndFilteredWarga.length > 0 ? startIndex + 1 : 0}
            </span>{" "}
            sampai{" "}
            <span className="font-semibold text-slate-900">
              {Math.min(
                startIndex + itemsPerPage,
                sortedAndFilteredWarga.length
              )}
            </span>{" "}
            dari{" "}
            <span className="font-semibold text-slate-900">
              {sortedAndFilteredWarga.length}
            </span>{" "}
            data
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              Prev
            </button>
            <span className="text-sm font-semibold text-slate-700 px-2">
              {currentPage} / {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-sm text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SetAutoReminderPage;