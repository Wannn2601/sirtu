"use client";

import React, { useState, useEffect, useMemo } from "react";
import { firestoreService } from "../../services/firebase";
import Swal from "sweetalert2";
import {
  Send,
  Users,
  User,
  X,
  Search,
  MessageSquare,
  CheckCircle2,
  Filter,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

const FONNTE_TOKEN = "LJTNJ3gWQKY8k9E8ZiLB";
const MAX_CHARS = 200;
const PAGE_SIZE_OPTIONS = [10, 20, 25, 50];

// Key unik stabil berdasarkan data KK (tidak bergantung pada index filter/halaman)
const getKkKey = (kk) => {
  if (kk?.id !== undefined && kk?.id !== null && String(kk.id).trim() !== "") {
    return `id:${String(kk.id).trim()}`;
  }
  if (
    kk?.id_kk !== undefined &&
    kk?.id_kk !== null &&
    String(kk.id_kk).trim() !== ""
  ) {
    return `id_kk:${String(kk.id_kk).trim()}`;
  }
  if (
    kk?.nomor_kk !== undefined &&
    kk?.nomor_kk !== null &&
    String(kk.nomor_kk).trim() !== ""
  ) {
    return `nomor_kk:${String(kk.nomor_kk).trim()}`;
  }
  return `fallback:${String(kk?.nama_kepala_keluarga || "").trim()}-${String(
    kk?.blok_hunian || ""
  ).trim()}-${String(kk?.no_rumah || "").trim()}`;
};

const sortByBlokAndNoRumah = (a, b) => {
  const blokA = String(a?.blok_hunian || "").trim();
  const blokB = String(b?.blok_hunian || "").trim();
  const blokCompare = blokA.localeCompare(blokB, "id", {
    numeric: true,
    sensitivity: "base",
  });
  if (blokCompare !== 0) return blokCompare;

  const noA = String(a?.no_rumah || "").trim();
  const noB = String(b?.no_rumah || "").trim();
  const noCompare = noA.localeCompare(noB, "id", {
    numeric: true,
    sensitivity: "base",
  });
  if (noCompare !== 0) return noCompare;

  return String(a?.nama_kepala_keluarga || "").localeCompare(
    String(b?.nama_kepala_keluarga || ""),
    "id",
    { sensitivity: "base" }
  );
};

const PaginationBar = ({
  totalItems,
  pageSize,
  currentPage,
  onPageSizeChange,
  onPageChange,
  label = "data",
}) => {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const startIdx = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endIdx = Math.min(totalItems, safePage * pageSize);

  return (
    <div className="px-5 py-3.5 bg-slate-50/70 border-t border-slate-200/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-xs text-slate-600">
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-slate-500">
          Menampilkan{" "}
          <strong className="font-semibold text-slate-800">{startIdx}</strong>–
          <strong className="font-semibold text-slate-800">{endIdx}</strong> dari{" "}
          <strong className="font-semibold text-slate-800">{totalItems}</strong>{" "}
          {label}
        </span>

        <div className="flex items-center gap-1.5">
          <label htmlFor={`view-data-${label}`} className="text-slate-500">
            View data:
          </label>
          <select
            id={`view-data-${label}`}
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="px-2.5 py-1 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-500 cursor-pointer"
          >
            {PAGE_SIZE_OPTIONS.map((size) => (
              <option key={size} value={size}>
                {size}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex items-center justify-between sm:justify-end gap-2">
        <span className="text-slate-500 mr-1">
          Hal <strong className="text-slate-800">{safePage}</strong> /{" "}
          {totalPages}
        </span>

        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
          disabled={safePage <= 1 || totalItems === 0}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none transition"
        >
          <ChevronLeft size={14} />
          Prev
        </button>

        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
          disabled={safePage >= totalPages || totalItems === 0}
          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-700 font-medium hover:bg-slate-100 disabled:opacity-40 disabled:pointer-events-none transition"
        >
          Next
          <ChevronRight size={14} />
        </button>
      </div>
    </div>
  );
};

const KirimBerita = () => {
  const [kkList, setKkList] = useState([]);
  const [beritaList, setBeritaList] = useState([]);
  const [userData, setUserData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Filter Wilayah
  const [filterRt, setFilterRt] = useState("");
  const [filterRw, setFilterRw] = useState("");
  const [filterKelurahan, setFilterKelurahan] = useState("");
  const [filterKotaKab, setFilterKotaKab] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  // Checklist pilihan warga (persisten lintas search)
  const [selectedKkKeys, setSelectedKkKeys] = useState([]);

  // Pagination Tabel Warga KK
  const [kkPageSize, setKkPageSize] = useState(10);
  const [kkCurrentPage, setKkCurrentPage] = useState(1);

  // Pagination Tabel Riwayat Berita
  const [beritaPageSize, setBeritaPageSize] = useState(10);
  const [beritaCurrentPage, setBeritaCurrentPage] = useState(1);

  // State Modal & Step Konfirmasi
  // step: "closed" | "form" | "confirm"
  const [modalStep, setModalStep] = useState("closed");
  const [modeKirim, setModeKirim] = useState("individu"); // "individu" | "siaran"
  const [selectedKkId, setSelectedKkId] = useState("");
  const [pesan, setPesan] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const userId = localStorage.getItem("userId") || "1";
      const [usersData, kkDataRes, beritaRes] = await Promise.all([
        firestoreService.getAll("users"),
        firestoreService.getAll("kkData"),
        firestoreService.getAll("Berita").catch(() => []),
      ]);

      const currentUser =
        usersData.find((u) => u.id?.toString() === userId) ||
        usersData.find((u) => u.level === "superadmin" && u.status === "aktif");

      setUserData(currentUser || null);
      setKkList(Array.isArray(kkDataRes) ? kkDataRes : []);
      setBeritaList(Array.isArray(beritaRes) ? beritaRes : []);
    } catch (error) {
      console.error("Error loading data:", error);
      Swal.fire({
        icon: "error",
        title: "Gagal Memuat Data",
        text: "Terjadi kesalahan saat mengambil data KK / Berita dari Firebase.",
      });
    } finally {
      setLoading(false);
    }
  };

  // Hanya reset nomor halaman saat filter/pencarian berubah; JANGAN hapus selectedKkKeys
  useEffect(() => {
    setKkCurrentPage(1);
  }, [
    filterRt,
    filterRw,
    filterKelurahan,
    filterKotaKab,
    searchTerm,
    kkPageSize,
  ]);

  useEffect(() => {
    setBeritaCurrentPage(1);
  }, [beritaPageSize]);

  // Opsi unik untuk dropdown filter wilayah
  const wilayahOptions = useMemo(() => {
    const rtSet = new Set();
    const rwSet = new Set();
    const kelSet = new Set();
    const kotaSet = new Set();

    kkList.forEach((item) => {
      if (item.rt) rtSet.add(String(item.rt).trim());
      if (item.rw) rwSet.add(String(item.rw).trim());
      if (item.kelurahan) kelSet.add(String(item.kelurahan).trim());
      if (item.kabupaten_kota) kotaSet.add(String(item.kabupaten_kota).trim());
    });

    return {
      rts: Array.from(rtSet).sort((a, b) =>
        a.localeCompare(b, "id", { numeric: true })
      ),
      rws: Array.from(rwSet).sort((a, b) =>
        a.localeCompare(b, "id", { numeric: true })
      ),
      kelurahans: Array.from(kelSet).sort((a, b) =>
        a.localeCompare(b, "id", { sensitivity: "base" })
      ),
      kotaKabs: Array.from(kotaSet).sort((a, b) =>
        a.localeCompare(b, "id", { sensitivity: "base" })
      ),
    };
  }, [kkList]);

  // Data KK terfilter dan diurutkan A-Z by blok_hunian dan no_rumah
  const filteredKkList = useMemo(() => {
    return kkList
      .filter((item) => {
        const matchRt = !filterRt || String(item.rt || "").trim() === filterRt;
        const matchRw = !filterRw || String(item.rw || "").trim() === filterRw;
        const matchKel =
          !filterKelurahan ||
          String(item.kelurahan || "").trim().toLowerCase() ===
            filterKelurahan.toLowerCase();
        const matchKota =
          !filterKotaKab ||
          String(item.kabupaten_kota || "").trim().toLowerCase() ===
            filterKotaKab.toLowerCase();

        const q = searchTerm.trim().toLowerCase();
        const matchSearch =
          !q ||
          String(item.nama_kepala_keluarga || "")
            .toLowerCase()
            .includes(q) ||
          String(item.no_hp || "")
            .toLowerCase()
            .includes(q) ||
          String(item.nomor_kk || "")
            .toLowerCase()
            .includes(q) ||
          String(item.blok_hunian || "")
            .toLowerCase()
            .includes(q) ||
          String(item.no_rumah || "")
            .toLowerCase()
            .includes(q) ||
          String(item.alamat || "")
            .toLowerCase()
            .includes(q);

        return matchRt && matchRw && matchKel && matchKota && matchSearch;
      })
      .sort(sortByBlokAndNoRumah);
  }, [kkList, filterRt, filterRw, filterKelurahan, filterKotaKab, searchTerm]);

  // Judul dinamis Daftar Kepala Keluarga sesuai filter
  const daftarKkTitle = useMemo(() => {
    const rtLabel = filterRt ? filterRt : "Semua";
    const rwLabel = filterRw ? filterRw : "Semua";
    const kelLabel = filterKelurahan ? filterKelurahan : "Semua";
    return `Daftar Kepala Keluarga RT ${rtLabel} RW ${rwLabel} Kelurahan ${kelLabel}`;
  }, [filterRt, filterRw, filterKelurahan]);

  const paginatedKkList = useMemo(() => {
    const start = (kkCurrentPage - 1) * kkPageSize;
    return filteredKkList.slice(start, start + kkPageSize);
  }, [filteredKkList, kkCurrentPage, kkPageSize]);

  const sortedBeritaList = useMemo(() => {
    return [...beritaList].sort((a, b) => sortByBlokAndNoRumah(a, b));
  }, [beritaList]);

  const paginatedBeritaList = useMemo(() => {
    const start = (beritaCurrentPage - 1) * beritaPageSize;
    return sortedBeritaList.slice(start, start + beritaPageSize);
  }, [sortedBeritaList, beritaCurrentPage, beritaPageSize]);

  // Ambil seluruh warga yang di-checklist dari master kkList (tidak hilang saat search)
  const checkedWargaList = useMemo(() => {
    const selectedSet = new Set(selectedKkKeys);
    return kkList
      .filter((kk) => selectedSet.has(getKkKey(kk)))
      .sort(sortByBlokAndNoRumah);
  }, [kkList, selectedKkKeys]);

  // Status checkbox header: apakah semua baris pada hasil filter saat ini sudah tercentang
  const isAllFilteredSelected = useMemo(() => {
    if (filteredKkList.length === 0) return false;
    const selectedSet = new Set(selectedKkKeys);
    return filteredKkList.every((kk) => selectedSet.has(getKkKey(kk)));
  }, [filteredKkList, selectedKkKeys]);

  const selectedWarga = useMemo(() => {
    if (checkedWargaList.length === 1) {
      return checkedWargaList[0];
    }
    return (
      checkedWargaList.find((item) => getKkKey(item) === selectedKkId) ||
      checkedWargaList[0] ||
      null
    );
  }, [checkedWargaList, selectedKkId]);

  const handleToggleSelectRow = (key) => {
    setSelectedKkKeys((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
    );
  };

  // Toggle pilih semua khusus item yang sedang tampil di filter tanpa menghapus centang di luar filter
  const handleToggleSelectAll = () => {
    const filteredKeys = filteredKkList.map((kk) => getKkKey(kk));
    if (isAllFilteredSelected) {
      const filteredSet = new Set(filteredKeys);
      setSelectedKkKeys((prev) => prev.filter((k) => !filteredSet.has(k)));
    } else {
      setSelectedKkKeys((prev) => Array.from(new Set([...prev, ...filteredKeys])));
    }
  };

  const formatPhoneForFonnte = (rawPhone) => {
    if (!rawPhone) return "";
    let cleaned = String(rawPhone).trim().replace(/\D/g, "");
    if (cleaned.startsWith("0")) {
      cleaned = "62" + cleaned.slice(1);
    } else if (!cleaned.startsWith("62")) {
      cleaned = "62" + cleaned;
    }
    return cleaned;
  };

  const buildFormattedMessage = (targetMode, wargaObj, isiPesan) => {
    const cleanPesan = isiPesan.trim();
    const rtVal = wargaObj?.rt || filterRt || "-";
    const rwVal = wargaObj?.rw || filterRw || "-";
    const kelVal = wargaObj?.kelurahan || filterKelurahan || "-";
    const kotaVal = wargaObj?.kabupaten_kota || filterKotaKab || "-";

    if (targetMode === "individu") {
      const namaWarga = wargaObj?.nama_kepala_keluarga || "-";
      return `Yth. Bapak/Ibu/Sdr/i ${namaWarga}\n${cleanPesan}\n\nTtd\nKetua RT${rtVal} RW${rwVal} Kelurahan${kelVal} ${kotaVal}`;
    }

    return `Yth. Bapak/Ibu/Sdr/i warga RT${rtVal} RW${rwVal}\nKelurahan${kelVal} ${kotaVal}\n\n${cleanPesan}\n\nTtd\nKetua RT`;
  };

  const sendWhatsappFonnte = async (phone, messageText) => {
    const target = formatPhoneForFonnte(phone);
    if (!target) {
      return { success: false, reason: "Nomor HP tidak valid" };
    }

    try {
      const response = await fetch("https://api.fonnte.com/send", {
        method: "POST",
        headers: {
          Authorization: FONNTE_TOKEN,
        },
        body: new URLSearchParams({
          target,
          message: messageText,
        }),
      });
      const result = await response.json();
      return {
        success: Boolean(result?.status),
        reason: result?.reason || "",
        raw: result,
      };
    } catch (error) {
      console.error("Fonnte send error:", error);
      return { success: false, reason: error.message };
    }
  };

  const handleOpenBuatPesan = () => {
    if (checkedWargaList.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Belum Ada Data Dipilih",
        text: "Silakan centang minimal satu warga terlebih dahulu.",
      });
      return;
    }

    // 1 data dicentang = Individu; lebih dari 1 data dicentang = Siaran
    if (checkedWargaList.length === 1) {
      setModeKirim("individu");
      setSelectedKkId(getKkKey(checkedWargaList[0]));
    } else {
      setModeKirim("siaran");
      setSelectedKkId("");
    }

    setPesan("");
    setModalStep("form");
  };

  const handleCloseModal = () => {
    if (sending) return;
    setModalStep("closed");
    setPesan("");
  };

  const handleProceedToConfirm = (e) => {
    e.preventDefault();

    const trimmedPesan = pesan.trim();
    if (!trimmedPesan) {
      Swal.fire({
        icon: "warning",
        title: "Pesan Kosong",
        text: "Silakan isi pesan terlebih dahulu.",
      });
      return;
    }

    if (trimmedPesan.length > MAX_CHARS) {
      Swal.fire({
        icon: "warning",
        title: "Melebihi Batas Karakter",
        text: `Pesan maksimal ${MAX_CHARS} karakter.`,
      });
      return;
    }

    const targets =
      checkedWargaList.length > 0
        ? checkedWargaList
        : selectedWarga
        ? [selectedWarga]
        : [];

    if (targets.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Pilih Warga",
        text: "Silakan centang warga tujuan terlebih dahulu.",
      });
      return;
    }

    const validTargets = targets.filter((w) =>
      Boolean(formatPhoneForFonnte(w.no_hp))
    );

    if (validTargets.length === 0) {
      Swal.fire({
        icon: "error",
        title: "No. WA Tidak Tersedia",
        text: "Warga yang dipilih belum memiliki nomor HP yang valid.",
      });
      return;
    }

    setModalStep("confirm");
  };

  const handleExecuteSend = async () => {
    const trimmedPesan = pesan.trim();
    setSending(true);

    try {
      const validTargets = (
        checkedWargaList.length > 0
          ? checkedWargaList
          : selectedWarga
          ? [selectedWarga]
          : []
      ).filter((w) => Boolean(formatPhoneForFonnte(w.no_hp)));

      if (modeKirim === "individu") {
        let suksesCount = 0;
        let gagalCount = 0;

        for (const warga of validTargets) {
          const formattedText = buildFormattedMessage(
            "individu",
            warga,
            trimmedPesan
          );
          const waRes = await sendWhatsappFonnte(warga.no_hp, formattedText);

          if (waRes.success) {
            suksesCount += 1;
          } else {
            gagalCount += 1;
          }

          const beritaPayload = {
            tipe_pengiriman: "individu",
            nama_warga: warga.nama_kepala_keluarga || "",
            no_hp: warga.no_hp || "",
            id_kk: warga.id_kk || warga.id || "",
            nomor_kk: warga.nomor_kk || "",
            rt: warga.rt || filterRt || "",
            rw: warga.rw || filterRw || "",
            kelurahan: warga.kelurahan || filterKelurahan || "",
            kabupaten_kota: warga.kabupaten_kota || filterKotaKab || "",
            blok_hunian: warga.blok_hunian || "",
            no_rumah: warga.no_rumah || "",
            pesan_input: trimmedPesan,
            pesan_terkirim: formattedText,
            status_wa: waRes.success ? "terkirim" : "gagal",
            keterangan_wa: waRes.reason || "",
            dikirim_oleh: userData?.nama || "Admin RT",
            createdAt: new Date().toISOString(),
          };

          await firestoreService.add("Berita", beritaPayload);
        }

        await Swal.fire({
          icon: suksesCount > 0 ? "success" : "warning",
          title:
            gagalCount === 0 ? "Pesan Terkirim!" : "Selesai dengan Catatan",
          text:
            validTargets.length === 1
              ? waStatusTextSingle(suksesCount, validTargets[0])
              : `Pesan individu terkirim ke ${suksesCount} dari ${validTargets.length} warga terpilih${
                  gagalCount > 0 ? ` (${gagalCount} gagal)` : ""
                } dan dicatat ke Berita.`,
        });
      } else {
        let suksesCount = 0;
        let gagalCount = 0;
        const detailPengiriman = [];

        for (const warga of validTargets) {
          const formattedText = buildFormattedMessage(
            "siaran",
            warga,
            trimmedPesan
          );
          const res = await sendWhatsappFonnte(warga.no_hp, formattedText);
          if (res.success) {
            suksesCount += 1;
          } else {
            gagalCount += 1;
          }
          detailPengiriman.push({
            nama_warga: warga.nama_kepala_keluarga || "",
            no_hp: warga.no_hp || "",
            status: res.success ? "terkirim" : "gagal",
            reason: res.reason || "",
          });
        }

        const sampleWarga = validTargets[0] || {};
        const sampleMessage = buildFormattedMessage(
          "siaran",
          sampleWarga,
          trimmedPesan
        );

        const beritaPayload = {
          tipe_pengiriman: "siaran",
          nama_warga:
            validTargets.length === kkList.length
              ? "Seluruh Warga"
              : `${validTargets.length} Warga Terpilih`,
          no_hp: validTargets.map((r) => r.no_hp).join(", "),
          total_penerima: validTargets.length,
          sukses_count: suksesCount,
          gagal_count: gagalCount,
          detail_penerima: detailPengiriman,
          rt: filterRt || sampleWarga.rt || "Semua",
          rw: filterRw || sampleWarga.rw || "Semua",
          kelurahan: filterKelurahan || sampleWarga.kelurahan || "Semua",
          kabupaten_kota: filterKotaKab || sampleWarga.kabupaten_kota || "Semua",
          blok_hunian: sampleWarga.blok_hunian || "",
          no_rumah: sampleWarga.no_rumah || "",
          pesan_input: trimmedPesan,
          pesan_terkirim: sampleMessage,
          status_wa:
            gagalCount === 0
              ? "terkirim"
              : suksesCount > 0
              ? "sebagian_terkirim"
              : "gagal",
          dikirim_oleh: userData?.nama || "Admin RT",
          createdAt: new Date().toISOString(),
        };

        await firestoreService.add("Berita", beritaPayload);

        await Swal.fire({
          icon: suksesCount > 0 ? "success" : "warning",
          title: "Siaran Selesai Diproses",
          text: `Berhasil terkirim ke ${suksesCount} dari ${validTargets.length} warga terpilih${
            gagalCount > 0 ? ` (${gagalCount} gagal)` : ""
          }. Data telah disimpan ke tabel Berita.`,
        });
      }

      setModalStep("closed");
      setPesan("");
      setSelectedKkKeys([]);
      await loadData();
    } catch (error) {
      console.error("Error executing send:", error);
      Swal.fire({
        icon: "error",
        title: "Gagal Mengirim",
        text: "Terjadi kesalahan saat mengirim pesan atau menyimpan data Berita.",
      });
    } finally {
      setSending(false);
    }
  };

  const waStatusTextSingle = (suksesCount, warga) =>
    suksesCount > 0
      ? `Pesan WA berhasil dikirim ke ${warga.nama_kepala_keluarga} (${warga.no_hp}) dan dicatat ke Berita.`
      : `Data tersimpan ke Berita, namun pengiriman WA ke ${warga.nama_kepala_keluarga} gagal.`;

  const resetFilters = () => {
    setFilterRt("");
    setFilterRw("");
    setFilterKelurahan("");
    setFilterKotaKab("");
    setSearchTerm("");
    setSelectedKkKeys([]);
  };

  const previewMessage = useMemo(() => {
    return buildFormattedMessage(modeKirim, selectedWarga, pesan);
  }, [
    modeKirim,
    selectedWarga,
    pesan,
    filterRt,
    filterRw,
    filterKelurahan,
    filterKotaKab,
  ]);

  const validCheckedCount = useMemo(() => {
    return checkedWargaList.filter((w) => Boolean(formatPhoneForFonnte(w.no_hp)))
      .length;
  }, [checkedWargaList]);

  const validSiaranCount = useMemo(() => {
    return filteredKkList.filter((w) => Boolean(formatPhoneForFonnte(w.no_hp)))
      .length;
  }, [filteredKkList]);

  const hasCheckedWarga = checkedWargaList.length > 0;

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-6 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center shrink-0 mt-0.5">
            <MessageSquare size={22} />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl md:text-2xl font-bold tracking-tight text-slate-900">
                Kirim Berita Warga
              </h1>
              <span className="px-2.5 py-0.5 text-[11px] font-semibold rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                WhatsApp Gateway
              </span>
            </div>
            <p className="text-sm text-slate-500 mt-1">
              Kirim pengumuman individu maupun siaran ke warga berdasarkan data
              KK dan catat riwayat ke koleksi Berita.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleOpenBuatPesan}
          disabled={!hasCheckedWarga}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:scale-[0.99] disabled:opacity-45 disabled:pointer-events-none text-white text-sm font-semibold shadow-sm shadow-indigo-600/20 transition cursor-pointer shrink-0"
        >
          <Send size={16} />
          Buat Pesan {hasCheckedWarga ? `(${checkedWargaList.length})` : ""}
        </button>
      </div>

      {/* Ringkasan Metrik */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total KK Terfilter
          </p>
          <p className="text-2xl font-bold text-slate-900 mt-1.5">
            {filteredKkList.length}{" "}
            <span className="text-sm font-normal text-slate-500">KK</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            No. WA Valid (Siap Siaran)
          </p>
          <p className="text-2xl font-bold text-emerald-600 mt-1.5">
            {validSiaranCount}{" "}
            <span className="text-sm font-normal text-slate-500">Nomor</span>
          </p>
        </div>

        <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Riwayat Berita Tersimpan
          </p>
          <p className="text-2xl font-bold text-indigo-600 mt-1.5">
            {beritaList.length}{" "}
            <span className="text-sm font-normal text-slate-500">Pesan</span>
          </p>
        </div>
      </div>

      {/* Filter Wilayah & Pencarian */}
      <div className="bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-slate-800 font-semibold text-sm">
            <Filter size={16} className="text-indigo-600" />
            <span>Filter Wilayah Warga</span>
          </div>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-600 transition cursor-pointer"
          >
            <RotateCcw size={13} />
            Reset Filter
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              RT
            </label>
            <select
              value={filterRt}
              onChange={(e) => setFilterRt(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
            >
              <option value="">Semua RT</option>
              {wilayahOptions.rts.map((rt) => (
                <option key={rt} value={rt}>
                  RT {rt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              RW
            </label>
            <select
              value={filterRw}
              onChange={(e) => setFilterRw(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
            >
              <option value="">Semua RW</option>
              {wilayahOptions.rws.map((rw) => (
                <option key={rw} value={rw}>
                  RW {rw}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Kelurahan
            </label>
            <select
              value={filterKelurahan}
              onChange={(e) => setFilterKelurahan(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
            >
              <option value="">Semua Kelurahan</option>
              {wilayahOptions.kelurahans.map((kel) => (
                <option key={kel} value={kel}>
                  {kel}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">
              Kota/Kab
            </label>
            <select
              value={filterKotaKab}
              onChange={(e) => setFilterKotaKab(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
            >
              <option value="">Semua Kota/Kab</option>
              {wilayahOptions.kotaKabs.map((kota) => (
                <option key={kota} value={kota}>
                  {kota}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="relative">
          <Search
            size={17}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari nama kepala keluarga, no. WA, nomor KK, blok, no. rumah, atau alamat..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
          />
        </div>
      </div>

      {/* Tabel 1: Daftar Kepala Keluarga RT {rt} RW {rw} Kelurahan {kelurahan} */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-semibold text-slate-900 text-base">
              {daftarKkTitle}
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Data bersumber dari koleksi kkData • Urutan A–Z berdasarkan Blok &
              Nomor Rumah
            </p>
          </div>
          <div className="flex items-center gap-2">
            {hasCheckedWarga && (
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200/70 text-xs font-semibold">
                <span>{checkedWargaList.length} Dipilih</span>
                <button
                  type="button"
                  onClick={() => setSelectedKkKeys([])}
                  title="Hapus semua pilihan"
                  className="hover:text-indigo-950 ml-0.5 cursor-pointer"
                >
                  <X size={13} />
                </button>
              </div>
            )}
            <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium">
              {filteredKkList.length} KK
            </span>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-sm">
            <thead className="bg-slate-50/90">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 w-10">
                  <input
                    type="checkbox"
                    checked={isAllFilteredSelected}
                    onChange={handleToggleSelectAll}
                    disabled={filteredKkList.length === 0}
                    aria-label="Pilih semua warga"
                    className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer disabled:opacity-40"
                  />
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 w-12">
                  #
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Nama Kepala Keluarga
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  No. WA
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  RT / RW
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Kelurahan / Kota-Kab
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Alamat
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {loading ? (
                <tr>
                  <td
                    colSpan="7"
                    className="px-4 py-10 text-center text-slate-400 text-sm"
                  >
                    Memuat data kkData...
                  </td>
                </tr>
              ) : paginatedKkList.length === 0 ? (
                <tr>
                  <td
                    colSpan="7"
                    className="px-4 py-10 text-center text-slate-400 text-sm"
                  >
                    Tidak ada data KK yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                paginatedKkList.map((kk, idx) => {
                  const globalIdx = (kkCurrentPage - 1) * kkPageSize + idx;
                  const rowNumber = globalIdx + 1;
                  const rowKey = getKkKey(kk);
                  const isChecked = selectedKkKeys.includes(rowKey);

                  return (
                    <tr
                      key={rowKey}
                      onClick={() => handleToggleSelectRow(rowKey)}
                      className={`transition-colors cursor-pointer ${
                        isChecked ? "bg-indigo-50/60" : "hover:bg-slate-50/80"
                      }`}
                    >
                      <td
                        className="px-4 py-3"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => handleToggleSelectRow(rowKey)}
                          aria-label={`Pilih ${kk.nama_kepala_keluarga || "warga"}`}
                          className="w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-400">
                        {rowNumber}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {kk.nama_kepala_keluarga || "-"}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-slate-700">
                        {kk.no_hp ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                            {kk.no_hp}
                          </span>
                        ) : (
                          <span className="text-rose-500 text-xs font-sans">
                            Belum ada no_hp
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                        RT {kk.rt || "-"} / RW {kk.rw || "-"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {kk.kelurahan || "-"}, {kk.kabupaten_kota || "-"}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {kk.alamat || "-"}{" "}
                        {kk.blok_hunian ? `Blok ${kk.blok_hunian}` : ""}{" "}
                        {kk.no_rumah ? `No. ${kk.no_rumah}` : ""}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={filteredKkList.length}
          pageSize={kkPageSize}
          currentPage={kkCurrentPage}
          onPageSizeChange={(size) => setKkPageSize(size)}
          onPageChange={(page) => setKkCurrentPage(page)}
          label="warga"
        />
      </div>

      {/* Tabel 2: Riwayat Koleksi Berita */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 size={18} className="text-emerald-600 shrink-0" />
            <div>
              <h2 className="font-semibold text-slate-900 text-base">
                Riwayat Pengiriman Berita
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Log pesan yang tercatat di koleksi Berita • Urutan A–Z berdasarkan
                Blok & Nomor Rumah
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-medium">
            {beritaList.length} Pesan
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200/80 text-sm">
            <thead className="bg-slate-50/90">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 w-12">
                  #
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Jenis
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Tujuan
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Pesan
                </th>
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {paginatedBeritaList.length === 0 ? (
                <tr>
                  <td
                    colSpan="5"
                    className="px-4 py-10 text-center text-slate-400 text-sm"
                  >
                    Belum ada berita yang dikirim.
                  </td>
                </tr>
              ) : (
                paginatedBeritaList.map((b, i) => {
                  const rowNumber =
                    (beritaCurrentPage - 1) * beritaPageSize + i + 1;
                  return (
                    <tr
                      key={b.id || rowNumber}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="px-4 py-3 text-xs font-medium text-slate-400">
                        {rowNumber}
                      </td>
                      <td className="px-4 py-3 capitalize">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-medium bg-indigo-50 text-indigo-700 border border-indigo-200/60">
                          {b.tipe_pengiriman || "-"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-800 font-medium">
                        {b.tipe_pengiriman === "individu"
                          ? `${b.nama_warga || "-"} (${b.no_hp || "-"})`
                          : `Siaran (${b.total_penerima || 0} warga)`}
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-md truncate">
                        {b.pesan_input || b.pesan_terkirim || "-"}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                          {b.status_wa || "terkirim"}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        <PaginationBar
          totalItems={sortedBeritaList.length}
          pageSize={beritaPageSize}
          currentPage={beritaCurrentPage}
          onPageSizeChange={(size) => setBeritaPageSize(size)}
          onPageChange={(page) => setBeritaCurrentPage(page)}
          label="riwayat"
        />
      </div>

      {/* POPUP BUAT PESAN & KONFIRMASI */}
      {modalStep !== "closed" && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200/80 flex items-center justify-between sticky top-0 bg-white z-10">
              <h3 className="text-lg font-bold text-slate-900">
                {modalStep === "form"
                  ? "Buat Pesan Berita"
                  : "Konfirmasi Pengiriman Pesan"}
              </h3>
              <button
                type="button"
                onClick={handleCloseModal}
                disabled={sending}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 disabled:opacity-50 transition cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            {/* STEP 1: PILIH INDIVIDU / SIARAN & INPUT */}
            {modalStep === "form" && (
              <form onSubmit={handleProceedToConfirm} className="p-6 space-y-5">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-2">
                    Jenis Pengiriman
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setModeKirim("individu");
                        if (!selectedKkId && checkedWargaList[0]) {
                          setSelectedKkId(getKkKey(checkedWargaList[0]));
                        }
                      }}
                      className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-medium text-sm transition cursor-pointer ${
                        modeKirim === "individu"
                          ? "border-indigo-600 bg-indigo-50/80 text-indigo-700 ring-2 ring-indigo-600/15"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <User size={17} />
                      Individu
                    </button>

                    <button
                      type="button"
                      onClick={() => setModeKirim("siaran")}
                      className={`p-3 rounded-xl border flex items-center justify-center gap-2 font-medium text-sm transition cursor-pointer ${
                        modeKirim === "siaran"
                          ? "border-indigo-600 bg-indigo-50/80 text-indigo-700 ring-2 ring-indigo-600/15"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <Users size={17} />
                      Siaran
                    </button>
                  </div>
                </div>

                {modeKirim === "individu" && (
                  <div className="space-y-4 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        i. Daftar Nama Warga Terpilih ({checkedWargaList.length})
                      </label>
                      <div className="max-h-36 overflow-y-auto rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
                        {checkedWargaList.map((w, idx) => {
                          const wKey = getKkKey(w);
                          return (
                            <div
                              key={wKey}
                              className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                            >
                              <span className="font-medium text-slate-800">
                                {idx + 1}. {w.nama_kepala_keluarga || "-"}
                              </span>
                              <span className="font-mono text-slate-500">
                                {w.no_hp || "No. WA kosong"}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {checkedWargaList.length === 1 && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          ii. No. WA (no_hp)
                        </label>
                        <input
                          type="text"
                          readOnly
                          value={checkedWargaList[0]?.no_hp || ""}
                          placeholder="Otomatis terisi dari no_hp kkData"
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-100 text-slate-700 font-mono text-sm cursor-not-allowed"
                        />
                      </div>
                    )}
                  </div>
                )}

                {modeKirim === "siaran" && (
                  <div className="space-y-3 bg-amber-50/90 border border-amber-200/80 rounded-xl p-3.5 text-sm text-amber-900">
                    <p>
                      Pesan siaran akan dikirimkan ke{" "}
                      <strong>{validCheckedCount} nomor HP valid</strong> dari{" "}
                      <strong>{checkedWargaList.length} warga terpilih</strong>.
                    </p>
                    <div className="max-h-32 overflow-y-auto rounded-lg border border-amber-200/80 bg-white divide-y divide-slate-100">
                      {checkedWargaList.map((w, idx) => (
                        <div
                          key={getKkKey(w)}
                          className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs text-slate-700"
                        >
                          <span className="font-medium">
                            {idx + 1}. {w.nama_kepala_keluarga || "-"}
                          </span>
                          <span className="font-mono text-slate-500">
                            {w.no_hp || "No. WA kosong"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-700">
                      {modeKirim === "individu"
                        ? checkedWargaList.length === 1
                          ? "iii. Pesan"
                          : "ii. Pesan"
                        : "i. Pesan"}
                    </label>
                    <span
                      className={`text-xs font-medium ${
                        pesan.length > MAX_CHARS
                          ? "text-rose-600"
                          : "text-slate-400"
                      }`}
                    >
                      {pesan.length}/{MAX_CHARS} karakter
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    maxLength={MAX_CHARS}
                    value={pesan}
                    onChange={(e) => setPesan(e.target.value)}
                    placeholder="Tulis isi pesan berita (maksimal 200 karakter)..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition"
                    required
                  />
                </div>

                <div className="flex justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    onClick={handleCloseModal}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium transition cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-xs transition cursor-pointer"
                  >
                    Lanjutkan
                  </button>
                </div>
              </form>
            )}

            {/* STEP 2: PEMBERITAHUAN KONFIRMASI */}
            {modalStep === "confirm" && (
              <div className="p-6 space-y-5">
                {modeKirim === "individu" ? (
                  <div className="space-y-3 text-sm text-slate-800">
                    <p>Anda akan mengirimkan pesan kepada:</p>
                    <ul className="list-disc pl-5 space-y-1 font-semibold text-slate-900">
                      {checkedWargaList.map((w) => (
                        <li key={getKkKey(w)}>
                          {w.nama_kepala_keluarga || "-"} - {w.no_hp || "-"}
                        </li>
                      ))}
                    </ul>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                        Pesan
                      </p>
                      <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl whitespace-pre-line font-sans text-slate-900">
                        {previewMessage}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3 text-sm text-slate-800">
                    <p>
                      <strong>
                        Anda akan mengirimkan pesan siaran kepada{" "}
                        {checkedWargaList.length} warga terpilih:
                      </strong>
                    </p>
                    <ul className="list-disc pl-5 space-y-1 font-semibold text-slate-900 max-h-32 overflow-y-auto">
                      {checkedWargaList.map((w) => (
                        <li key={getKkKey(w)}>
                          {w.nama_kepala_keluarga || "-"} - {w.no_hp || "-"}
                        </li>
                      ))}
                    </ul>
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
                        Pesan
                      </p>
                      <div className="p-3.5 bg-slate-50 border border-slate-200/80 rounded-xl whitespace-pre-line font-sans text-slate-900">
                        {previewMessage}
                      </div>
                    </div>
                  </div>
                )}

                <p className="font-bold italic text-red-600 text-sm leading-relaxed">
                  Noted: Pastikan tujuan dan isi pesan sudah sesuai, pesan yang
                  terkirim tidak bsia dibatalkan.
                </p>

                <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => setModalStep("form")}
                    className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 text-sm font-medium disabled:opacity-50 transition cursor-pointer"
                  >
                    Kembali
                  </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleCloseModal}
                    className="px-4 py-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50 text-sm font-medium disabled:opacity-50 transition cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={handleExecuteSend}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold flex items-center gap-2 disabled:opacity-50 transition cursor-pointer"
                  >
                    <Send size={15} />
                    {sending ? "Mengirim..." : "Kirim"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default KirimBerita;