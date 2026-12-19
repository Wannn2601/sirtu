"use client";

import { useState, useEffect, useMemo } from "react";
import { FileSpreadsheet, FileText } from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { firestoreService } from "../../services/firebase";
import { toKey } from "../../utils/helpers";

const KATEGORI_OPTIONS = [
  "Tempat Tinggal",
  "Tempat Usaha",
  "Kantor",
  "Kos/Perseorangan",
];

const DEFAULT_KATEGORI = "Tempat Tinggal";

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

const parseBulanBerlaku = (rate) => {
  const raw = String(rate?.bulan_berlaku || "").trim();
  if (raw.includes("-")) {
    const [p1, p2] = raw.split("-").map((s) => Number.parseInt(s, 10));
    if (Number.isFinite(p1) && Number.isFinite(p2)) {
      if (p1 >= 1 && p1 <= 12 && p2 >= 1900) {
        return { bulan: p1, tahun: p2 };
      }
      if (p1 >= 1900 && p2 >= 1 && p2 <= 12) {
        return { bulan: p2, tahun: p1 };
      }
    }
  }

  const bulan = Number.parseInt(rate?.bulan, 10);
  const tahun = Number.parseInt(rate?.tahun, 10);
  if (
    Number.isFinite(bulan) &&
    Number.isFinite(tahun) &&
    bulan >= 1 &&
    bulan <= 12
  ) {
    return { bulan, tahun };
  }

  return null;
};

