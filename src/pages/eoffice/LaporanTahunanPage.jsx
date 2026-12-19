"use client";

import React, { useState, useEffect, useMemo } from "react";
import * as XLSX from "xlsx";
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

const MONTH_NAME_TO_INDEX = {
  januari: 1,
  jan: 1,
  februari: 2,
  feb: 2,
  maret: 3,
  mar: 3,
  april: 4,
  apr: 4,
  mei: 5,
  juni: 6,
  jun: 6,
  juli: 7,
  jul: 7,
  agustus: 8,
  agt: 8,
  agus: 8,
  september: 9,
  sep: 9,
  sept: 9,
  oktober: 10,
  okt: 10,
  november: 11,
  nov: 11,
  desember: 12,
  des: 12,
};

const DEFAULT_SUB_REKENINGS = [
  {
    id: "1.1",
    uraian: "Silpa Warga Tahun Lalu",
    pembukuan: "RT",
    id_kelompok: "1",
    is_locked: true,
  },
  {
    id: "1.2",
    uraian: "Iuran Pengelolaan Lingkungan (IPL) Warga",
    pembukuan: "RT",
    id_kelompok: "1",
    is_locked: true,
  },
  {
    id: "1.18",
    uraian: "Surat Hutang / Pinjaman Dari Pihak Ke III",
    pembukuan: "RT",
    id_kelompok: "1",
    is_locked: true,
  },
  {
    id: "1.19",
    uraian: "Surat Hutang / Pinjaman Dari Pihak Ke III",
    pembukuan: "PKK",
    id_kelompok: "1",
    is_locked: true,
  },
  {
    id: "2.1",
    uraian: "Silpa PKK Tahun Lalu",
    pembukuan: "PKK",
    id_kelompok: "2",
    is_locked: true,
  },
  {
    id: "2.2",
    uraian: "Iuran Wajib PKK",
    pembukuan: "PKK",
    id_kelompok: "2",
    is_locked: true,
  },
  {
    id: "2.16",
    uraian: "Pembayaran Hutang / Pinjaman Dari Pihak Ke III",
    pembukuan: "RT",
    id_kelompok: "2",
    is_locked: true,
  },
  {
    id: "2.17",
    uraian: "Pembayaran Hutang / Pinjaman Dari Pihak Ke III",
    pembukuan: "PKK",
    id_kelompok: "2",
    is_locked: true,
  },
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

const parseRatePeriod = (rate) => {
  if (rate?.bulan && rate?.tahun) {
    const m = Number(rate.bulan);
    const y = Number(rate.tahun);
    if (m >= 1 && m <= 12 && y > 0) {
      return { month: m, year: y };
    }
  }

  const raw = String(rate?.bulan_berlaku || "").trim();
  if (!raw) return null;

  const parts = raw.split(/[\s/-]+/).filter(Boolean);
  if (parts.length >= 2) {
    const first = parts[0].toLowerCase();
    const second = parts[1].toLowerCase();

    const mFromFirst = Number.isNaN(Number(first))
      ? MONTH_NAME_TO_INDEX[first]
      : Number(first);
    const yFromSecond = Number(second);

    if (mFromFirst >= 1 && mFromFirst <= 12 && yFromSecond > 0) {
      return { month: mFromFirst, year: yFromSecond };
    }

    const mFromSecond = Number.isNaN(Number(second))
      ? MONTH_NAME_TO_INDEX[second]
      : Number(second);
    const yFromFirst = Number(first);

    if (mFromSecond >= 1 && mFromSecond <= 12 && yFromFirst > 0) {
      return { month: mFromSecond, year: yFromFirst };
    }
  }

  return null;
};

const LaporanTahunanPage = () => {
  const currentYear = new Date().getFullYear();

  const [laporanKeuanganData, setLaporanKeuanganData] = useState([]);
  const [subRekeningKegiatanData, setSubRekeningKegiatanData] = useState([]);
  const [pengurusList, setPengurusList] = useState([]);
  const [wargaData, setWargaData] = useState([]);
  const [rewardData, setRewardData] = useState([]);
  const [keringananData, setKeringananData] = useState([]);
  const [iurRates, setIurRates] = useState([]);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);

  // 6 Filter utama
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [selectedRt, setSelectedRt] = useState("");
  const [selectedRw, setSelectedRw] = useState("");
  const [selectedKelurahan, setSelectedKelurahan] = useState("");
  const [selectedKabKota, setSelectedKabKota] = useState("");
  const [selectedJenisLaporan, setSelectedJenisLaporan] = useState("KAS"); // "KAS" | "PKK"
  const [isWilayahLocked, setIsWilayahLocked] = useState(false);

  const loadAllData = async () => {
    try {
      setLoading(true);

      const userId = localStorage.getItem("userId") || "1";
      const [
        usersData,
        pengurusRTData,
        laporanData,
        subRekeningData,
        kkResult,
        rewards,
        keringanan,
        rates,
      ] = await Promise.all([
        firestoreService.getAll("users"),
        firestoreService.getAll("pengurusRT"),
        firestoreService.getAll("laporanKeuangan"),
        firestoreService.getAll("subRekeningKegiatan"),
        firestoreService.getAll("kkData"),
        firestoreService.getAll("rewardSadarIW"),
        firestoreService.getAll("keringananIUR"),
        firestoreService.getAll("iurRates"),
      ]);

      const currentUser =
        (usersData || []).find((u) => u.id?.toString() === userId) ||
        (usersData || []).find(
          (u) => u.level === "superadmin" && u.status === "aktif"
        ) ||
        null;

      setPengurusList(pengurusRTData || []);
      setLaporanKeuanganData(laporanData || []);
      setSubRekeningKegiatanData(subRekeningData || []);
      setWargaData(kkResult || []);
      setRewardData(rewards || []);
      setKeringananData(keringanan || []);
      setIurRates(rates || []);

      if (currentUser) {
        const rtVal = String(currentUser.RT || currentUser.rt || "").trim();
        const rwVal = String(currentUser.RW || currentUser.rw || "").trim();
        const kelVal = String(
          currentUser.Kelurahan || currentUser.kelurahan || ""
        ).trim();
        const kotaVal = String(
          currentUser.kabupaten_kota || currentUser.kota || ""
        ).trim();

        const roleLevel = String(
          currentUser.level || currentUser.role || ""
        ).toLowerCase();
        const jabatanStr = String(currentUser.jabatan || "").toLowerCase();
        const lockByRole =
          roleLevel === "client" ||
          roleLevel === "warga" ||
          jabatanStr.includes("client") ||
          jabatanStr.includes("warga");

        setUserData({
          nama: currentUser.nama || currentUser.username || "Administrator",
          jabatan: currentUser.jabatan || currentUser.level || "Bendahara",
          level: roleLevel,
          rt: rtVal,
          rw: rwVal,
          kelurahan: kelVal,
          kabKota: kotaVal,
        });

        setIsWilayahLocked(lockByRole);
        setSelectedRt(rtVal);
        setSelectedRw(rwVal);
        setSelectedKelurahan(kelVal);
        setSelectedKabKota(kotaVal);

        if (jabatanStr.includes("bendahara pkk")) {
          setSelectedJenisLaporan("PKK");
        } else if (jabatanStr.includes("bendahara rt")) {
          setSelectedJenisLaporan("KAS");
        }
      }
    } catch (error) {
      console.error("Error loading laporan tahunan data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    window.scrollTo(0, 0);
    loadAllData();
  }, []);

  const formatCurrency = (amount) => {
    const num = Number(amount) || 0;
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(num);
  };

  const formatDate = (dateString) => {
    if (!dateString) return "";
    try {
      return new Date(dateString).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  const getPenandatanganInfo = () => {
    const isPkk = selectedJenisLaporan === "PKK";
    const labelPengurus = isPkk ? "PKK" : "RT";

    const matchPembukuan = (p) => {
      const target = isPkk ? "pkk" : "rt";
      const kepengurusan = String(
        p.kepungurusan || p.kepengurusan || ""
      ).toLowerCase();
      const jabatan = String(p.jabatan || "").toLowerCase();
      return kepengurusan === target || jabatan.includes(target);
    };

    const ketua = (pengurusList || []).find((p) => {
      if (p.status?.toLowerCase() !== "aktif") return false;
      const jabatan = String(p.jabatan || "").toLowerCase();
      const isKetuaUmum =
        jabatan.includes("ketua") ||
        jabatan.includes("pak rt") ||
        (p.koordinator?.toLowerCase() === "ya" &&
          String(p.kepungurusan || p.kepengurusan || "").toLowerCase() ===
            "rt");

      if (!isKetuaUmum) return false;
      if (!isPkk && jabatan.includes("pak rt")) return true;
      return matchPembukuan(p);
    });

    const bendahara = (pengurusList || []).find((p) => {
      if (p.status?.toLowerCase() !== "aktif") return false;
      const jabatan = String(p.jabatan || "").toLowerCase();
      return jabatan.includes("bendahara") && matchPembukuan(p);
    });

    return {
      labelKetua: `Ketua ${labelPengurus}`,
      namaKetua: ketua?.nama_warga || "[nama ketua]",
      labelBendahara: `Bendahara ${labelPengurus}`,
      namaBendahara: bendahara?.nama_warga || "[nama bendahara]",
    };
  };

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

  // Mengambil tarif IPL sesuai SetIuranWargaPage:
  // Hanya berlaku mulai periode tarif yang memang ada di iurRates (mis. 2025 & 2026);
  // jika targetYear lebih kecil dari tahun tarif pertama yang tersedia, mengembalikan null (belum ada tarif IPL).
  const getNominalForMonth = (
    monthKey,
    year,
    kategori = DEFAULT_KATEGORI,
    posTarget = "KAS RT"
  ) => {
    const monthIndex = MONTH_KEYS.indexOf(monthKey) + 1;
    const targetSerial = Number(year) * 12 + monthIndex;

    const parsedRates = (iurRates || [])
      .map((r) => {
        const period = parseRatePeriod(r);
        if (!period) return null;
        const pos = String(r.pos_penerimaan || "KAS RT")
          .trim()
          .toUpperCase();
        return {
          raw: r,
          month: period.month,
          year: period.year,
          serial: period.year * 12 + period.month,
          pos,
        };
      })
      .filter(Boolean);

    if (parsedRates.length === 0) return null;

    const posPool = parsedRates.filter((item) => item.pos === posTarget);
    const activePool = posPool.length > 0 ? posPool : parsedRates;

    const earliestRate = [...activePool].sort((a, b) => a.serial - b.serial)[0];
    if (earliestRate && targetSerial < earliestRate.serial) {
      return null;
    }

    const exactMatches = activePool
      .filter((item) => item.serial === targetSerial)
      .map((item) => item.raw);

    const exactRate = pickRateForKategori(exactMatches, kategori);
    if (exactRate) {
      return Number(exactRate.besaran_iuran) || 0;
    }

    const effectivePool = activePool
      .filter((item) => item.serial <= targetSerial)
      .sort((a, b) => b.serial - a.serial);

    if (effectivePool.length === 0) return null;

    const latestSerial = effectivePool[0].serial;
    const latestMatches = effectivePool
      .filter((item) => item.serial === latestSerial)
      .map((item) => item.raw);

    const effectiveRate = pickRateForKategori(latestMatches, kategori);
    return effectiveRate ? Number(effectiveRate.besaran_iuran) || 0 : null;
  };

  const expandRange = (startKey, endKey) => {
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
  };

  const getRewardMonths = (reward) => {
    const [sM, sY] = String(reward.start || "1:2026").split(":");
    const [eM, eY] = String(reward.end || "1:2026").split(":");
    const startKey = `${sY}-${String(sM).padStart(2, "0")}`;
    const endKey = `${eY}-${String(eM).padStart(2, "0")}`;
    const allMonths = expandRange(startKey, endKey);
    const count = Number(reward.bebasBulan || 1);
    return allMonths.slice(allMonths.length - count);
  };

  const isRewardMonth = (monthYM, reward) => {
    const rewardMonths = getRewardMonths(reward);
    return rewardMonths.includes(monthYM);
  };

  const getAdjustedPaymentStatus = (warga, monthKey, year, nominalAmount) => {
    try {
      const monthIndex = MONTH_KEYS.indexOf(monthKey) + 1;
      const monthYM = `${year}-${String(monthIndex).padStart(2, "0")}`;
      const namaKK = warga.nama_kepala_keluarga || warga.nama;
      const pembukuan = warga.pembukuan || "RT";

      for (const reward of rewardData || []) {
        if (
          String(reward.pembukuan || "").toUpperCase() !==
          String(pembukuan).toUpperCase()
        )
          continue;
        if (
          String(reward.kepalaWarga || "").toLowerCase() !==
          String(namaKK || "").toLowerCase()
        )
          continue;

        const [sM, sY] = String(reward.start || "1:2026").split(":");
        const [eM, eY] = String(reward.end || "1:2026").split(":");
        const startKey = `${sY}-${String(sM).padStart(2, "0")}`;
        const endKey = `${eY}-${String(eM).padStart(2, "0")}`;

        if (startKey <= monthYM && monthYM <= endKey) {
          if (isRewardMonth(monthYM, reward)) {
            return { status: "reward", amount: 0 };
          }
        }
      }

      for (const k of keringananData || []) {
        if (
          String(k.pembukuan || "").toUpperCase() !==
          String(pembukuan).toUpperCase()
        )
          continue;
        if (
          String(k.kepalaWarga || "").toLowerCase() !==
          String(namaKK || "").toLowerCase()
        )
          continue;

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
    } catch {
      return null;
    }
  };

  const calculatePiutangForYear = (targetYear) => {
    const currentRealYear = new Date().getFullYear();
    const currentRealMonth = new Date().getMonth() + 1;
    const isPkk = selectedJenisLaporan === "PKK";
    const pembukuanTarget = isPkk ? "PKK" : "RT";
    const posTarget = isPkk ? "KAS PKK" : "KAS RT";

    const filteredWarga = (wargaData || []).filter((w) => {
      const wPembukuan = String(w.pembukuan || "RT").toUpperCase();
      if (wPembukuan !== pembukuanTarget) return false;

      if (selectedRt.trim()) {
        const wRt = String(w.rt || w.RT || "").trim();
        if (wRt && wRt !== selectedRt.trim()) return false;
      }
      if (selectedRw.trim()) {
        const wRw = String(w.rw || w.RW || "").trim();
        if (wRw && wRw !== selectedRw.trim()) return false;
      }
      if (selectedKelurahan.trim()) {
        const wKel = String(w.kelurahan || w.Kelurahan || "")
          .trim()
          .toLowerCase();
        if (wKel && wKel !== selectedKelurahan.trim().toLowerCase()) return false;
      }
      if (selectedKabKota.trim()) {
        const wKota = String(w.kabupaten_kota || w.kota || "")
          .trim()
          .toLowerCase();
        if (wKota && wKota !== selectedKabKota.trim().toLowerCase()) return false;
      }
      return true;
    });

    let totalPiutangTahun = 0;

    filteredWarga.forEach((w) => {
      const kategori = resolveWargaKategori(w);

      MONTH_KEYS.forEach((monthKey, index) => {
        const monthNumber = index + 1;
        const isFutureMonthInCurrentYear =
          targetYear === currentRealYear && monthNumber > currentRealMonth;
        if (targetYear > currentRealYear || isFutureMonthInCurrentYear) {
          return;
        }

        const raw = w[`payments_${targetYear}`]?.[monthKey] || null;
        const nominalRate = getNominalForMonth(
          monthKey,
          targetYear,
          kategori,
          posTarget
        );

        // Jika belum ada besaran iuran yang diset untuk periode/tahun tersebut,
        // hanya hitung bila terdapat nilai tunggakan eksplisit pada record pembayaran
        if (nominalRate === null) {
          if (
            raw?.status !== "lunas" &&
            Number(raw?.tunggakan || raw?.sisa) > 0
          ) {
            totalPiutangTahun += Math.round(Number(raw.tunggakan || raw.sisa));
          }
          return;
        }

        const adj = getAdjustedPaymentStatus(
          w,
          monthKey,
          targetYear,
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

        const tunggakanBulan = isKeringanan
          ? Math.max(0, Math.round(adjustedAmount))
          : Math.max(0, Math.round(nominalRate));

        totalPiutangTahun += tunggakanBulan;
      });
    });

    return totalPiutangTahun;
  };

  const reportSummary = useMemo(() => {
    const pembukuanKey = selectedJenisLaporan === "PKK" ? "PKK" : "RT";
    const allSubRekenings = [
      ...DEFAULT_SUB_REKENINGS,
      ...(subRekeningKegiatanData || []),
    ];

    const matchesWilayah = (item) => {
      if (selectedRt.trim()) {
        const val = String(item.rt || item.RT || "").trim();
        if (val && val !== selectedRt.trim()) return false;
      }
      if (selectedRw.trim()) {
        const val = String(item.rw || item.RW || "").trim();
        if (val && val !== selectedRw.trim()) return false;
      }
      if (selectedKelurahan.trim()) {
        const val = String(item.kelurahan || item.Kelurahan || "")
          .trim()
          .toLowerCase();
        if (val && val !== selectedKelurahan.trim().toLowerCase()) return false;
      }
      if (selectedKabKota.trim()) {
        const val = String(item.kabupaten_kota || item.kota || "")
          .trim()
          .toLowerCase();
        if (val && val !== selectedKabKota.trim().toLowerCase()) return false;
      }
      return true;
    };

    const resolveSubRekeningLabel = (trans) => {
      const subRekId = String(trans.id_sub_rekening_kegiatan || "").trim();
      const matchedSub = allSubRekenings.find(
        (sr) => String(sr.id || "").trim() === subRekId
      );
      if (matchedSub?.uraian && String(matchedSub.uraian).trim()) {
        return String(matchedSub.uraian).trim();
      }
      if (
        matchedSub?.sub_rekening_kegiatan &&
        String(matchedSub.sub_rekening_kegiatan).trim()
      ) {
        return String(matchedSub.sub_rekening_kegiatan).trim();
      }
      if (trans.uraian && String(trans.uraian).trim()) {
        return String(trans.uraian).trim();
      }
      return "Lain-lain";
    };

    // Transaksi pada Tahun Buku & Jenis Laporan (KAS -> RT, PKK -> PKK)
    const tahunTransaksi = (laporanKeuanganData || []).filter((item) => {
      if (!item.tanggal) return false;
      const itemYear = new Date(item.tanggal).getFullYear();
      const itemPembukuan = String(item.pembukuan || "")
        .trim()
        .toUpperCase();
      return (
        itemYear === Number(selectedYear) &&
        itemPembukuan === pembukuanKey &&
        matchesWilayah(item)
      );
    });

    const pendapatanMap = new Map();
    const belanjaMap = new Map();

    tahunTransaksi.forEach((trans) => {
      const subRekLabel = resolveSubRekeningLabel(trans);
      const isPenerimaan =
        trans.jenis_pembukuan === "Penerimaan" || Number(trans.penerimaan) > 0;
      const isPengeluaran =
        trans.jenis_pembukuan === "Pengeluaran" || Number(trans.pengeluaran) > 0;

      if (isPenerimaan) {
        const nominal =
          Number(trans.penerimaan) > 0
            ? Number(trans.penerimaan)
            : Number(trans.jumlah) || 0;
        pendapatanMap.set(
          subRekLabel,
          (pendapatanMap.get(subRekLabel) || 0) + nominal
        );
      } else if (isPengeluaran) {
        const nominal =
          Number(trans.pengeluaran) > 0
            ? Number(trans.pengeluaran)
            : Number(trans.jumlah) || 0;
        belanjaMap.set(
          subRekLabel,
          (belanjaMap.get(subRekLabel) || 0) + nominal
        );
      }
    });

    const pendapatanItems = Array.from(pendapatanMap.entries()).map(
      ([sub_rek, total]) => ({ sub_rek, total })
    );
    const belanjaItems = Array.from(belanjaMap.entries()).map(
      ([sub_rek, total]) => ({ sub_rek, total })
    );

    const totalPendapatan = pendapatanItems.reduce(
      (sum, i) => sum + i.total,
      0
    );
    const totalBelanja = belanjaItems.reduce((sum, i) => sum + i.total, 0);
    const saldoDana = totalPendapatan - totalBelanja;

    // 4. Hutang kepada pihak III dalam 3 tahun (selectedYear - 2 s.d. selectedYear)
    const threeYearStart = Number(selectedYear) - 2;
    const threeYearEnd = Number(selectedYear);

    const threeYearTransaksi = (laporanKeuanganData || []).filter((item) => {
      if (!item.tanggal) return false;
      const itemYear = new Date(item.tanggal).getFullYear();
      const itemPembukuan = String(item.pembukuan || "")
        .trim()
        .toUpperCase();
      return (
        itemYear >= threeYearStart &&
        itemYear <= threeYearEnd &&
        itemPembukuan === pembukuanKey &&
        matchesWilayah(item)
      );
    });

    let totalHutang3Th = 0;
    let totalByrHutang3Th = 0;

    threeYearTransaksi.forEach((trans) => {
      const subRekId = String(trans.id_sub_rekening_kegiatan || "").trim();
      const labelLower = resolveSubRekeningLabel(trans).toLowerCase();
      const uraianLower = String(trans.uraian || "").toLowerCase();

      const isSuratHutangSub =
        subRekId === "1.18" ||
        subRekId === "1.19" ||
        labelLower.includes("surat hutang") ||
        uraianLower.includes("surat hutang");

      const isBayarHutangSub =
        subRekId === "2.16" ||
        subRekId === "2.17" ||
        labelLower.includes("pembayaran hutang") ||
        uraianLower.includes("pembayaran surat hutang") ||
        uraianLower.includes("pembayaran hutang");

      if (isSuratHutangSub) {
        const nominal =
          Number(trans.penerimaan) > 0
            ? Number(trans.penerimaan)
            : Number(trans.jumlah) || 0;
        totalHutang3Th += nominal;
      }

      if (isBayarHutangSub) {
        const nominal =
          Number(trans.pengeluaran) > 0
            ? Number(trans.pengeluaran)
            : Number(trans.jumlah) || 0;
        totalByrHutang3Th += nominal;
      }
    });

    const selisihHutangPihak3 = totalHutang3Th - totalByrHutang3Th;

    // 5. Piutang Pendapatan (th_berjalan, th_berjalan - 1, th_berjalan - 2)
    const thBerjalan = Number(selectedYear);
    const totalPiutThJalan = calculatePiutangForYear(thBerjalan);
    const totalPiutThJalanMinus1 = calculatePiutangForYear(thBerjalan - 1);
    const totalPiutThJalanMinus2 = calculatePiutangForYear(thBerjalan - 2);
    const totalPiutang =
      totalPiutThJalan + totalPiutThJalanMinus1 + totalPiutThJalanMinus2;

    return {
      pendapatanItems,
      belanjaItems,
      totalPendapatan,
      totalBelanja,
      saldoDana,
      totalHutang3Th,
      totalByrHutang3Th,
      selisihHutangPihak3,
      thBerjalan,
      totalPiutThJalan,
      totalPiutThJalanMinus1,
      totalPiutThJalanMinus2,
      totalPiutang,
    };
  }, [
    laporanKeuanganData,
    subRekeningKegiatanData,
    selectedYear,
    selectedJenisLaporan,
    selectedRt,
    selectedRw,
    selectedKelurahan,
    selectedKabKota,
    wargaData,
    rewardData,
    keringananData,
    iurRates,
  ]);

  const toAlphabetIndex = (index) => String.fromCharCode(97 + index);

  const exportToExcel = async () => {
    const result = await Swal.fire({
      title: "Export ke Excel",
      text: "Apakah Anda yakin ingin mengexport Laporan Tahunan ke Excel?",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#10b981",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Ya, Export",
      cancelButtonText: "Batal",
    });

    if (!result.isConfirmed) return;

    try {
      const rows = [
        [`LAPORAN KEUANGAN ${selectedJenisLaporan} TAHUN ${selectedYear}`],
        [
          `RT ${selectedRt || "..."} RW ${selectedRw || "..."} KELURAHAN ${
            selectedKelurahan || "..."
          }`,
        ],
        [`KAB./KOTA ${selectedKabKota || "..."}`],
        [],
        ["No", "Sub Rekening", "Rp.", "Total"],
        ["1.", "PENDAPATAN", "Rp.", reportSummary.totalPendapatan],
        ...reportSummary.pendapatanItems.map((item, idx) => [
          `${toAlphabetIndex(idx)}.`,
          item.sub_rek,
          "Rp.",
          item.total,
        ]),
        ["2.", "BELANJA", "Rp.", reportSummary.totalBelanja],
        ...reportSummary.belanjaItems.map((item, idx) => [
          `${toAlphabetIndex(idx)}.`,
          item.sub_rek,
          "Rp.",
          item.total,
        ]),
        ["3.", "SALDO DANA (1 - 2)", "Rp.", reportSummary.saldoDana],
        [
          "4.",
          "HUTANG KEPADA PIHAK III (4a - 4b)",
          "Rp.",
          reportSummary.selisihHutangPihak3,
        ],
        [
          "a.",
          "Hutang pihak ke 3 dalam 3 Tahun",
          "Rp.",
          reportSummary.totalHutang3Th,
        ],
        [
          "b.",
          "Hutang terbayar dalam 3 Tahun",
          "Rp.",
          reportSummary.totalByrHutang3Th,
        ],
        ["5.", "Piutang Pendapatan", "Rp.", reportSummary.totalPiutang],
        [
          "a.",
          `IPL/Kas Tahun ${reportSummary.thBerjalan} belum dibayarkan`,
          "Rp.",
          reportSummary.totalPiutThJalan,
        ],
        [
          "b.",
          `IPL/Kas Tahun ${reportSummary.thBerjalan - 1} belum dibayarkan`,
          "Rp.",
          reportSummary.totalPiutThJalanMinus1,
        ],
        [
          "c.",
          `IPL/Kas Tahun ${reportSummary.thBerjalan - 2} belum dibayarkan`,
          "Rp.",
          reportSummary.totalPiutThJalanMinus2,
        ],
      ];

      const ws = XLSX.utils.aoa_to_sheet(rows);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "Laporan Tahunan");
      XLSX.writeFile(
        wb,
        `Laporan_Tahunan_${selectedJenisLaporan}_${selectedYear}.xlsx`
      );

      Swal.fire({
        icon: "success",
        title: "Export Berhasil!",
        text: "Laporan tahunan berhasil diexport ke Excel",
        timer: 2000,
        showConfirmButton: false,
      });
    } catch {
      Swal.fire({
        icon: "error",
        title: "Export Gagal!",
        text: "Terjadi kesalahan saat mengexport data",
      });
    }
  };

  const exportToPDF = async () => {
    const result = await Swal.fire({
      title: "Export ke PDF",
      text: "Apakah Anda yakin ingin mengexport Laporan Tahunan ke PDF?",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Ya, Export",
      cancelButtonText: "Batal",
    });

    if (!result.isConfirmed) return;

    try {
      const ttd = getPenandatanganInfo();
      const tglCetak = formatDate(new Date().toISOString().split("T")[0]);

      const pendapatanSubRows =
        reportSummary.pendapatanItems.length > 0
          ? reportSummary.pendapatanItems
              .map(
                (item, idx) => `
              <tr>
                <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">${toAlphabetIndex(
                  idx
                )}.</td>
                <td style="border:1px solid #000;padding:5px;font-size:10px;padding-left:18px;">${
                  item.sub_rek
                }</td>
                <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">Rp.</td>
                <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:right;">${formatCurrency(
                  item.total
                )}</td>
              </tr>`
              )
              .join("")
          : `
            <tr>
              <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">a.</td>
              <td style="border:1px solid #000;padding:5px;font-size:10px;padding-left:18px;color:#666;">Tidak ada data sub rekening</td>
              <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">Rp.</td>
              <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:right;">${formatCurrency(
                0
              )}</td>
            </tr>`;

      const belanjaSubRows =
        reportSummary.belanjaItems.length > 0
          ? reportSummary.belanjaItems
              .map(
                (item, idx) => `
              <tr>
                <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">${toAlphabetIndex(
                  idx
                )}.</td>
                <td style="border:1px solid #000;padding:5px;font-size:10px;padding-left:18px;">${
                  item.sub_rek
                }</td>
                <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">Rp.</td>
                <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:right;">${formatCurrency(
                  item.total
                )}</td>
              </tr>`
              )
              .join("")
          : `
            <tr>
              <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">a.</td>
              <td style="border:1px solid #000;padding:5px;font-size:10px;padding-left:18px;color:#666;">Tidak ada data sub rekening</td>
              <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">Rp.</td>
              <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:right;">${formatCurrency(
                0
              )}</td>
            </tr>`;

      const printContent = `
        <!DOCTYPE html>
        <html>
          <head>
            <title>Laporan Tahunan</title>
            <style>
              body { font-family: Arial, sans-serif; margin: 24px; color: #111827; }
              .header { text-align: center; margin-bottom: 20px; }
              .header h1 { font-size: 14px; margin: 4px 0; font-weight: bold; }
              .header h2 { font-size: 12px; margin: 4px 0; font-weight: bold; }
              .header p { font-size: 11px; margin: 4px 0; font-weight: bold; }
              table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
              th { background-color: #f3f4f6; font-weight: bold; font-size: 10px; padding: 6px; border: 1px solid #000; }
              .section-row td { font-weight: bold; background-color: #f9fafb; }
              .signature { display: flex; justify-content: space-between; margin-top: 32px; }
              .signature div { font-size: 11px; }
              .signature-space { margin-top: 48px; }
            </style>
          </head>
          <body>
            <div class="header">
              <h1>LAPORAN KEUANGAN ${selectedJenisLaporan} TAHUN ${selectedYear}</h1>
              <h2>RT ${selectedRt || "..."} RW ${
        selectedRw || "..."
      } KELURAHAN ${selectedKelurahan || "..."}</h2>
              <p>KAB./KOTA ${selectedKabKota || "..."}</p>
            </div>

            <table>
              <thead>
                <tr>
                  <th style="width: 60px;">NO</th>
                  <th>SUB REKENING</th>
                  <th style="width: 60px;">RP.</th>
                  <th style="width: 150px;">TOTAL</th>
                </tr>
              </thead>
              <tbody>
                <tr class="section-row">
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:center;">1.</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;">PENDAPATAN</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:center;">Rp.</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:right;">${formatCurrency(
                    reportSummary.totalPendapatan
                  )}</td>
                </tr>
                ${pendapatanSubRows}

                <tr class="section-row">
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:center;">2.</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;">BELANJA</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:center;">Rp.</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:right;">${formatCurrency(
                    reportSummary.totalBelanja
                  )}</td>
                </tr>
                ${belanjaSubRows}

                <tr class="section-row">
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:center;">3.</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;">SALDO DANA (1 - 2)</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:center;">Rp.</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:right;">${formatCurrency(
                    reportSummary.saldoDana
                  )}</td>
                </tr>

                <tr class="section-row">
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:center;">4.</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;">HUTANG KEPADA PIHAK III (4a - 4b)</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:center;">Rp.</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:right;">${formatCurrency(
                    reportSummary.selisihHutangPihak3
                  )}</td>
                </tr>
                <tr>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">a.</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;padding-left:18px;">Hutang pihak ke 3 dalam 3 Tahun</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">Rp.</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:right;">${formatCurrency(
                    reportSummary.totalHutang3Th
                  )}</td>
                </tr>
                <tr>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">b.</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;padding-left:18px;">Hutang terbayar dalam 3 Tahun</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">Rp.</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:right;">${formatCurrency(
                    reportSummary.totalByrHutang3Th
                  )}</td>
                </tr>

                <tr class="section-row">
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:center;">5.</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;">Piutang Pendapatan</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:center;">Rp.</td>
                  <td style="border:1px solid #000;padding:6px;font-size:10px;text-align:right;">${formatCurrency(
                    reportSummary.totalPiutang
                  )}</td>
                </tr>
                <tr>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">a.</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;padding-left:18px;">IPL/Kas Tahun ${
                    reportSummary.thBerjalan
                  } belum dibayarkan</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">Rp.</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:right;">${formatCurrency(
                    reportSummary.totalPiutThJalan
                  )}</td>
                </tr>
                <tr>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">b.</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;padding-left:18px;">IPL/Kas Tahun ${
                    reportSummary.thBerjalan - 1
                  } belum dibayarkan</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">Rp.</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:right;">${formatCurrency(
                    reportSummary.totalPiutThJalanMinus1
                  )}</td>
                </tr>
                <tr>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">c.</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;padding-left:18px;">IPL/Kas Tahun ${
                    reportSummary.thBerjalan - 2
                  } belum dibayarkan</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:center;">Rp.</td>
                  <td style="border:1px solid #000;padding:5px;font-size:10px;text-align:right;">${formatCurrency(
                    reportSummary.totalPiutThJalanMinus2
                  )}</td>
                </tr>
              </tbody>
            </table>

            <div class="signature">
              <div>
                <p>Mengetahui,</p>
                <p><strong>${ttd.labelKetua}</strong></p>
                <div class="signature-space">
                  <p><u>${ttd.namaKetua}</u></p>
                </div>
              </div>
              <div style="text-align: center;">
                <p>${selectedKabKota || "..."}, ${tglCetak}</p>
                <p><strong>Bendahara</strong></p>
                <div class="signature-space">
                  <p><u>${ttd.namaBendahara}</u></p>
                </div>
              </div>
            </div>
          </body>
        </html>
      `;

      document.body.innerHTML = printContent;
      window.print();
      window.location.reload();
    } catch {
      Swal.fire({
        icon: "error",
        title: "Export Gagal!",
        text: "Terjadi kesalahan saat mencetak PDF",
      });
    }
  };

  const currentTtd = getPenandatanganInfo();
  const yearOptions = Array.from(
    { length: 6 },
    (_, idx) => currentYear - 3 + idx
  );

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Laporan Tahunan
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Rekapitulasi tahunan pendapatan, belanja, saldo dana, hutang pihak
            III, dan piutang pendapatan
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={exportToPDF}
            className="px-4 py-2 bg-rose-600 text-white rounded-xl hover:bg-rose-700 transition-colors flex items-center gap-2 text-sm font-semibold shadow-sm cursor-pointer"
          >
            <span>📄</span> PDF
          </button>
          <button
            type="button"
            onClick={exportToExcel}
            className="px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors flex items-center gap-2 text-sm font-semibold shadow-sm cursor-pointer"
          >
            <span>📊</span> EXCEL
          </button>
        </div>
      </div>

      {/* 6 Filter Utama */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            Tahun Buku
          </label>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number.parseInt(e.target.value))}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800"
          >
            {yearOptions.map((yr) => (
              <option key={yr} value={yr}>
                {yr}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            RT
          </label>
          <input
            type="text"
            value={selectedRt}
            disabled={isWilayahLocked}
            onChange={(e) => setSelectedRt(e.target.value)}
            placeholder="Contoh: 05"
            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            RW
          </label>
          <input
            type="text"
            value={selectedRw}
            disabled={isWilayahLocked}
            onChange={(e) => setSelectedRw(e.target.value)}
            placeholder="Contoh: 08"
            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            Kelurahan
          </label>
          <input
            type="text"
            value={selectedKelurahan}
            disabled={isWilayahLocked}
            onChange={(e) => setSelectedKelurahan(e.target.value)}
            placeholder="Nama Kelurahan"
            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            Kab/Kota
          </label>
          <input
            type="text"
            value={selectedKabKota}
            disabled={isWilayahLocked}
            onChange={(e) => setSelectedKabKota(e.target.value)}
            placeholder="Nama Kab/Kota"
            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800 disabled:bg-slate-100 disabled:text-slate-500 disabled:cursor-not-allowed"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
            Jenis Laporan
          </label>
          <select
            value={selectedJenisLaporan}
            onChange={(e) => setSelectedJenisLaporan(e.target.value)}
            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800"
          >
            <option value="KAS">KAS</option>
            <option value="PKK">PKK</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mx-auto mb-3"></div>
          <p className="text-slate-500 font-medium">
            Memuat laporan tahunan...
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-300 rounded-2xl shadow-sm overflow-hidden">
          {/* Judul Laporan */}
          <div className="text-center py-5 px-4 border-b border-slate-300">
            <h2 className="text-base md:text-lg font-extrabold text-slate-900 uppercase">
              LAPORAN KEUANGAN {selectedJenisLaporan} TAHUN {selectedYear}
            </h2>
            <h3 className="text-sm md:text-base font-bold text-slate-800 uppercase mt-0.5">
              RT {selectedRt || "..."} RW {selectedRw || "..."} KELURAHAN{" "}
              {selectedKelurahan || "..."}
            </h3>
            <p className="text-xs md:text-sm font-bold text-slate-700 uppercase mt-0.5">
              KAB./KOTA {selectedKabKota || "..."}
            </p>
          </div>

          {/* Tabel Laporan Tahunan */}
          <div className="overflow-x-auto">
            <table className="min-w-full border-collapse text-sm">
              <thead>
                <tr className="bg-slate-100 text-slate-800">
                  <th className="border border-slate-400 px-3 py-2.5 text-center text-xs font-bold w-16">
                    NO
                  </th>
                  <th className="border border-slate-400 px-4 py-2.5 text-left text-xs font-bold">
                    SUB REKENING
                  </th>
                  <th className="border border-slate-400 px-3 py-2.5 text-center text-xs font-bold w-16">
                    RP.
                  </th>
                  <th className="border border-slate-400 px-4 py-2.5 text-right text-xs font-bold w-48">
                    TOTAL
                  </th>
                </tr>
              </thead>
              <tbody className="text-slate-800">
                {/* 1. PENDAPATAN */}
                <tr className="bg-green-200/80 font-bold">
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    1.
                  </td>
                  <td className="border border-slate-400 px-4 py-2">
                    PENDAPATAN
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    Rp.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 text-right">
                    {formatCurrency(reportSummary.totalPendapatan)}
                  </td>
                </tr>
                {reportSummary.pendapatanItems.length === 0 ? (
                  <tr>
                    <td className="border border-slate-400 px-3 py-2 text-center text-slate-500">
                      a.
                    </td>
                    <td className="border border-slate-400 px-4 py-2 pl-8 text-slate-400 italic">
                      Belum ada pendapatan tercatat pada tahun {selectedYear}
                    </td>
                    <td className="border border-slate-400 px-3 py-2 text-center">
                      Rp.
                    </td>
                    <td className="border border-slate-400 px-4 py-2 text-right">
                      {formatCurrency(0)}
                    </td>
                  </tr>
                ) : (
                  reportSummary.pendapatanItems.map((item, idx) => (
                    <tr key={`pend-${item.sub_rek}-${idx}`}>
                      <td className="border border-slate-400 px-3 py-2 text-center">
                        {toAlphabetIndex(idx)}.
                      </td>
                      <td className="border border-slate-400 px-4 py-2 pl-8">
                        {item.sub_rek}
                      </td>
                      <td className="border border-slate-400 px-3 py-2 text-center">
                        Rp.
                      </td>
                      <td className="border border-slate-400 px-4 py-2 text-right">
                        {formatCurrency(item.total)}
                      </td>
                    </tr>
                  ))
                )}

                {/* 2. BELANJA */}
                <tr className="bg-red-200/80 font-bold">
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    2.
                  </td>
                  <td className="border border-slate-400 px-4 py-2">BELANJA</td>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    Rp.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 text-right">
                    {formatCurrency(reportSummary.totalBelanja)}
                  </td>
                </tr>
                {reportSummary.belanjaItems.length === 0 ? (
                  <tr>
                    <td className="border border-slate-400 px-3 py-2 text-center text-slate-500">
                      a.
                    </td>
                    <td className="border border-slate-400 px-4 py-2 pl-8 text-slate-400 italic">
                      Belum ada belanja tercatat pada tahun {selectedYear}
                    </td>
                    <td className="border border-slate-400 px-3 py-2 text-center">
                      Rp.
                    </td>
                    <td className="border border-slate-400 px-4 py-2 text-right">
                      {formatCurrency(0)}
                    </td>
                  </tr>
                ) : (
                  reportSummary.belanjaItems.map((item, idx) => (
                    <tr key={`bel-${item.sub_rek}-${idx}`}>
                      <td className="border border-slate-400 px-3 py-2 text-center">
                        {toAlphabetIndex(idx)}.
                      </td>
                      <td className="border border-slate-400 px-4 py-2 pl-8">
                        {item.sub_rek}
                      </td>
                      <td className="border border-slate-400 px-3 py-2 text-center">
                        Rp.
                      </td>
                      <td className="border border-slate-400 px-4 py-2 text-right">
                        {formatCurrency(item.total)}
                      </td>
                    </tr>
                  ))
                )}

                {/* 3. SALDO DANA (1 - 2) */}
                <tr className="bg-amber-100/90 font-bold">
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    3.
                  </td>
                  <td className="border border-slate-400 px-4 py-2">
                    SALDO DANA (1 - 2)
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    Rp.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 text-right">
                    {formatCurrency(reportSummary.saldoDana)}
                  </td>
                </tr>

                {/* 4. HUTANG KEPADA PIHAK III (4a - 4b) */}
                <tr className="bg-blue-100/80 font-bold">
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    4.
                  </td>
                  <td className="border border-slate-400 px-4 py-2">
                    HUTANG KEPADA PIHAK III (4a - 4b)
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    Rp.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 text-right">
                    {formatCurrency(reportSummary.selisihHutangPihak3)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    a.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 pl-8">
                    Hutang pihak ke 3 dalam 3 Tahun
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    Rp.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 text-right">
                    {formatCurrency(reportSummary.totalHutang3Th)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    b.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 pl-8">
                    Hutang terbayar dalam 3 Tahun
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    Rp.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 text-right">
                    {formatCurrency(reportSummary.totalByrHutang3Th)}
                  </td>
                </tr>

                {/* 5. Piutang Pendapatan */}
                <tr className="bg-indigo-100/80 font-bold">
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    5.
                  </td>
                  <td className="border border-slate-400 px-4 py-2">
                    Piutang Pendapatan
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    Rp.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 text-right">
                    {formatCurrency(reportSummary.totalPiutang)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    a.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 pl-8">
                    IPL/Kas Tahun {reportSummary.thBerjalan} belum dibayarkan
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    Rp.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 text-right">
                    {formatCurrency(reportSummary.totalPiutThJalan)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    b.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 pl-8">
                    IPL/Kas Tahun {reportSummary.thBerjalan - 1} belum
                    dibayarkan
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    Rp.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 text-right">
                    {formatCurrency(reportSummary.totalPiutThJalanMinus1)}
                  </td>
                </tr>
                <tr>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    c.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 pl-8">
                    IPL/Kas Tahun {reportSummary.thBerjalan - 2} belum
                    dibayarkan
                  </td>
                  <td className="border border-slate-400 px-3 py-2 text-center">
                    Rp.
                  </td>
                  <td className="border border-slate-400 px-4 py-2 text-right">
                    {formatCurrency(reportSummary.totalPiutThJalanMinus2)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Tanda Tangan */}
          <div className="p-8 flex flex-col sm:flex-row justify-between items-start sm:items-end gap-8 text-sm text-slate-800">
            <div>
              <p>Mengetahui,</p>
              <p className="font-semibold">{currentTtd.labelKetua}</p>
              <div className="mt-16">
                <p className="font-bold underline">{currentTtd.namaKetua}</p>
              </div>
            </div>

            <div className="sm:text-center">
              <p>
                {selectedKabKota || "..."},{" "}
                {formatDate(new Date().toISOString().split("T")[0])}
              </p>
              <p className="font-semibold">Bendahara</p>
              <div className="mt-16">
                <p className="font-bold underline">
                  {currentTtd.namaBendahara}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LaporanTahunanPage;