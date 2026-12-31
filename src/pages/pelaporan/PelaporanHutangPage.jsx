"use client";

import { useState, useEffect, useMemo } from "react";
import {
  FileSpreadsheet,
  FileText,
  Search,
  Lock,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import Swal from "sweetalert2";
import { firestoreService } from "../../services/firebase";

const SUB_REKENING_HUTANG = {
  RT: "1.18",
  PKK: "1.19",
};

const formatDateId = (dateString) => {
  if (!dateString) return "-";
  const d = new Date(dateString);
  if (Number.isNaN(d.getTime())) return String(dateString);
  return d.toLocaleDateString("id-ID");
};

const formatCurrencyId = (amount) =>
  new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
  }).format(Number(amount) || 0);

const getPrintTimestamp = () => {
  const now = new Date();
  const date = now.toLocaleDateString("id-ID");
  const time = now.toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
  return { date, time };
};

const PelaporanHutangPage = () => {
  const [hutangData, setHutangData] = useState([]);
  const [laporanKeuanganData, setLaporanKeuanganData] = useState([]);
  const [usersList, setUsersList] = useState([]);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Filter states
  const [selectedClientId, setSelectedClientId] = useState("");
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedPembukuan, setSelectedPembukuan] = useState("PKK"); // default PKK
  const [statusHutang, setStatusHutang] = useState("keseluruhan"); // keseluruhan | lunas | belum_lunas
  const [jenisLaporan, setJenisLaporan] = useState("rekap"); // rekap | jurnal
  const [suratSearchText, setSuratSearchText] = useState("");
  const [selectedSuratId, setSelectedSuratId] = useState("");

  // Table & pagination states
  const [tableSearch, setTableSearch] = useState("");
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [currentPage, setCurrentPage] = useState(1);

  const isClientOrWarga = useMemo(() => {
    const role = String(
      currentUser?.level || currentUser?.role || currentUser?.jabatan || ""
    )
      .trim()
      .toLowerCase();
    return (
      role.includes("client") ||
      role.includes("warga") ||
      role.includes("kk")
    );
  }, [currentUser]);

  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    try {
      setLoading(true);
      const userId = localStorage.getItem("userId") || "1";

      const [hutangRes, laporanRes, usersRes] = await Promise.all([
        firestoreService.getAll("hutang").catch(() => []),
        firestoreService.getAll("laporanKeuangan").catch(() => []),
        firestoreService.getAll("users").catch(() => []),
      ]);

      const usersArr = Array.isArray(usersRes) ? usersRes : [];
      const activeUser =
        usersArr.find((u) => String(u.id) === String(userId)) ||
        usersArr.find(
          (u) => u.level === "superadmin" && u.status === "aktif"
        ) ||
        null;

      setUsersList(usersArr);
      setCurrentUser(activeUser);
      setHutangData(Array.isArray(hutangRes) ? hutangRes : []);
      setLaporanKeuanganData(Array.isArray(laporanRes) ? laporanRes : []);

      const resolvedClientId =
        activeUser?.id_client ||
        activeUser?.client_id ||
        activeUser?.id ||
        "";
      setSelectedClientId(String(resolvedClientId));

      if (activeUser?.jabatan?.toLowerCase().includes("bendahara rt")) {
        setSelectedPembukuan("RT");
      } else if (
        activeUser?.jabatan?.toLowerCase().includes("bendahara pkk")
      ) {
        setSelectedPembukuan("PKK");
      }
    } catch (error) {
      console.error("Error loading pelaporan hutang:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "Gagal memuat data pelaporan hutang pihak ke III.",
      });
    } finally {
      setLoading(false);
    }
  };

  const clientOptions = useMemo(() => {
    const map = new Map();
    (usersList || []).forEach((u) => {
      const cid = String(u.id_client || u.client_id || u.id || "").trim();
      if (!cid) return;
      if (!map.has(cid)) {
        map.set(cid, {
          id: cid,
          label: u.nama_client || u.nama || `Client ${cid}`,
        });
      }
    });
    if (selectedClientId && !map.has(selectedClientId)) {
      map.set(selectedClientId, {
        id: selectedClientId,
        label: currentUser?.nama || `Client ${selectedClientId}`,
      });
    }
    return Array.from(map.values());
  }, [usersList, selectedClientId, currentUser]);

  // Gabungkan surat hutang dari sub-rekening 1.18 (RT) & 1.19 (PKK)
  const suratHutangList = useMemo(() => {
    const targetSubRek = SUB_REKENING_HUTANG[selectedPembukuan] || "1.19";

    const matchesClient = (row) => {
      if (!selectedClientId) return true;
      const rowClient = String(
        row.id_client || row.client_id || row.id_user || ""
      ).trim();
      if (!rowClient) return true; // data RT/PKK tanpa id_client tetap tampil bila belum diisi
      return rowClient === String(selectedClientId).trim();
    };

    const matchesYear = (row) => {
      const yr = new Date(row.tanggal || "").getFullYear();
      return yr === Number(selectedYear);
    };

    const matchesPembukuan = (row) => {
      const p = String(
        row.pembukuan || (row.kategori === "kas_pkk" ? "PKK" : "RT")
      ).toUpperCase();
      const subId = String(row.id_sub_rekening_kegiatan || "").trim();
      return p === selectedPembukuan || subId === targetSubRek;
    };

    const fromHutangCollection = (hutangData || []).filter(
      (h) =>
        h.tipe_transaksi === "surat_hutang" &&
        matchesPembukuan(h) &&
        matchesYear(h) &&
        matchesClient(h)
    );

    const paymentRowsFromHutang = (hutangData || []).filter(
      (h) => h.tipe_transaksi === "pembayaran_hutang"
    );

    const paymentRowsFromLaporan = (laporanKeuanganData || []).filter(
      (l) =>
        String(l.id_sub_rekening_kegiatan || "") === "2.16" ||
        String(l.id_sub_rekening_kegiatan || "") === "2.17" ||
        String(l.uraian || "")
          .toLowerCase()
          .includes("pembayaran surat hutang")
    );

    const normalized = fromHutangCollection.map((surat) => {
      const noSurat = String(surat.no_arsip || surat.id || "").trim();
      const nilaiHutang = Number(surat.nilai_hutang ?? surat.jumlah ?? 0);

      const paymentsFromHutang = paymentRowsFromHutang.filter(
        (p) =>
          (surat.id && p.id_surat_hutang === surat.id) ||
          (noSurat && String(p.no_arsip_surat_hutang || "") === noSurat)
      );

      const payments =
        paymentsFromHutang.length > 0
          ? paymentsFromHutang
          : paymentRowsFromLaporan.filter(
              (p) =>
                (surat.id && p.id_surat_hutang === surat.id) ||
                (noSurat && String(p.no_arsip_surat_hutang || "") === noSurat)
            );

      const historyPembayaran = payments
        .map((p, idx) => ({
          id: p.id || `${noSurat}-pay-${idx}`,
          tanggal: p.tanggal || "",
          no_surat: p.no_arsip || noSurat || "-",
          jumlah: Number(p.jumlah_bayar ?? p.pengeluaran ?? 0),
        }))
        .sort((a, b) => new Date(a.tanggal || 0) - new Date(b.tanggal || 0));

      const totalDibayarkan = historyPembayaran.reduce(
        (sum, p) => sum + (Number(p.jumlah) || 0),
        0
      );
      const effectiveDibayarkan =
        totalDibayarkan > 0
          ? totalDibayarkan
          : Number(surat.total_dibayarkan || 0);
      const sisaHutang = Math.max(0, nilaiHutang - effectiveDibayarkan);
      const isLunas =
        surat.status_lunas === true || (nilaiHutang > 0 && sisaHutang === 0);

      return {
        id: surat.id || noSurat,
        no_surat: noSurat || "-",
        tanggal: surat.tanggal || "",
        nama_pihak_iii:
          surat.sumber_dana || surat.nama_donatur || surat.nama_pihak_iii || "-",
        nilai_hutang: nilaiHutang,
        total_dibayarkan: effectiveDibayarkan,
        sisa_hutang: sisaHutang,
        status_lunas: isLunas,
        pembukuan: selectedPembukuan,
        sub_rekening: targetSubRek,
        history_pembayaran: historyPembayaran,
      };
    });

    // Urutkan A-Z tgl surat hutang terlama ke terbaru
    return normalized.sort(
      (a, b) => new Date(a.tanggal || 0) - new Date(b.tanggal || 0)
    );
  }, [
    hutangData,
    laporanKeuanganData,
    selectedPembukuan,
    selectedYear,
    selectedClientId,
  ]);

  // Filter status hutang untuk Rekap
  const rekapRows = useMemo(() => {
    const q = tableSearch.trim().toLowerCase();
    return suratHutangList.filter((row) => {
      if (statusHutang === "lunas" && !row.status_lunas) return false;
      if (statusHutang === "belum_lunas" && row.status_lunas) return false;

      if (!q) return true;
      return (
        row.no_surat.toLowerCase().includes(q) ||
        row.nama_pihak_iii.toLowerCase().includes(q) ||
        formatDateId(row.tanggal).toLowerCase().includes(q)
      );
    });
  }, [suratHutangList, statusHutang, tableSearch]);

  // Kandidat auto-type untuk filter ID Surat Hutang pada mode Jurnal
  const suratAutoTypeOptions = useMemo(() => {
    const q = suratSearchText.trim().toLowerCase();
    return suratHutangList.filter((row) => {
      if (statusHutang === "lunas" && !row.status_lunas) return false;
      if (statusHutang === "belum_lunas" && row.status_lunas) return false;
      if (!q) return true;
      return (
        row.no_surat.toLowerCase().includes(q) ||
        row.nama_pihak_iii.toLowerCase().includes(q)
      );
    });
  }, [suratHutangList, statusHutang, suratSearchText]);

  const activeSuratJurnal = useMemo(() => {
    if (selectedSuratId) {
      const exact = suratAutoTypeOptions.find(
        (s) => String(s.id) === String(selectedSuratId)
      );
      if (exact) return exact;
    }
    return suratAutoTypeOptions[0] || null;
  }, [suratAutoTypeOptions, selectedSuratId]);

  const jurnalHistoryRows = useMemo(() => {
    if (!activeSuratJurnal) return [];
    const q = tableSearch.trim().toLowerCase();
    return (activeSuratJurnal.history_pembayaran || []).filter((p) => {
      if (!q) return true;
      return (
        String(p.no_surat || "")
          .toLowerCase()
          .includes(q) ||
        formatDateId(p.tanggal).toLowerCase().includes(q)
      );
    });
  }, [activeSuratJurnal, tableSearch]);

  const activeRows =
    jenisLaporan === "jurnal" ? jurnalHistoryRows : rekapRows;

  const totalPages = Math.max(1, Math.ceil(activeRows.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const startIndex = (safePage - 1) * itemsPerPage;
  const paginatedRows = activeRows.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const rtLabel = currentUser?.RT || currentUser?.rt || "-";
  const rwLabel = currentUser?.RW || currentUser?.rw || "-";
  const kelurahanLabel =
    currentUser?.Kelurahan || currentUser?.kelurahan || "-";
  const kabKotaLabel =
    currentUser?.kabupaten_kota || currentUser?.kota || "-";
  const printedByName = currentUser?.nama || "Pengguna";

  const handleExportExcel = () => {
    const { date, time } = getPrintTimestamp();
    const wb = XLSX.utils.book_new();

    if (jenisLaporan === "jurnal") {
      const surat = activeSuratJurnal;
      const totalBayar = (surat?.history_pembayaran || []).reduce(
        (sum, p) => sum + (Number(p.jumlah) || 0),
        0
      );

      const rows = [
        ["JURNAL SURAT HUTANG / PINJAMAN DARI PIHAK KE III"],
        [
          `RT. ${rtLabel} RW ${rwLabel} Kelurahan ${kelurahanLabel} - (${kabKotaLabel})`,
        ],
        [`Tahun Pembukuan : ${selectedYear}`],
        [],
        ["Data Surat Hutang"],
        [
          `Nomor Surat : ${surat?.no_surat || "-"}`,
          `Tanggal ${formatDateId(surat?.tanggal)}`,
          `Nama Pihak Ke III ${surat?.nama_pihak_iii || "-"}`,
          `Nilai : ${formatCurrencyId(surat?.nilai_hutang || 0)}`,
        ],
        [],
        ["History Pembayaran"],
        ["No.", "Tanggal", "No Surat", "Jumlah"],
        ...(surat?.history_pembayaran || []).map((p, idx) => [
          idx + 1,
          formatDateId(p.tanggal),
          p.no_surat || "-",
          Number(p.jumlah) || 0,
        ]),
        ["", "JUMLAH BAYAR", "", totalBayar],
        [],
        [
          `dicetak dari Sistem Informasi RT-Ku (SIRTU) pada ${date} ${time} oleh ${printedByName}`,
        ],
      ];

      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, "Jurnal Hutang");
      XLSX.writeFile(
        wb,
        `Jurnal_Hutang_Pihak_III_${selectedPembukuan}_${selectedYear}.xlsx`
      );
      return;
    }

    const rows = [
      ["REKAP SURAT HUTANG / PINJAMAN DARI PIHAK KE III"],
      [
        `RT. ${rtLabel} RW ${rwLabel} Kelurahan ${kelurahanLabel} - (${kabKotaLabel})`,
      ],
      [`Tahun Pembukuan : ${selectedYear}`],
      [],
      [
        "No",
        "No Surat Hutang",
        "Tgl Surat Hutang",
        "Nama Pihak III",
        "Nilai Hutang",
        "Total Dibayarkan",
        "Sisa Hutang",
      ],
      ...rekapRows.map((r, idx) => [
        idx + 1,
        r.no_surat,
        formatDateId(r.tanggal),
        r.nama_pihak_iii,
        r.nilai_hutang,
        r.total_dibayarkan,
        r.sisa_hutang,
      ]),
      [],
      [
        `dicetak dari Sistem Informasi RT-Ku (SIRTU) pada ${date} ${time} oleh ${printedByName}`,
      ],
    ];

    const ws = XLSX.utils.aoa_to_sheet(rows);
    XLSX.utils.book_append_sheet(wb, ws, "Rekap Hutang");
    XLSX.writeFile(
      wb,
      `Rekap_Hutang_Pihak_III_${selectedPembukuan}_${selectedYear}.xlsx`
    );
  };

  const handleExportPDF = () => {
    const { date, time } = getPrintTimestamp();
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });
    const pageHeight = doc.internal.pageSize.height;

    if (jenisLaporan === "jurnal") {
      const surat = activeSuratJurnal;
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text(
        "JURNAL SURAT HUTANG / PINJAMAN DARI PIHAK KE III",
        105,
        16,
        { align: "center" }
      );
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "normal");
      doc.text(
        `RT. ${rtLabel} RW ${rwLabel} Kelurahan ${kelurahanLabel} - (${kabKotaLabel})`,
        105,
        22,
        { align: "center" }
      );
      doc.text(`Tahun Pembukuan : ${selectedYear}`, 105, 27, {
        align: "center",
      });

      doc.setFont("helvetica", "bold");
      doc.text("Data Surat Hutang.", 14, 37);
      doc.setFont("helvetica", "normal");
      doc.text(
        `Nomor Surat : ${surat?.no_surat || "-"}   Tanggal ${formatDateId(
          surat?.tanggal
        )}   Nama Pihak Ke III ${
          surat?.nama_pihak_iii || "-"
        }   Nilai : ${formatCurrencyId(surat?.nilai_hutang || 0)}`,
        14,
        43
      );

      const history = surat?.history_pembayaran || [];
      const totalBayar = history.reduce(
        (sum, p) => sum + (Number(p.jumlah) || 0),
        0
      );

      autoTable(doc, {
        startY: 50,
        head: [["No.", "Tanggal", "No Surat", "Jumlah"]],
        body: [
          ...history.map((p, idx) => [
            idx + 1,
            formatDateId(p.tanggal),
            p.no_surat || "-",
            formatCurrencyId(p.jumlah),
          ]),
          ["", "JUMLAH BAYAR", "", formatCurrencyId(totalBayar)],
        ],
        styles: { fontSize: 8.5 },
        headStyles: { fillColor: [30, 41, 59] },
      });
    } else {
      doc.setFontSize(12);
      doc.setFont("helvetica", "bold");
      doc.text(
        "REKAP SURAT HUTANG / PINJAMAN DARI PIHAK KE III",
        105,
        16,
        { align: "center" }
      );
      doc.setFontSize(9.5);
      doc.setFont("helvetica", "normal");
      doc.text(
        `RT. ${rtLabel} RW ${rwLabel} Kelurahan ${kelurahanLabel} - (${kabKotaLabel})`,
        105,
        22,
        { align: "center" }
      );
      doc.text(`Tahun Pembukuan : ${selectedYear}`, 105, 27, {
        align: "center",
      });

      autoTable(doc, {
        startY: 34,
        head: [
          [
            "No",
            "No Surat Hutang",
            "Tgl Surat Hutang",
            "Nama Pihak III",
            "Nilai Hutang",
            "Total Dibayarkan",
            "Sisa Hutang",
          ],
        ],
        body: rekapRows.map((r, idx) => [
          idx + 1,
          r.no_surat,
          formatDateId(r.tanggal),
          r.nama_pihak_iii,
          formatCurrencyId(r.nilai_hutang),
          formatCurrencyId(r.total_dibayarkan),
          formatCurrencyId(r.sisa_hutang),
        ]),
        styles: { fontSize: 8 },
        headStyles: { fillColor: [30, 41, 59] },
      });
    }

    doc.setFontSize(8);
    doc.setTextColor(90);
    doc.text(
      `dicetak dari Sistem Informasi RT-Ku (SIRTU) pada ${date} ${time} oleh ${printedByName}`,
      14,
      pageHeight - 10
    );

    const blobUrl = URL.createObjectURL(doc.output("blob"));
    window.open(blobUrl, "_blank");
  };

  const totalJurnalBayar = useMemo(
    () =>
      (activeSuratJurnal?.history_pembayaran || []).reduce(
        (sum, p) => sum + (Number(p.jumlah) || 0),
        0
      ),
    [activeSuratJurnal]
  );

  const { date: printDate, time: printTime } = getPrintTimestamp();

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header & Tombol Export */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            Pelaporan Hutang Pihak Ke III
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Sub Rekening Terkunci:{" "}
            <span className="font-semibold text-slate-700">
              1.18 (RT) / 1.19 (PKK)
            </span>{" "}
            — Surat Hutang / Pinjaman Dari Pihak Ke III
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 text-sm font-semibold cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Excel
          </button>
          <button
            type="button"
            onClick={handleExportPDF}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-rose-600 text-white rounded-xl hover:bg-rose-700 text-sm font-semibold cursor-pointer"
          >
            <FileText className="w-4 h-4" />
            PDF
          </button>
        </div>
      </div>

      {/* Filter */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {/* id_client */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
              ID Client {isClientOrWarga && <Lock className="inline w-3 h-3 ml-1" />}
            </label>
            <select
              value={selectedClientId}
              disabled={isClientOrWarga}
              onChange={(e) => {
                setSelectedClientId(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm disabled:bg-slate-100 disabled:text-slate-600"
            >
              {!isClientOrWarga && <option value="">Semua Client</option>}
              {clientOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.id} - {c.label}
                </option>
              ))}
            </select>
          </div>

          {/* Tahun Buku */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
              Tahun Buku
            </label>
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(Number(e.target.value));
                setSelectedSuratId("");
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            >
              {[2023, 2024, 2025, 2026, 2027].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>

          {/* Pembukuan (default PKK) */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
              Pembukuan
            </label>
            <select
              value={selectedPembukuan}
              onChange={(e) => {
                setSelectedPembukuan(e.target.value);
                setSelectedSuratId("");
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            >
              <option value="PKK">PKK (Kas PKK)</option>
              <option value="RT">RT (Kas RT)</option>
            </select>
          </div>

          {/* Status Hutang */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
              Status Hutang
            </label>
            <select
              value={statusHutang}
              onChange={(e) => {
                setStatusHutang(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            >
              <option value="keseluruhan">Keseluruhan</option>
              <option value="lunas">Lunas</option>
              <option value="belum_lunas">Belum Lunas</option>
            </select>
          </div>

          {/* Jenis Laporan */}
          <div>
            <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
              Jenis Laporan
            </label>
            <select
              value={jenisLaporan}
              onChange={(e) => {
                setJenisLaporan(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
            >
              <option value="rekap">Rekap</option>
              <option value="jurnal">Jurnal</option>
            </select>
          </div>
        </div>

        {/* Auto-type ID Surat Hutang (hanya saat jenis laporan = jurnal) */}
        {jenisLaporan === "jurnal" && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
                Auto-Type ID Surat Hutang / Nama Pihak Ke III
              </label>
              <input
                type="text"
                list="surat-hutang-options"
                value={suratSearchText}
                onChange={(e) => {
                  const val = e.target.value;
                  setSuratSearchText(val);
                  const matched = suratHutangList.find(
                    (s) =>
                      `${s.no_surat} - ${s.nama_pihak_iii}` === val ||
                      s.no_surat === val
                  );
                  setSelectedSuratId(matched ? matched.id : "");
                  setCurrentPage(1);
                }}
                placeholder="Ketik ID surat atau nama pihak ke III..."
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              />
              <datalist id="surat-hutang-options">
                {suratAutoTypeOptions.map((s) => (
                  <option
                    key={s.id}
                    value={`${s.no_surat} - ${s.nama_pihak_iii}`}
                  />
                ))}
              </datalist>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-slate-600 mb-1.5">
                Pilih Surat Hutang
              </label>
              <select
                value={activeSuratJurnal?.id || ""}
                onChange={(e) => {
                  setSelectedSuratId(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-xl text-sm"
              >
                {suratAutoTypeOptions.length === 0 ? (
                  <option value="">Tidak ada surat hutang</option>
                ) : (
                  suratAutoTypeOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.no_surat} — {s.nama_pihak_iii}
                    </option>
                  ))
                )}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Dokumen Laporan & Tabel */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="p-6 border-b border-slate-200 text-center space-y-1">
          <p className="text-xs font-semibold text-slate-400">
            Output : {jenisLaporan === "jurnal" ? "Jurnal" : "Rekap"}
          </p>
          <h2 className="text-lg font-extrabold text-slate-900">
            {jenisLaporan === "jurnal"
              ? "JURNAL SURAT HUTANG / PINJAMAN DARI PIHAK KE III"
              : "REKAP SURAT HUTANG / PINJAMAN DARI PIHAK KE III"}
          </h2>
          <p className="text-sm text-slate-600">
            RT. {rtLabel} RW {rwLabel} Kelurahan {kelurahanLabel} - (
            {kabKotaLabel})
          </p>
          <p className="text-sm font-semibold text-slate-800">
            Tahun Pembukuan : {selectedYear}
          </p>
        </div>

        {/* Info Data Surat Hutang pada mode Jurnal */}
        {jenisLaporan === "jurnal" && (
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 text-sm">
            <p className="font-bold text-slate-800 mb-1">Data Surat Hutang.</p>
            {activeSuratJurnal ? (
              <div className="flex flex-wrap gap-x-6 gap-y-1 text-slate-700">
                <span>
                  Nomor Surat : <strong>{activeSuratJurnal.no_surat}</strong>
                </span>
                <span>
                  Tanggal{" "}
                  <strong>{formatDateId(activeSuratJurnal.tanggal)}</strong>
                </span>
                <span>
                  Nama Pihak Ke III{" "}
                  <strong>{activeSuratJurnal.nama_pihak_iii}</strong>
                </span>
                <span>
                  Nilai :{" "}
                  <strong>
                    {formatCurrencyId(activeSuratJurnal.nilai_hutang)}
                  </strong>
                </span>
              </div>
            ) : (
              <p className="text-slate-500">
                Belum ada surat hutang yang sesuai dengan filter.
              </p>
            )}
          </div>
        )}

        {/* Pencarian Tabel */}
        <div className="px-6 py-3.5 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
            {jenisLaporan === "jurnal"
              ? "History Pembayaran"
              : "Daftar Rekap Surat Hutang"}
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={tableSearch}
              onChange={(e) => {
                setTableSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari no surat, tanggal, pihak III..."
              className="w-full pl-9 pr-3 py-1.5 border border-slate-300 rounded-xl text-sm"
            />
          </div>
        </div>

        {/* Tabel */}
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Memuat data...
            </div>
          ) : jenisLaporan === "jurnal" ? (
            <table className="min-w-full text-sm border-collapse">
              <thead className="bg-slate-900 text-white text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left border-r border-slate-700">
                    No.
                  </th>
                  <th className="px-4 py-3 text-left border-r border-slate-700">
                    Tanggal
                  </th>
                  <th className="px-4 py-3 text-left border-r border-slate-700">
                    No Surat
                  </th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      Tidak ada history pembayaran.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((p, idx) => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 border-r border-slate-200">
                        {startIndex + idx + 1}
                      </td>
                      <td className="px-4 py-2.5 border-r border-slate-200">
                        {formatDateId(p.tanggal)}
                      </td>
                      <td className="px-4 py-2.5 border-r border-slate-200 font-mono">
                        {p.no_surat}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold">
                        {formatCurrencyId(p.jumlah)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot className="bg-slate-100 font-bold text-slate-900">
                <tr>
                  <td colSpan={3} className="px-4 py-3 text-center">
                    JUMLAH BAYAR
                  </td>
                  <td className="px-4 py-3 text-right text-emerald-700">
                    {formatCurrencyId(totalJurnalBayar)}
                  </td>
                </tr>
              </tfoot>
            </table>
          ) : (
            <table className="min-w-full text-sm border-collapse">
              <thead className="bg-slate-900 text-white text-xs uppercase">
                <tr>
                  <th className="px-4 py-3 text-left border-r border-slate-700">
                    No
                  </th>
                  <th className="px-4 py-3 text-left border-r border-slate-700">
                    No Surat Hutang
                  </th>
                  <th className="px-4 py-3 text-left border-r border-slate-700">
                    Tgl Surat Hutang
                  </th>
                  <th className="px-4 py-3 text-left border-r border-slate-700">
                    Nama Pihak III
                  </th>
                  <th className="px-4 py-3 text-right border-r border-slate-700">
                    Nilai Hutang
                  </th>
                  <th className="px-4 py-3 text-right border-r border-slate-700">
                    Total Dibayarkan
                  </th>
                  <th className="px-4 py-3 text-right">Sisa Hutang</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-slate-700">
                {paginatedRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-4 py-8 text-center text-slate-400"
                    >
                      Tidak ada data surat hutang.
                    </td>
                  </tr>
                ) : (
                  paginatedRows.map((row, idx) => (
                    <tr key={row.id} className="hover:bg-slate-50">
                      <td className="px-4 py-2.5 border-r border-slate-200">
                        {startIndex + idx + 1}
                      </td>
                      <td className="px-4 py-2.5 border-r border-slate-200 font-mono font-semibold">
                        {row.no_surat}
                      </td>
                      <td className="px-4 py-2.5 border-r border-slate-200">
                        {formatDateId(row.tanggal)}
                      </td>
                      <td className="px-4 py-2.5 border-r border-slate-200">
                        {row.nama_pihak_iii}
                      </td>
                      <td className="px-4 py-2.5 border-r border-slate-200 text-right">
                        {formatCurrencyId(row.nilai_hutang)}
                      </td>
                      <td className="px-4 py-2.5 border-r border-slate-200 text-right text-blue-700">
                        {formatCurrencyId(row.total_dibayarkan)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-bold text-rose-600">
                        {formatCurrencyId(row.sisa_hutang)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination & View Data */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center gap-3 text-sm text-slate-600">
          <div className="flex items-center gap-2">
            <span>View:</span>
            <select
              value={itemsPerPage}
              onChange={(e) => {
                setItemsPerPage(Number(e.target.value));
                setCurrentPage(1);
              }}
              className="px-2.5 py-1 bg-white border border-slate-300 rounded-lg text-sm"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span className="text-xs text-slate-500">
              Menampilkan{" "}
              {activeRows.length > 0 ? startIndex + 1 : 0} -{" "}
              {Math.min(startIndex + itemsPerPage, activeRows.length)} dari{" "}
              {activeRows.length} data
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
              Prev
            </button>
            <span className="text-xs font-semibold text-slate-800 px-2">
              {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Footer Cetakan */}
        <div className="px-6 py-3 bg-white border-t border-slate-200 text-xs italic text-slate-500">
          dicetak dari Sistem Informasi RT-Ku (SIRTU) pada {printDate}{" "}
          {printTime} oleh {printedByName}
        </div>
      </div>
    </div>
  );
};

export default PelaporanHutangPage;