const IuranWargaPage = () => {
  const [wargaData, setWargaData] = useState([]);
  const [rewardData, setRewardData] = useState([]);
  const [keringananData, setKeringananData] = useState([]);
  const [pengurusList, setPengurusList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedKategori, setSelectedKategori] = useState("Keseluruhan");
  const [reportType, setReportType] = useState("keseluruhan");
  const [selectedWarga, setSelectedWarga] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [iurRates, setIurRates] = useState([]);

  const loadAllData = async () => {
    try {
      setLoading(true);
      const [kkResult, rewards, keringanan, rates, pengurusRes] =
        await Promise.all([
          firestoreService.getAll("kkData"),
          firestoreService.getAll("rewardSadarIW"),
          firestoreService.getAll("keringananIUR"),
          firestoreService.getAll("iurRates"),
          firestoreService.getAll("pengurusRT"),
        ]);
      setWargaData(kkResult || []);
      setRewardData(rewards || []);
      setKeringananData(keringanan || []);
      setIurRates(rates || []);
      setPengurusList(pengurusRes || []);
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAllData();
  }, []);

  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "Mei",
    "Jun",
    "Jul",
    "Agustus",
    "Sept",
    "Okt",
    "Nov",
    "Des",
  ];

  const monthKeys = [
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

  const getPenandatanganInfo = () => {
    const bendahara = pengurusList.find(
      (p) =>
        p.status?.toLowerCase() === "aktif" &&
        p.jabatan?.toLowerCase().includes("bendahara")
    );
    return {
      namaBendahara: bendahara?.nama_warga || "[Nama Bendahara]",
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

  const getNominalForMonth = (monthKey, year, kategori = DEFAULT_KATEGORI) => {
    const monthIndex = monthKeys.indexOf(monthKey) + 1;
    if (monthIndex <= 0 || !Array.isArray(iurRates) || iurRates.length === 0) {
      return 0;
    }

    const ratesInYear = iurRates
      .map((rate) => ({ rate, parsed: parseBulanBerlaku(rate) }))
      .filter(
        ({ parsed }) =>
          parsed && parsed.tahun === year && parsed.bulan <= monthIndex
      )
      .sort((a, b) => {
        if (b.parsed.bulan !== a.parsed.bulan) {
          return b.parsed.bulan - a.parsed.bulan;
        }
        const timeA = Date.parse(a.rate.updatedAt || a.rate.createdAt || 0) || 0;
        const timeB = Date.parse(b.rate.updatedAt || b.rate.createdAt || 0) || 0;
        return timeB - timeA;
      });

    if (ratesInYear.length === 0) {
      return 0;
    }

    const latestMonth = ratesInYear[0].parsed.bulan;
    const latestMonthCandidates = ratesInYear
      .filter((entry) => entry.parsed.bulan === latestMonth)
      .map((entry) => entry.rate);

    const selectedRate = pickRateForKategori(latestMonthCandidates, kategori);
    return selectedRate ? Number(selectedRate.besaran_iuran) || 0 : 0;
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

  const getKeteranganKeringananWarga = (warga, year) => {
    const namaKK = String(warga?.nama_kepala_keluarga || warga?.nama || "")
      .trim()
      .toLowerCase();
    const pembukuan = String(warga?.pembukuan || "RT").toUpperCase();

    const matchedList = (keringananData || []).filter((k) => {
      if ((k.pembukuan || "").toUpperCase() !== pembukuan) return false;
      if (
        k.kepalaWarga &&
        String(k.kepalaWarga).trim().toLowerCase() !== namaKK
      ) {
        return false;
      }

      const kStart = toKey(k.start);
      const kEnd = toKey(k.end);
      const yFromStart = kStart ? kStart.slice(0, 4) : "";
      const yFromEnd = kEnd ? kEnd.slice(0, 4) : "";
      const yFromDate = (k.date || "").slice(0, 4);

      const yrStr = String(year);
      if (yFromStart && yFromEnd) {
        return yFromStart <= yrStr && yrStr <= yFromEnd;
      }
      if (yFromStart) return yFromStart === yrStr;
      if (yFromDate) return yFromDate === yrStr;
      return true;
    });

    const notes = matchedList
      .map((k) => String(k.keterangan || "").trim())
      .filter(Boolean);

    if (notes.length > 0) {
      return [...new Set(notes)].join("; ");
    }

    return "-";
  };

  const getAdjustedPaymentStatus = (warga, monthKey, year, nominalAmount) => {
    try {
      const monthIndex = monthKeys.indexOf(monthKey) + 1;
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

  const formatAlamat = (data) => {
    const alamat = String(data.alamat || "").trim();
    const noRumah = String(data.no_rumah || data.nomor_rumah || "").trim();
    const parts = [];
    if (alamat) parts.push(alamat);
    if (noRumah) parts.push(`No. ${noRumah}`);
    return parts.join(" ") || "-";
  };

  const combinedData = useMemo(() => {
    if (!Array.isArray(wargaData)) return [];

    return wargaData.map((w) => {
      const pembukuan = w.pembukuan || "RT";
      const kategori = resolveWargaKategori(w);
      const keteranganKeringanan = getKeteranganKeringananWarga(
        w,
        selectedYear
      );
      const payments = {};

      monthKeys.forEach((monthKey) => {
        const raw = w[`payments_${selectedYear}`]?.[monthKey] || null;
        const nominal = getNominalForMonth(monthKey, selectedYear, kategori);

        const base = {
          amount: raw?.amount ?? nominal,
          originalAmount: nominal,
          status: raw?.status ?? "belum_bayar",
          isReward: false,
          isPembebasan: false,
          isPenghapusan: false,
          isKeringanan: false,
          tanggal_bayar: raw?.tanggal_bayar || null,
        };

        const adj = getAdjustedPaymentStatus(
          w,
          monthKey,
          selectedYear,
          nominal
        );

        if (adj) {
          base.amount = adj.amount;
          if (adj.status === "reward") {
            base.isReward = true;
            base.status = "reward";
            base.amount = 0;
            base.originalAmount = nominal;
          } else if (adj.status === "PEMBEBASAN") {
            base.isPembebasan = true;
            base.status = "bebas";
            base.amount = 0;
          } else if (adj.status === "PENGHAPUSAN") {
            base.isPenghapusan = true;
            base.status = "hapus";
            base.amount = 0;
          } else if (adj.status === "keringanan") {
            base.isKeringanan = true;
            base.status = "keringanan";
          }
        } else {
          base.status = raw?.status ?? "belum_bayar";
          base.amount =
            raw?.status === "lunas" ? raw?.amount ?? nominal : nominal;
        }

        payments[monthKey] = base;
      });

      return {
        id: w.id,
        nama_kk: w.nama_kepala_keluarga || w.nama,
        kategori,
        alamat: formatAlamat(w),
        blok_hunian: w.blok_hunian || "",
        no_rumah: w.no_rumah || w.nomor_rumah || "",
        keterangan_keringanan: keteranganKeringanan,
        tahun: selectedYear,
        payments,
        pembukuan,
      };
    });
  }, [wargaData, selectedYear, rewardData, keringananData, iurRates]);

  const enrichData = useMemo(() => {
    const currentRealYear = new Date().getFullYear();
    const currentRealMonth = new Date().getMonth() + 1;

    return combinedData.map((item) => {
      let totalTunggakan = 0;
      let totalPembebasan = 0;
      let totalKeringanan = 0;
      let totalDibayar = 0;

      monthKeys.forEach((monthKey, index) => {
        const monthNumber = index + 1;
        const p = item.payments[monthKey];
        const nominalRate =
          typeof p.originalAmount === "number"
            ? p.originalAmount
            : getNominalForMonth(monthKey, selectedYear, item.kategori);

        const isFutureMonthInCurrentYear =
          selectedYear === currentRealYear && monthNumber >= currentRealMonth;
        const isPastOrCurrentYear = selectedYear < currentRealYear;

        if (p.isPembebasan || p.isPenghapusan) {
          totalPembebasan += nominalRate;
        } else if (p.isKeringanan) {
          totalKeringanan += Math.max(0, nominalRate - (p.amount || 0));
          if (p.status === "lunas") {
            totalDibayar += p.amount || 0;
          } else if (isPastOrCurrentYear || !isFutureMonthInCurrentYear) {
            totalTunggakan += (p.amount || 0) > 0 ? p.amount : nominalRate;
          }
        } else if (p.isReward) {
          // Reward
        } else if (p.status === "lunas") {
          totalDibayar += p.amount || 0;
        } else {
          if (isPastOrCurrentYear || !isFutureMonthInCurrentYear) {
            totalTunggakan += nominalRate;
          }
        }
      });

      return {
        ...item,
        total_tunggakan: totalTunggakan,
        pembebasan: totalPembebasan,
        keringanan: totalKeringanan,
        total_dibayar: totalDibayar,
      };
    });
  }, [combinedData, selectedYear, iurRates]);

  const filteredData = useMemo(() => {
    return enrichData
      .filter((item) => {
        if (
          selectedKategori !== "Keseluruhan" &&
          normalizeKategori(item.kategori) !== selectedKategori
        ) {
          return false;
        }

        const search = searchTerm.trim().toLowerCase();
        const matchesSearch =
          !search ||
          (item.nama_kk || "").toLowerCase().includes(search) ||
          (item.kategori || "").toLowerCase().includes(search) ||
          (item.alamat || "").toLowerCase().includes(search) ||
          (item.keterangan_keringanan || "").toLowerCase().includes(search) ||
          (item.blok_hunian || "").toLowerCase().includes(search) ||
          String(item.no_rumah || "")
            .toLowerCase()
            .includes(search);

        const matchesWarga =
          reportType === "keseluruhan" || item.nama_kk === selectedWarga;
        return matchesSearch && matchesWarga;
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

        return String(a.nama_kk || "").localeCompare(
          String(b.nama_kk || ""),
          "id",
          { sensitivity: "base" }
        );
      });
  }, [
    enrichData,
    selectedKategori,
    searchTerm,
    reportType,
    selectedWarga,
  ]);

  const totalPages = Math.ceil(filteredData.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedData = filteredData.slice(
    startIndex,
    startIndex + itemsPerPage
  );
  const wargaNames = [...new Set(filteredData.map((item) => item.nama_kk))];
  const currentTtd = getPenandatanganInfo();

  const formatCurrency = (amount) => {
    const numAmount = Number(amount) || 0;
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      minimumFractionDigits: 0,
    }).format(numAmount);
  };

  const getPaymentStatus = (payment) => {
    if (payment.isReward)
      return "bg-sky-100 text-sky-800 font-semibold shadow-sm";
    if (payment.isPembebasan)
      return "bg-purple-100 text-purple-800 font-semibold shadow-sm";
    if (payment.isPenghapusan)
      return "bg-slate-200 text-slate-800 font-semibold shadow-sm";
    if (payment.isKeringanan)
      return "bg-amber-100 text-amber-800 font-semibold shadow-sm";
    if (payment.status === "lunas")
      return "bg-emerald-100 text-emerald-800 font-semibold shadow-sm";
    return "bg-rose-50 text-rose-600 border border-rose-100";
  };

  const getPaymentStatusSymbol = (payment) => {
    if (payment.isReward) return "R";
    if (payment.isPembebasan) return "B";
    if (payment.isPenghapusan) return "H";
    if (payment.isKeringanan) return "K";
    if (payment.status === "lunas") return "✓";
    return "X";
  };

  const handleDownloadExcel = () => {
    const isPerWarga = reportType === "per_warga";
    const targetRows = isPerWarga
      ? filteredData.filter((item) => item.nama_kk === selectedWarga)
      : filteredData;

    const rows = [
      [`LAPORAN IURAN WAJIB WARGA TAHUN ${selectedYear}`],
      [`Kategori: ${selectedKategori}`],
      [`Per: ${new Date().toLocaleDateString("id-ID")}`],
      [],
      isPerWarga
        ? [
            "No",
            "Tahun",
            "Nama KK",
            "Kategori",
            "Alamat",
            ...months,
            "Jml Tunggakan",
            "Pembebasan",
            "Keringanan",
            "Total Dibayar",
            "Keterangan",
          ]
        : [
            "No",
            "Nama KK",
            "Kategori",
            "Alamat",
            ...months,
            "Jml Tunggakan",
            "Pembebasan",
            "Keringanan",
            "Total Dibayar",
            "Keterangan",
          ],
      ...targetRows.map((item, idx) => {
        const monthCells = monthKeys.map((mk) =>
          getPaymentStatusSymbol(item.payments?.[mk] || { status: "belum_bayar" })
        );
        const commonTail = [
          item.total_tunggakan,
          item.pembebasan,
          item.keringanan,
          item.total_dibayar,
          item.keterangan_keringanan || "-",
        ];

        if (isPerWarga) {
          return [
            idx + 1,
            item.tahun,
            item.nama_kk || "-",
            item.kategori || DEFAULT_KATEGORI,
            item.alamat || "-",
            ...monthCells,
            ...commonTail,
          ];
        }

        return [
          idx + 1,
          item.nama_kk || "-",
          item.kategori || DEFAULT_KATEGORI,
          item.alamat || "-",
          ...monthCells,
          ...commonTail,
        ];
      }),
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Laporan Iuran");
    XLSX.writeFile(
      workbook,
      `Laporan_Iuran_Warga_${selectedYear}_${selectedKategori.replace(
        /[^a-zA-Z0-9]/g,
        "_"
      )}.xlsx`
    );
  };

  const handleDownloadPDF = () => {
    const isPerWarga = reportType === "per_warga";
    const targetRows = isPerWarga
      ? filteredData.filter((item) => item.nama_kk === selectedWarga)
      : filteredData;

    const docPdf = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    docPdf.setFontSize(13);
    docPdf.setFont("helvetica", "bold");
    docPdf.text(
      `LAPORAN IURAN WAJIB WARGA TAHUN ${selectedYear}`,
      148.5,
      14,
      { align: "center" }
    );

    docPdf.setFontSize(9.5);
    docPdf.setFont("helvetica", "normal");
    docPdf.text(
      `Kategori: ${selectedKategori} | Per: ${new Date().toLocaleDateString(
        "id-ID"
      )}`,
      14,
      22
    );

    const headRow = isPerWarga
      ? [
          "No",
          "Thn",
          "Nama KK",
          "Kategori",
          "Alamat",
          ...months,
          "Tunggakan",
          "Bebas",
          "Ringan",
          "Dibayar",
          "Keterangan",
        ]
      : [
          "No",
          "Nama KK",
          "Kategori",
          "Alamat",
          ...months,
          "Tunggakan",
          "Bebas",
          "Ringan",
          "Dibayar",
          "Keterangan",
        ];

    const bodyRows = targetRows.map((item, idx) => {
      const monthCells = monthKeys.map((mk) =>
        getPaymentStatusSymbol(item.payments?.[mk] || { status: "belum_bayar" })
      );
      const commonTail = [
        formatCurrency(item.total_tunggakan),
        formatCurrency(item.pembebasan),
        formatCurrency(item.keringanan),
        formatCurrency(item.total_dibayar),
        item.keterangan_keringanan || "-",
      ];

      if (isPerWarga) {
        return [
          idx + 1,
          item.tahun,
          item.nama_kk || "-",
          item.kategori || DEFAULT_KATEGORI,
          item.alamat || "-",
          ...monthCells,
          ...commonTail,
        ];
      }

      return [
        idx + 1,
        item.nama_kk || "-",
        item.kategori || DEFAULT_KATEGORI,
        item.alamat || "-",
        ...monthCells,
        ...commonTail,
      ];
    });

    autoTable(docPdf, {
      startY: 26,
      head: [headRow],
      body: bodyRows,
      styles: { fontSize: 7.5, cellPadding: 1.5 },
      headStyles: { fillColor: [30, 41, 59], textColor: 255 },
    });

    docPdf.save(
      `Laporan_Iuran_Warga_${selectedYear}_${selectedKategori.replace(
        /[^a-zA-Z0-9]/g,
        "_"
      )}.pdf`
    );
  };

  const renderPaginationFooter = () => (
    <div className="mt-6 px-6 py-4 bg-white border border-slate-200 rounded-xl shadow-sm flex flex-col sm:flex-row justify-between items-center gap-4">
      <div className="flex items-center gap-3 text-sm text-slate-600">
        <span className="font-medium">Show:</span>
        <select
          value={itemsPerPage}
          onChange={(e) => {
            setItemsPerPage(Number.parseInt(e.target.value));
            setCurrentPage(1);
          }}
          className="px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium text-slate-700"
        >
          <option value={5}>5</option>
          <option value={10}>10</option>
          <option value={25}>25</option>
          <option value={50}>50</option>
        </select>
        <span className="text-slate-500">data per halaman</span>
      </div>

      <div className="text-sm text-slate-600 font-medium">
        Menampilkan{" "}
        <span className="text-slate-900 font-semibold">
          {filteredData.length > 0 ? startIndex + 1 : 0}
        </span>{" "}
        sampai{" "}
        <span className="text-slate-900 font-semibold">
          {Math.min(startIndex + itemsPerPage, filteredData.length)}
        </span>{" "}
        dari{" "}
        <span className="text-slate-900 font-semibold">
          {filteredData.length}
        </span>{" "}
        data
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
          disabled={currentPage === 1}
          className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium bg-white text-slate-700 hover:bg-slate-50 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
        >
          ‹ Prev
        </button>
        <div className="px-3 py-2 bg-indigo-50 text-indigo-700 font-semibold rounded-lg text-sm border border-indigo-100">
          {currentPage} / {totalPages || 1}
        </div>
        <button
          type="button"
          onClick={() =>
            setCurrentPage((prev) => Math.min(prev + 1, totalPages))
          }
          disabled={currentPage === totalPages || totalPages === 0}
          className="px-4 py-2 border border-slate-300 rounded-lg text-sm font-medium bg-white text-slate-700 hover:bg-slate-50 transition-all disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
        >
          Next ›
        </button>
      </div>
    </div>
  );

  const renderKeseluruhanTable = () => (
    <div>
      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden p-6">
        <div className="text-center mb-6">
          <h2 className="text-xl font-bold text-slate-800 tracking-tight">
            LAPORAN IURAN WAJIB WARGA TAHUN {selectedYear}
          </h2>
          <h3 className="text-base font-semibold text-indigo-600 mt-1">
            RT 05 RW 08 KELURAHAN PADANGSARI ({selectedKategori})
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Per: {new Date().toLocaleDateString("id-ID")}
          </p>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full border-collapse bg-white text-left text-sm">
            <thead>
              <tr className="bg-slate-900 text-white">
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-r border-slate-700"
                >
                  NO
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-semibold text-xs tracking-wider border-r border-slate-700 min-w-[160px]"
                >
                  Nama KK
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-semibold text-xs tracking-wider border-r border-slate-700 min-w-[140px]"
                >
                  Kategori
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-semibold text-xs tracking-wider border-r border-slate-700 min-w-[240px]"
                >
                  Alamat
                </th>
                <th
                  colSpan={12}
                  className="px-4 py-2 font-semibold text-center text-xs tracking-wider bg-indigo-600 border-b border-indigo-500"
                >
                  Bulan Pembayaran
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-l border-r border-slate-700"
                >
                  Jml
                  <br />
                  Tunggakan
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-r border-slate-700"
                >
                  Pembebasan
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-r border-slate-700"
                >
                  Keringanan
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-r border-slate-700"
                >
                  Total
                  <br />
                  Dibayar
                </th>
                <th
                  rowSpan={2}
                  className="px-4 py-3 font-semibold text-center text-xs tracking-wider min-w-[180px]"
                >
                  Keterangan
                </th>
              </tr>
              <tr className="bg-slate-800 text-slate-200 text-xs">
                {months.map((month) => (
                  <th
                    key={month}
                    className="px-2 py-2 text-center border-r border-slate-700 font-medium"
                  >
                    {month}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              {paginatedData.map((item, index) => (
                <tr
                  key={item.id}
                  className="hover:bg-slate-50/80 transition-colors"
                >
                  <td className="px-4 py-3 text-center font-medium text-slate-500 border-r border-slate-200">
                    {startIndex + index + 1}
                  </td>
                  <td className="px-4 py-3 font-semibold text-slate-900 border-r border-slate-200 min-w-[160px] whitespace-normal break-words">
                    {item.nama_kk}
                  </td>
                  <td className="px-4 py-3 text-xs font-medium text-slate-700 border-r border-slate-200 min-w-[140px] whitespace-nowrap">
                    {item.kategori}
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs border-r border-slate-200 min-w-[240px] whitespace-normal break-words">
                    {item.alamat}
                  </td>
                  {monthKeys.map((monthKey) => {
                    const payment = item.payments?.[monthKey] || {
                      status: "belum_bayar",
                    };
                    return (
                      <td
                        key={monthKey}
                        className={`px-2 py-2 text-center text-xs border-r border-slate-200 ${getPaymentStatus(
                          payment
                        )}`}
                      >
                        {getPaymentStatusSymbol(payment)}
                      </td>
                    );
                  })}
                  <td className="px-4 py-3 text-right font-bold text-rose-600 border-r border-slate-200 bg-rose-50/30">
                    {formatCurrency(item.total_tunggakan)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600 border-r border-slate-200">
                    {formatCurrency(item.pembebasan)}
                  </td>
                  <td className="px-4 py-3 text-right text-amber-600 border-r border-slate-200">
                    {formatCurrency(item.keringanan)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-600 border-r border-slate-200 bg-emerald-50/30">
                    {formatCurrency(item.total_dibayar)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 min-w-[180px] whitespace-normal break-words">
                    {item.keterangan_keringanan || "-"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-10 flex justify-end">
          <div className="text-center">
            <p className="text-sm text-slate-600">
              Semarang,{" "}
              {new Date().toLocaleDateString("id-ID", {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}
            </p>
            <p className="mt-1 text-sm font-medium text-slate-700">Bendahara</p>
            <div className="mt-16 border-b border-slate-400 w-48 mx-auto"></div>
            <p className="mt-2 font-bold text-slate-900 underline">
              ({currentTtd.namaBendahara})
            </p>
          </div>
        </div>
      </div>

      {renderPaginationFooter()}
    </div>
  );

  const renderPerWargaTable = () => {
    const selectedWargaData = filteredData.find(
      (item) => item.nama_kk === selectedWarga
    );
    if (!selectedWargaData)
      return (
        <div className="text-center py-12 bg-white rounded-2xl border border-slate-200 text-slate-500 font-medium">
          Pilih nama warga terlebih dahulu pada filter di atas
        </div>
      );

    return (
      <div>
        <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden p-6">
          <div className="text-center mb-6">
            <h2 className="text-xl font-bold text-slate-800 tracking-tight">
              LAPORAN IURAN WAJIB WARGA
            </h2>
            <h3 className="text-base font-semibold text-indigo-600 mt-1">
              RT 05 RW 08 KELURAHAN PADANGSARI
            </h3>
            <p className="text-xs text-slate-400 mt-1">
              Per: {new Date().toLocaleDateString("id-ID")}
            </p>
          </div>

          <div className="mb-6 p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row justify-between gap-4">
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">
                Nama Kepala Keluarga
              </p>
              <p className="text-base font-bold text-slate-900 mt-0.5">
                {selectedWargaData.nama_kk}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">
                Kategori
              </p>
              <p className="text-sm font-semibold text-slate-800 mt-0.5">
                {selectedWargaData.kategori}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">
                Alamat
              </p>
              <p className="text-sm font-medium text-slate-700 mt-0.5 whitespace-normal break-words">
                {selectedWargaData.alamat}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full border-collapse bg-white text-left text-sm">
              <thead>
                <tr className="bg-slate-900 text-white">
                  <th
                    rowSpan={2}
                    className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-r border-slate-700"
                  >
                    NO
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-r border-slate-700"
                  >
                    Tahun
                  </th>
                  <th
                    colSpan={12}
                    className="px-4 py-2 font-semibold text-center text-xs tracking-wider bg-indigo-600 border-b border-indigo-500"
                  >
                    Bulan Pembayaran
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-l border-r border-slate-700"
                  >
                    Jml
                    <br />
                    Tunggakan
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-r border-slate-700"
                  >
                    Pembebasan
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-r border-slate-700"
                  >
                    Keringanan
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 font-semibold text-center text-xs tracking-wider border-r border-slate-700"
                  >
                    Total
                    <br />
                    Dibayar
                  </th>
                  <th
                    rowSpan={2}
                    className="px-4 py-3 font-semibold text-center text-xs tracking-wider min-w-[180px]"
                  >
                    Keterangan
                  </th>
                </tr>
                <tr className="bg-slate-800 text-slate-200 text-xs">
                  {months.map((month) => (
                    <th
                      key={month}
                      className="px-2 py-2 text-center border-r border-slate-700 font-medium"
                    >
                      {month}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                <tr>
                  <td className="px-4 py-3 text-center font-medium text-slate-500 border-r border-slate-200">
                    1
                  </td>
                  <td className="px-4 py-3 text-center font-semibold text-slate-900 border-r border-slate-200">
                    {selectedWargaData.tahun}
                  </td>
                  {monthKeys.map((monthKey) => {
                    const payment = selectedWargaData.payments?.[monthKey] || {
                      status: "belum_bayar",
                    };
                    return (
                      <td
                        key={monthKey}
                        className={`px-2 py-2 text-center text-xs border-r border-slate-200 ${getPaymentStatus(
                          payment
                        )}`}
                      >
                        {getPaymentStatusSymbol(payment)}
                      </td>
                    );
                  })}
                  <td className="px-4 py-3 text-right font-bold text-rose-600 border-r border-slate-200 bg-rose-50/30">
                    {formatCurrency(selectedWargaData.total_tunggakan)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-600 border-r border-slate-200">
                    {formatCurrency(selectedWargaData.pembebasan)}
                  </td>
                  <td className="px-4 py-3 text-right text-amber-600 border-r border-slate-200">
                    {formatCurrency(selectedWargaData.keringanan)}
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-emerald-600 border-r border-slate-200 bg-emerald-50/30">
                    {formatCurrency(selectedWargaData.total_dibayar)}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700 min-w-[180px] whitespace-normal break-words">
                    {selectedWargaData.keterangan_keringanan || "-"}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-10 flex justify-end">
            <div className="text-center">
              <p className="text-sm text-slate-600">
                Semarang,{" "}
                {new Date().toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </p>
              <p className="mt-1 text-sm font-medium text-slate-700">Bendahara</p>
              <div className="mt-16 border-b border-slate-400 w-48 mx-auto"></div>
              <p className="mt-2 font-bold text-slate-900 underline">
                ({currentTtd.namaBendahara})
              </p>
            </div>
          </div>
        </div>

        {renderPaginationFooter()}
      </div>
    );
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Laporan Iuran Warga
          </h1>
          <p className="text-slate-500 text-sm mt-0.5">
            Kelola laporan iuran warga dengan integrasi reward dan keringanan
            secara transparan
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleDownloadExcel}
            disabled={loading || filteredData.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 disabled:opacity-50 transition-colors text-sm font-semibold shadow-sm cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Download Excel
          </button>
          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={loading || filteredData.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-xl hover:bg-rose-700 disabled:opacity-50 transition-colors text-sm font-semibold shadow-sm cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            Download PDF
          </button>
        </div>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center shadow-sm">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mx-auto mb-3"></div>
          <p className="text-slate-500 font-medium">Memuat data laporan...</p>
        </div>
      ) : (
        <>
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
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
                {[2023, 2024, 2025, 2026].map((year) => (
                  <option key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Kategori
              </label>
              <select
                value={selectedKategori}
                onChange={(e) => {
                  setSelectedKategori(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800"
              >
                <option value="Keseluruhan">Keseluruhan</option>
                {KATEGORI_OPTIONS.map((kat) => (
                  <option key={kat} value={kat}>
                    {kat}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Pelaporan
              </label>
              <select
                value={reportType}
                onChange={(e) => {
                  setReportType(e.target.value);
                  if (e.target.value === "keseluruhan") setSelectedWarga("");
                  setCurrentPage(1);
                }}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800"
              >
                <option value="keseluruhan">Keseluruhan Warga</option>
                <option value="per_warga">Per Warga</option>
              </select>
            </div>

            {reportType === "per_warga" ? (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Nama Warga
                </label>
                <select
                  value={selectedWarga}
                  onChange={(e) => {
                    setSelectedWarga(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm font-medium text-slate-800"
                  required
                >
                  <option value="">Pilih Nama Warga</option>
                  {wargaNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Cari Data
                </label>
                <input
                  type="text"
                  placeholder="Cari nama KK, kategori, alamat, atau keterangan..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm text-slate-800"
                />
              </div>
            )}
          </div>

          {reportType === "per_warga" && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                Cari Data
              </label>
              <input
                type="text"
                placeholder="Cari nama KK, kategori, alamat, atau keterangan..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-sm text-slate-800"
              />
            </div>
          )}

          {reportType === "keseluruhan"
            ? renderKeseluruhanTable()
            : renderPerWargaTable()}
        </>
      )}
    </div>
  );
};

export default IuranWargaPage;