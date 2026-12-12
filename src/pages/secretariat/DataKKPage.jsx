"use client";

import React, { useState, useEffect } from "react";
import { motion } from "framer-motion";
import {
  Search,
  Plus,
  Edit,
  Eye,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
  Trash2,
  FileSpreadsheet,
  FileText,
  CaseUpper,
  Upload,
} from "lucide-react";
import Swal from "sweetalert2";
import * as XLSX from "xlsx";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { firestoreService } from "../../services/firebase";
import { useAppState } from "../../contexts/AppContext";

const toUpperNama = (val) => String(val || "").toUpperCase();

const kkDataToImport = [
  {
    id_kk: "KK_RT005_RW008_001",
    alamat: "Merbau Raya",
    blok_hunian: "A",
    no_rumah: "316",
    nama_kepala_keluarga: "SLAMET RUDIANSAH",
    nomor_kk: "3374111507200004",
    no_hp: "",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_002",
    alamat: "Merbau Raya",
    blok_hunian: "A",
    no_rumah: "316",
    nama_kepala_keluarga: "YURIADI",
    nomor_kk: "3374011212055286",
    no_hp: "+6281326782683",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_003",
    alamat: "Merbau Raya",
    blok_hunian: "A",
    no_rumah: "317",
    nama_kepala_keluarga: "EDY SARDJONO",
    nomor_kk: "3374111312052646",
    no_hp: "+6285641137607",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_004",
    alamat: "Merbau Raya",
    blok_hunian: "A",
    no_rumah: "317",
    nama_kepala_keluarga: "HARDANTI WIDIHASTUTI",
    nomor_kk: "6472050711230012",
    no_hp: "",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_005",
    alamat: "Merbau Raya",
    blok_hunian: "A",
    no_rumah: "318",
    nama_kepala_keluarga: "MUHAMMAD HAFID",
    nomor_kk: "3374111412058249",
    no_hp: "+6282137508805",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_006",
    alamat: "Merbau Raya",
    blok_hunian: "A",
    no_rumah: "320",
    nama_kepala_keluarga: "UMAMAH",
    nomor_kk: "3374111412053759",
    no_hp: "+6283878385353",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_007",
    alamat: "Merbau Raya",
    blok_hunian: "B",
    no_rumah: "149",
    nama_kepala_keluarga: "KASIMIN",
    nomor_kk: "3374111412055564",
    no_hp: "+6281577770779",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_008",
    alamat: "Merbau Raya",
    blok_hunian: "B",
    no_rumah: "150",
    nama_kepala_keluarga: "WAWAN GUNAWAN UTAMA",
    nomor_kk: "3374111212054511",
    no_hp: "+6281514141456",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_009",
    alamat: "Merbau Raya",
    blok_hunian: "B",
    no_rumah: "151",
    nama_kepala_keluarga: "RUKMINI",
    nomor_kk: "3374110602130011",
    no_hp: "+6282329656150",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_010",
    alamat: "Merbau Raya",
    blok_hunian: "B",
    no_rumah: "153",
    nama_kepala_keluarga: "ESTIONO KUSBEKTI PUTRO",
    nomor_kk: "3374112311060007",
    no_hp: "+6281325575735",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_011",
    alamat: "Merbau Raya",
    blok_hunian: "B",
    no_rumah: "157",
    nama_kepala_keluarga: "SLAMET",
    nomor_kk: "3374111412051560",
    no_hp: "+6285225935582",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_012",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "C",
    no_rumah: "321",
    nama_kepala_keluarga: "KOESHARYANTO",
    nomor_kk: "3374111512055485",
    no_hp: "089614195189",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_013",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "C",
    no_rumah: "322",
    nama_kepala_keluarga: "GRESSA GEMILANG",
    nomor_kk: "337403290311006",
    no_hp: "+628121558805",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_014",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "C",
    no_rumah: "323",
    nama_kepala_keluarga: "RISKA ARDIARTA",
    nomor_kk: "3374111301230005",
    no_hp: "",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_015",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "C",
    no_rumah: "323",
    nama_kepala_keluarga: "YUSTINUS ARIOTO UTOMO",
    nomor_kk: "3374111412058630",
    no_hp: "+6285865952103",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_016",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "C",
    no_rumah: "325",
    nama_kepala_keluarga: "SATRIO PINADITO",
    nomor_kk: "3374113107130001",
    no_hp: "+6281310967773",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_017",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "D",
    no_rumah: "171",
    nama_kepala_keluarga: "RUSTIYAMTA",
    nomor_kk: "3374111212059621",
    no_hp: "081284582628",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_018",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "D",
    no_rumah: "172",
    nama_kepala_keluarga: "NETTY APRILIASTUTI",
    nomor_kk: "3374110307190003",
    no_hp: "+628112701012",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_019",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "D",
    no_rumah: "172",
    nama_kepala_keluarga: "WAHYU SRI INDIYAH",
    nomor_kk: "337411512050106",
    no_hp: "",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_020",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "D",
    no_rumah: "174",
    nama_kepala_keluarga: "ANUGERAH BAGUS ANANDIKA",
    nomor_kk: "3374110607200005",
    no_hp: "082111127274",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_021",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "D",
    no_rumah: "175",
    nama_kepala_keluarga: "TRIBIYATI",
    nomor_kk: "33741115120522506",
    no_hp: "+6285713507110",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_022",
    alamat: "Merbau Selatan Dalam I",
    blok_hunian: "D",
    no_rumah: "176",
    nama_kepala_keluarga: "SRI HANDAYANI",
    nomor_kk: "3374111403180007",
    no_hp: "",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_023",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "D",
    no_rumah: "177",
    nama_kepala_keluarga: "DIDID PRAWIRADIKARTA",
    nomor_kk: "3373042608130005",
    no_hp: "081234934556",
    status_kk: "Kontrak",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_024",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "D",
    no_rumah: "178",
    nama_kepala_keluarga: "DJUHADI S",
    nomor_kk: "3374111412057624",
    no_hp: "085640220054",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_025",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "D",
    no_rumah: "178",
    nama_kepala_keluarga: "SANDRA SUKMANAHADI",
    nomor_kk: "33741111005170006",
    no_hp: "",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_026",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "D",
    no_rumah: "180",
    nama_kepala_keluarga: "DICKY",
    nomor_kk: "3374111412055160",
    no_hp: "08156586622",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_027",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "D",
    no_rumah: "180",
    nama_kepala_keluarga: "RAGABI REZA NEKTARA",
    nomor_kk: "3374110309200005",
    no_hp: "",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_028",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "E",
    no_rumah: "193",
    nama_kepala_keluarga: "IRWAN",
    nomor_kk: "3374111207070009",
    no_hp: "081326799288",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_029",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "E",
    no_rumah: "194",
    nama_kepala_keluarga: "ARIS WARSITO",
    nomor_kk: "3374111212053719",
    no_hp: "+6282224485424",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_030",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "E",
    no_rumah: "194",
    nama_kepala_keluarga: "DIAN YUNITA SARI",
    nomor_kk: "3374110301120019",
    no_hp: "+6282136640216",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_031",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "E",
    no_rumah: "195",
    nama_kepala_keluarga: "WAHYU CANDRA TAMA",
    nomor_kk: "33741130906230005",
    no_hp: "",
    status_kk: "Kontrak",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_032",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "E",
    no_rumah: "197",
    nama_kepala_keluarga: "TITIK ULFAH",
    nomor_kk: "3374112310190001",
    no_hp: "+6282133309344",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
  {
    id_kk: "KK_RT005_RW008_033",
    alamat: "Merbau Selatan Dalam",
    blok_hunian: "E",
    no_rumah: "199",
    nama_kepala_keluarga: "DJUNAEDI",
    nomor_kk: "3374111412051511",
    no_hp: "+628156639553",
    status_kk: "Tetap",
    keterangan: "",
    rt: "005",
    rw: "008",
    kelurahan: "PADANGSARI",
    kecamatan: "",
    kabupaten_kota: "SEMARANG",
    provinsi: "",
    negara: "",
    jumlah_warga: 0,
  },
]; //[cite: 10, 11]

const DataKKPage = () => {
  const { state } = useAppState();

  const [kkData, setKkData] = useState([]);
  const [housingData, setHousingData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Keseluruhan");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingKK, setEditingKK] = useState(null);
  const [selectedKK, setSelectedKK] = useState(null);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [selectedBlock, setSelectedBlock] = useState("");
  const [availableAddresses, setAvailableAddresses] = useState([]);
  const [blockSearchTerm, setBlockSearchTerm] = useState("");
  const [addressSearchTerm, setAddressSearchTerm] = useState("");
  const [showBlockDropdown, setShowBlockDropdown] = useState(false);
  const [showAddressDropdown, setShowAddressDropdown] = useState(false);
  const [namaKepala, setNamaKepala] = useState("");
  const [newImage, setNewImage] = useState(null);
  const [kkError, setKkError] = useState("");
  const [userData, setUserData] = useState(null);
  const [newContractImage, setNewContractImage] = useState(null);

  const activeUser = (() => {
    if (state?.auth?.user) return state.auth.user;
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem("user");
        return raw ? JSON.parse(raw) : null;
      } catch (_) {
        return null;
      }
    }
    return null;
  })();

  useEffect(() => {
    const loadUserData = async () => {
      try {
        const data = await firestoreService.getAll("users");
        const wilayahUser =
          activeUser ||
          data.find((u) => u.level === "superadmin") ||
          data[0] ||
          null;

        if (wilayahUser) {
          setUserData(wilayahUser);
        }
      } catch (error) {
        console.error("Error loading users:", error);
      }
    };

    loadUserData();
  }, [activeUser]);

  const [formData, setFormData] = useState({
    lokasi_hunian: "",
    alamat: "",
    no_rumah: "",
    status_kk: "",
    nama_kepala_keluarga: "",
    nomor_kk: "",
    no_hp: "",
    tanggal_terbit: "",
    tanggal_daftar: new Date().toISOString().split("T")[0],
    tanggal_pindah: new Date(
      new Date().setFullYear(new Date().getFullYear() + 1)
    )
      .toISOString()
      .split("T")[0],
    keterangan: "",
    file_gambar: null,
    file_surat_kontrak: null,
  });

  useEffect(() => {
    loadKKData();
    loadHousingData();
  }, []);

  const loadHousingData = async () => {
    try {
      const data = await firestoreService.getAll("hunian");
      setHousingData(data || []);
    } catch (error) {
      console.error("[v0] Error loading housing data:", error);
    }
  };

  const compressImage = (file, maxWidth = 800, quality = 0.7) => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const reader = new FileReader();

      reader.onload = (e) => {
        img.src = e.target.result;
      };

      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");

        const width = img.width > maxWidth ? maxWidth : img.width;
        const height =
          img.width > maxWidth ? img.height * (maxWidth / img.width) : img.height;

        canvas.width = width;
        canvas.height = height;

        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };

      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
    });
  };

  const loadKKData = async () => {
    try {
      setLoading(true);
      const data = await firestoreService.getAll("kkData");
      setKkData(data || []);
    } catch (error) {
      console.error("[v0] Error loading KK data:", error);
      Swal.fire({
        title: "Error!",
        text: "Gagal memuat data KK dari Firebase.",
        icon: "error",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleImportPdfKK = async () => {
    const existingKKSet = new Set(
      kkData.map((item) => String(item.nomor_kk || "").trim()).filter(Boolean)
    );

    const newItems = kkDataToImport.filter(
      (item) => !existingKKSet.has(String(item.nomor_kk).trim())
    );

    if (newItems.length === 0) {
      Swal.fire(
        "Info",
        "Semua 33 data KK dari PDF sudah ada di Firebase.",
        "info"
      );
      return;
    }

    const confirm = await Swal.fire({
      title: "Import Data KK dari PDF?",
      text: `${newItems.length} data KK baru akan ditambahkan ke koleksi kkData di Firebase.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Ya, Import",
      cancelButtonText: "Batal",
      confirmButtonColor: "#2563eb",
      cancelButtonColor: "#6b7280",
    });

    if (!confirm.isConfirmed) return;

    try {
      setLoading(true);
      const now = new Date();
      const todayStr = now.toISOString().split("T")[0];

      await Promise.all(
        newItems.map((item) =>
          firestoreService.add("kkData", {
            ...item,
            tanggal_terbit: "",
            tanggal_daftar_kk: todayStr,
            tanggal_pindah: null,
            file_gambar: null,
            file_surat_kontrak: null,
            createdAt: now,
            updatedAt: now,
          })
        )
      );

      await loadKKData();
      Swal.fire(
        "Berhasil!",
        `${newItems.length} data KK berhasil diimport ke Firebase.`,
        "success"
      );
    } catch (error) {
      console.error("Error importing KK data:", error);
      Swal.fire("Error!", "Gagal mengimport data KK ke Firebase.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleUppercaseAllKK = async () => {
    const targets = kkData.filter((kk) => {
      const current = String(kk.nama_kepala_keluarga || "");
      return current !== "" && current !== current.toUpperCase();
    });

    if (targets.length === 0) {
      Swal.fire({
        title: "Sudah Uppercase",
        text: "Seluruh nama kepala keluarga di Firebase sudah berformat huruf kapital semua.",
        icon: "info",
      });
      return;
    }

    const confirm = await Swal.fire({
      title: "Update Nama Kepala Keluarga?",
      text: `${targets.length} data KK akan diubah nama kepala keluarganya menjadi huruf kapital (UPPERCASE) di Firebase.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Ya, Update",
      cancelButtonText: "Batal",
      confirmButtonColor: "#7c3aed",
      cancelButtonColor: "#6b7280",
    });

    if (!confirm.isConfirmed) return;

    try {
      setLoading(true);
      const now = new Date();
      await Promise.all(
        targets.map((kk) =>
          firestoreService.update("kkData", kk.id, {
            nama_kepala_keluarga: toUpperNama(kk.nama_kepala_keluarga),
            updatedAt: now,
          })
        )
      );

      await loadKKData();
      Swal.fire({
        title: "Berhasil!",
        text: `${targets.length} nama kepala keluarga berhasil diubah menjadi UPPERCASE di Firebase.`,
        icon: "success",
      });
    } catch (error) {
      console.error("Error updating uppercase KK:", error);
      Swal.fire(
        "Error!",
        "Gagal mengupdate nama kepala keluarga ke Firebase.",
        "error"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleBlockSelection = (block) => {
    setSelectedBlock(block);
    setFormData((prev) => ({
      ...prev,
      lokasi_hunian: block,
      alamat: "",
      no_rumah: "",
    }));
    setShowBlockDropdown(false);
    setBlockSearchTerm("");

    const blockHousing = housingData.filter((house) => house.blok === block);
    setAvailableAddresses(blockHousing);
  };

  const handleAddressSelection = (housing) => {
    const pemilikUpper = toUpperNama(housing.pemilik);
    setFormData((prev) => ({
      ...prev,
      alamat: housing.alamat,
      no_rumah: housing.nomor_rumah,
      nama_kepala_keluarga: pemilikUpper,
    }));
    setShowAddressDropdown(false);
    setAddressSearchTerm("");
    setNamaKepala(pemilikUpper);
  };

  const handleSave = async () => {
    try {
      setLoading(true);

      let imageData = formData.file_gambar;
      let kontrakImageData = formData.file_surat_kontrak;

      if (newImage instanceof File) {
        imageData = await compressImage(newImage, 800, 0.7);
      } else if (formData.file_gambar instanceof File) {
        imageData = await compressImage(formData.file_gambar, 800, 0.7);
      }

      if (newContractImage instanceof File) {
        kontrakImageData = await compressImage(newContractImage, 800, 0.7);
      } else if (formData.file_surat_kontrak instanceof File) {
        kontrakImageData = await compressImage(
          formData.file_surat_kontrak,
          800,
          0.7
        );
      }

      if (kkError) {
        Swal.fire(
          "Error!",
          "Nomor KK sudah terpakai. Gunakan nomor lain.",
          "error"
        );
        setLoading(false);
        return;
      }

      const finalNamaKepala = toUpperNama(
        namaKepala || formData.nama_kepala_keluarga
      );

      const now = new Date();
      const basePayload = {
        nomor_kk: formData.nomor_kk,
        no_hp: formData.no_hp || "",
        nama_kepala_keluarga: finalNamaKepala,
        alamat: formData.alamat,
        blok_hunian: formData.lokasi_hunian,
        no_rumah: formData.no_rumah,
        status_kk: formData.status_kk,
        tanggal_terbit: formData.tanggal_terbit,
        tanggal_daftar_kk: formData.tanggal_daftar,
        tanggal_pindah: formData.tanggal_pindah || null,
        keterangan: formData.keterangan || "",
        file_gambar: imageData || null,
        file_surat_kontrak: kontrakImageData || null,
        rt: userData?.RT || userData?.rt || "",
        rw: userData?.RW || userData?.rw || "",
        kelurahan: userData?.Kelurahan || userData?.kelurahan || "",
        kecamatan: userData?.kecamatan || "",
        kabupaten_kota: userData?.kabupaten_kota || "",
        provinsi: userData?.Provinsi || userData?.provinsi || "",
        negara: userData?.Negara || userData?.negara || "",
        updatedAt: now,
      };

      if (!editingKK) {
        await firestoreService.add("kkData", {
          ...basePayload,
          id_kk: `KK${Date.now()}`,
          jumlah_warga: 0,
          createdAt: now,
        });
      } else {
        await firestoreService.update("kkData", editingKK.id, basePayload);
      }

      await loadKKData();
      setShowAddModal(false);
      setShowEditModal(false);
      setEditingKK(null);
      resetForm();

      Swal.fire({
        title: "Berhasil!",
        text: `Data KK berhasil ${editingKK ? "diubah" : "ditambahkan"}.`,
        icon: "success",
      });
    } catch (error) {
      console.error("[v0] Error saving KK:", error);
      Swal.fire("Error!", "Gagal menyimpan data KK ke Firebase.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (kk) => {
    const result = await Swal.fire({
      title: "Konfirmasi Hapus",
      text: `Apakah Anda yakin ingin menghapus data KK "${kk.nama_kepala_keluarga}"?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
    });

    if (result.isConfirmed) {
      try {
        setLoading(true);
        await firestoreService.delete("kkData", kk.id);
        await loadKKData();
        Swal.fire("Berhasil!", "Data KK berhasil dihapus.", "success");
      } catch (error) {
        console.error("[v0] Error deleting KK:", error);
        Swal.fire("Error!", "Gagal menghapus data KK.", "error");
      } finally {
        setLoading(false);
      }
    }
  };

  const handleEdit = (kk) => {
    const upperNama = toUpperNama(kk.nama_kepala_keluarga);
    setEditingKK(kk);
    setNamaKepala(upperNama);
    setNewImage(null);
    setNewContractImage(null);
    setFormData({
      lokasi_hunian: kk.blok_hunian || "",
      alamat: kk.alamat || "",
      no_rumah: kk.no_rumah || "",
      status_kk: kk.status_kk || "",
      nama_kepala_keluarga: upperNama,
      nomor_kk: kk.nomor_kk || "",
      no_hp: kk.no_hp || "",
      tanggal_terbit: kk.tanggal_terbit || new Date().toISOString().split("T")[0],
      tanggal_daftar: kk.tanggal_daftar_kk || "",
      tanggal_pindah: kk.tanggal_pindah || "",
      keterangan: kk.keterangan || "",
      file_gambar: kk.file_gambar || "",
      file_surat_kontrak: kk.file_surat_kontrak || "",
    });
    setSelectedBlock(kk.blok_hunian || "");
    const blockHousing = housingData.filter(
      (house) => house.blok === (kk.blok_hunian || "")
    );
    setAvailableAddresses(blockHousing);
    setShowEditModal(true);
  };

  const handleDetail = (kk) => {
    setSelectedKK(kk);
    setShowDetailModal(true);
  };

  const resetForm = () => {
    const today = new Date();
    const tanggalDaftar = today.toISOString().split("T")[0];
    const tanggalPindah = new Date(
      new Date().setFullYear(new Date().getFullYear() + 1)
    )
      .toISOString()
      .split("T")[0];

    setFormData({
      lokasi_hunian: "",
      alamat: "",
      no_rumah: "",
      status_kk: "",
      nama_kepala_keluarga: "",
      nomor_kk: "",
      no_hp: "",
      tanggal_terbit: tanggalDaftar,
      tanggal_daftar: tanggalDaftar,
      tanggal_pindah: tanggalPindah,
      keterangan: "",
      file_gambar: null,
      file_surat_kontrak: null,
    });

    setNamaKepala("");
    setNewImage(null);
    setNewContractImage(null);
    setKkError("");
    setSelectedBlock("");
    setAvailableAddresses([]);
    setBlockSearchTerm("");
    setAddressSearchTerm("");
  };

  const matchesStatusFilter = (kk) => {
    const statusVal = String(kk.status_kk || "").trim().toLowerCase();
    if (statusFilter === "Tetap") {
      return statusVal === "tetap";
    }
    if (statusFilter === "Kontrak/Tidak tetap") {
      return (
        statusVal === "kontrak" ||
        statusVal === "tidak tetap" ||
        statusVal === "tidak_tetap" ||
        statusVal === "kontrak/tidak tetap"
      );
    }
    return true;
  };

  const filteredData = kkData.filter((kk) => {
    if (!matchesStatusFilter(kk)) return false;
    if (!searchTerm.trim()) return true;
    return Object.values(kk).some((value) =>
      value?.toString().toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  const sortedData = [...filteredData].sort((a, b) => {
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

    if (sortConfig.key) {
      const aValue = a[sortConfig.key] || "";
      const bValue = b[sortConfig.key] || "";
      const cmp = aValue
        .toString()
        .localeCompare(bValue.toString(), "id", { numeric: true });
      return sortConfig.direction === "asc" ? cmp : -cmp;
    }

    return String(a.nama_kepala_keluarga || "").localeCompare(
      String(b.nama_kepala_keluarga || ""),
      "id"
    );
  });

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, itemsPerPage]);

  const totalPages = Math.max(1, Math.ceil(sortedData.length / itemsPerPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedData = sortedData.slice(startIndex, startIndex + itemsPerPage);

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  };

  const totalTerdaftar = sortedData.length;
  const totalTetap = sortedData.filter(
    (kk) => String(kk.status_kk || "").trim().toLowerCase() === "tetap"
  ).length;
  const totalTidakTetap = sortedData.filter((kk) => {
    const s = String(kk.status_kk || "").trim().toLowerCase();
    return s === "kontrak" || s === "tidak tetap" || s === "tidak_tetap";
  }).length;

  const getReportMeta = () => {
    const now = new Date();
    const dateStr = now.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });
    const timeStr = now.toLocaleTimeString("id-ID", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

    const rt = sortedData[0]?.rt || userData?.RT || userData?.rt || "-";
    const rw = sortedData[0]?.rw || userData?.RW || userData?.rw || "-";
    const kelurahan = (
      sortedData[0]?.kelurahan ||
      userData?.Kelurahan ||
      userData?.kelurahan ||
      "-"
    ).toUpperCase();
    const kabKota = (
      sortedData[0]?.kabupaten_kota ||
      userData?.kabupaten_kota ||
      "-"
    ).toUpperCase();
    const namaUser =
      activeUser?.nama ||
      activeUser?.nama_pemilik_akun ||
      activeUser?.username ||
      userData?.nama ||
      "Pengguna";

    return {
      dateStr,
      timeStr,
      rt,
      rw,
      kelurahan,
      kabKota,
      namaUser,
    };
  };

  const formatAlamatLengkap = (kk) => {
    const alamat = String(kk.alamat || "").trim();
    const blok = String(kk.blok_hunian || "").trim();
    const noRumah = String(kk.no_rumah || "").trim();

    const parts = [];
    if (alamat) parts.push(alamat);
    if (blok) parts.push(`Blok ${blok}`);
    if (noRumah) parts.push(`No. ${noRumah}`);
    return parts.join(" ") || "-";
  };

  const handleDownloadExcel = () => {
    const meta = getReportMeta();

    const rows = [
      [`DATA KEPALA KELUARGA (KK) RT ${meta.rt} RW ${meta.rw}`],
      [`KELURAHAN ${meta.kelurahan} KAB./KOTA ${meta.kabKota}`],
      [`Filter Status KK: ${statusFilter}`],
      [],
      [
        "No.",
        "Alamat",
        "Nama KK",
        "Nomor KK",
        "No HP/ WA KK",
        "Status",
        "Keterangan",
      ],
      ...sortedData.map((kk, idx) => [
        idx + 1,
        formatAlamatLengkap(kk),
        kk.nama_kepala_keluarga || "-",
        kk.nomor_kk || "-",
        kk.no_hp || "-",
        kk.status_kk || "-",
        kk.keterangan || "",
      ]),
      [],
      ["Jumlah KK terdaftar", totalTerdaftar],
      ["Jumlah KK Tetap", totalTetap],
      ["Jumlah KK Tidak Tetap/Kontrak", totalTidakTetap],
      [],
      [
        `Dicetak dari Sistem Informasi RT-Ku (SIRTU) pada ${meta.dateStr} Jam ${meta.timeStr} oleh ${meta.namaUser}`,
      ],
    ];

    const worksheet = XLSX.utils.aoa_to_sheet(rows);
    worksheet["!cols"] = [
      { wch: 6 },
      { wch: 36 },
      { wch: 24 },
      { wch: 22 },
      { wch: 18 },
      { wch: 16 },
      { wch: 24 },
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Data KK");
    XLSX.writeFile(
      workbook,
      `Data_KK_RT${meta.rt}_RW${meta.rw}_${new Date()
        .toISOString()
        .slice(0, 10)}.xlsx`
    );
  };

  const handleDownloadPDF = () => {
    const meta = getReportMeta();
    const docPdf = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    docPdf.setFontSize(13);
    docPdf.setFont("helvetica", "bold");
    docPdf.text(
      `DATA KEPALA KELUARGA (KK) RT ${meta.rt} RW ${meta.rw}`,
      148.5,
      14,
      { align: "center" }
    );

    docPdf.setFontSize(11);
    docPdf.text(
      `KELURAHAN ${meta.kelurahan} KAB./KOTA ${meta.kabKota}`,
      148.5,
      20,
      { align: "center" }
    );

    docPdf.setFontSize(9);
    docPdf.setFont("helvetica", "normal");
    docPdf.text(`Status KK: ${statusFilter}`, 14, 27);

    const tableBody = sortedData.map((kk, idx) => [
      idx + 1,
      formatAlamatLengkap(kk),
      kk.nama_kepala_keluarga || "-",
      kk.nomor_kk || "-",
      kk.no_hp || "-",
      kk.status_kk || "-",
      kk.keterangan || "-",
    ]);

    autoTable(docPdf, {
      startY: 30,
      head: [
        [
          "No.",
          "Alamat",
          "Nama KK",
          "Nomor KK",
          "No HP/ WA KK",
          "Status",
          "Keterangan",
        ],
      ],
      body: tableBody,
      styles: { fontSize: 8.5, cellPadding: 2 },
      headStyles: { fillColor: [30, 64, 175], textColor: 255 },
      columnStyles: {
        0: { cellWidth: 12, halign: "center" },
        1: { cellWidth: 75 },
        2: { cellWidth: 48 },
        3: { cellWidth: 42 },
        4: { cellWidth: 34 },
        5: { cellWidth: 28 },
        6: { cellWidth: 32 },
      },
    });

    const finalY = (docPdf.lastAutoTable?.finalY || 40) + 8;
    docPdf.setFontSize(9);
    docPdf.setFont("helvetica", "bold");
    docPdf.text(`Jumlah KK terdaftar              : ${totalTerdaftar}`, 14, finalY);
    docPdf.text(`Jumlah KK Tetap                  : ${totalTetap}`, 14, finalY + 5);
    docPdf.text(
      `Jumlah KK Tidak Tetap/Kontrak : ${totalTidakTetap}`,
      14,
      finalY + 10
    );

    docPdf.setFont("helvetica", "italic");
    docPdf.setFontSize(8.5);
    docPdf.text(
      `Dicetak dari Sistem Informasi RT-Ku (SIRTU) pada ${meta.dateStr} Jam ${meta.timeStr} oleh ${meta.namaUser}`,
      14,
      finalY + 18
    );

    docPdf.save(
      `Data_KK_RT${meta.rt}_RW${meta.rw}_${new Date()
        .toISOString()
        .slice(0, 10)}.pdf`
    );
  };

  const filteredBlocks = [...new Set(housingData.map((house) => house.blok))]
    .filter(Boolean)
    .sort((a, b) => a.localeCompare(b, "id", { numeric: true }))
    .filter((block) =>
      block.toLowerCase().includes(blockSearchTerm.toLowerCase())
    );

  const filteredAddresses = availableAddresses.filter(
    (house) =>
      (house.alamat || "")
        .toLowerCase()
        .includes(addressSearchTerm.toLowerCase()) ||
      (house.nomor_rumah || "")
        .toLowerCase()
        .includes(addressSearchTerm.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event) => {
      const blockDropdown = document.querySelector(".block-dropdown-container");
      if (blockDropdown && !blockDropdown.contains(event.target)) {
        setShowBlockDropdown(false);
      }
      const addressDropdown = document.querySelector(
        ".address-dropdown-container"
      );
      if (addressDropdown && !addressDropdown.contains(event.target)) {
        setShowAddressDropdown(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  return (
    <div className="p-6 bg-gray-50 min-h-screen">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Data Kartu Keluarga (KK)
              </h1>
              <p className="text-gray-600 mt-1">
                Kelola data kartu keluarga warga RT (diurutkan berdasarkan Blok &
                No. Rumah)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {/* <button
                type="button"
                onClick={handleImportPdfKK}
                disabled={loading}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                Import PDF KK
              </button> */}
              <button
                type="button"
                onClick={handleUppercaseAllKK}
                disabled={loading || kkData.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 disabled:opacity-50"
              >
                <CaseUpper className="w-4 h-4" />
                Uppercase Nama KK
              </button>
              <button
                type="button"
                onClick={handleDownloadExcel}
                disabled={loading || sortedData.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 disabled:opacity-50"
              >
                <FileSpreadsheet className="w-4 h-4" />
                Download Excel
              </button>
              <button
                type="button"
                onClick={handleDownloadPDF}
                disabled={loading || sortedData.length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-rose-600 text-white rounded-lg hover:bg-rose-700 disabled:opacity-50"
              >
                <FileText className="w-4 h-4" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => {
                  resetForm();
                  setShowAddModal(true);
                }}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                <Plus className="w-4 h-4" />
                Tambah KK
              </button>
            </div>
          </div>
        </div>

        {/* Search and Filter */}
        <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
          <div className="flex flex-col md:flex-row gap-4">
            <div className="flex-1">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  placeholder="Cari berdasarkan nama, nomor KK, blok, no. rumah, alamat, no. WhatsApp..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
                title="Filter Status KK"
              >
                <option value="Keseluruhan">Status KK: Keseluruhan</option>
                <option value="Tetap">Tetap</option>
                <option value="Kontrak/Tidak tetap">Kontrak/Tidak tetap</option>
              </select>

              <select
                value={itemsPerPage}
                onChange={(e) => setItemsPerPage(Number(e.target.value))}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
              >
                <option value={10}>10 per halaman</option>
                <option value={25}>25 per halaman</option>
                <option value={50}>50 per halaman</option>
              </select>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white rounded-lg shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
              <span className="ml-2 text-gray-600">Memuat data...</span>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => handleSort("blok_hunian")}
                          className="flex items-center gap-1 hover:text-gray-700"
                        >
                          Blok
                          {sortConfig.key === "blok_hunian" &&
                            (sortConfig.direction === "asc" ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            ))}
                        </button>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => handleSort("no_rumah")}
                          className="flex items-center gap-1 hover:text-gray-700"
                        >
                          No. Rumah
                          {sortConfig.key === "no_rumah" &&
                            (sortConfig.direction === "asc" ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            ))}
                        </button>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => handleSort("nomor_kk")}
                          className="flex items-center gap-1 hover:text-gray-700"
                        >
                          Nomor KK
                          {sortConfig.key === "nomor_kk" &&
                            (sortConfig.direction === "asc" ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            ))}
                        </button>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        <button
                          type="button"
                          onClick={() => handleSort("nama_kepala_keluarga")}
                          className="flex items-center gap-1 hover:text-gray-700"
                        >
                          Kepala Keluarga
                          {sortConfig.key === "nama_kepala_keluarga" &&
                            (sortConfig.direction === "asc" ? (
                              <ChevronUp className="w-4 h-4" />
                            ) : (
                              <ChevronDown className="w-4 h-4" />
                            ))}
                        </button>
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        No. WhatsApp
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Alamat
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Status
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Jumlah Warga
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Gambar
                      </th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Aksi
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {paginatedData.map((kk, index) => (
                      <motion.tr
                        key={kk.id}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: index * 0.03 }}
                        className="hover:bg-gray-50"
                      >
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {kk.blok_hunian || "-"}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {kk.no_rumah || "-"}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {kk.nomor_kk}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {kk.nama_kepala_keluarga}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {kk.no_hp ? (
                            <a
                              href={`https://wa.me/${kk.no_hp.replace(
                                /^0/,
                                "62"
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-green-600 hover:underline font-medium"
                            >
                              {kk.no_hp}
                            </a>
                          ) : (
                            "-"
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-900">
                          {kk.alamat}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span
                            className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                              kk.status_kk === "Tetap"
                                ? "bg-green-100 text-green-800"
                                : "bg-yellow-100 text-yellow-800"
                            }`}
                          >
                            {kk.status_kk}
                          </span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {kk.jumlah_warga || 0}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          <div className="flex gap-2">
                            {kk.file_gambar ? (
                              <img
                                src={kk.file_gambar}
                                alt="Gambar KK"
                                className="h-10 w-10 object-cover rounded cursor-pointer border"
                                onClick={() =>
                                  Swal.fire({
                                    imageUrl: kk.file_gambar,
                                    imageAlt: "Gambar KK",
                                    showConfirmButton: false,
                                    showCloseButton: true,
                                  })
                                }
                              />
                            ) : null}
                            {kk.file_surat_kontrak ? (
                              <img
                                src={kk.file_surat_kontrak}
                                alt="Surat Kontrak"
                                className="h-10 w-10 object-cover rounded cursor-pointer border"
                                onClick={() =>
                                  Swal.fire({
                                    imageUrl: kk.file_surat_kontrak,
                                    imageAlt: "Surat Kontrak",
                                    showConfirmButton: false,
                                    showCloseButton: true,
                                  })
                                }
                              />
                            ) : null}
                            {!kk.file_gambar && !kk.file_surat_kontrak && "-"}
                          </div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleDetail(kk)}
                              className="text-blue-600 hover:text-blue-900"
                              title="Lihat Detail"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEdit(kk)}
                              className="text-green-600 hover:text-green-900"
                              title="Edit"
                            >
                              <Edit className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDelete(kk)}
                              className="text-red-600 hover:text-red-900"
                              title="Hapus"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="bg-white px-4 py-3 flex items-center justify-between border-t border-gray-200 sm:px-6">
                  <div className="flex-1 flex justify-between sm:hidden">
                    <button
                      type="button"
                      onClick={() =>
                        setCurrentPage(Math.max(1, currentPage - 1))
                      }
                      disabled={currentPage === 1}
                      className="relative inline-flex items-center px-4 py-2 border border-gray-300 text-sm font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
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
                        <span className="font-medium">{startIndex + 1}</span>{" "}
                        sampai{" "}
                        <span className="font-medium">
                          {Math.min(
                            startIndex + itemsPerPage,
                            sortedData.length
                          )}
                        </span>{" "}
                        dari{" "}
                        <span className="font-medium">{sortedData.length}</span>{" "}
                        hasil
                      </p>
                    </div>
                    <div>
                      <nav className="relative z-0 inline-flex rounded-md shadow-sm -space-x-px">
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentPage(Math.max(1, currentPage - 1))
                          }
                          disabled={currentPage === 1}
                          className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                        >
                          <ChevronLeft className="h-5 w-5" />
                        </button>
                        {Array.from(
                          { length: totalPages },
                          (_, i) => i + 1
                        ).map((page) => (
                          <button
                            key={page}
                            type="button"
                            onClick={() => setCurrentPage(page)}
                            className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                              page === currentPage
                                ? "z-10 bg-blue-50 border-blue-500 text-blue-600"
                                : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
                            }`}
                          >
                            {page}
                          </button>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            setCurrentPage(
                              Math.min(totalPages, currentPage + 1)
                            )
                          }
                          disabled={currentPage === totalPages}
                          className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50"
                        >
                          <ChevronRight className="h-5 w-5" />
                        </button>
                      </nav>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Add Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  Tambah Data KK
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    resetForm();
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nomor KK
                  </label>
                  <input
                    required
                    type="text"
                    value={formData.nomor_kk}
                    onChange={(e) => {
                      const value = e.target.value;
                      setFormData({ ...formData, nomor_kk: value });

                      const isDuplicate = kkData.some(
                        (kk) =>
                          kk.nomor_kk === value &&
                          (!editingKK || kk.id !== editingKK.id)
                      );

                      setKkError(isDuplicate ? "Nomor KK sudah terpakai" : "");
                    }}
                    className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 ${
                      kkError ? "border-red-500" : "border-gray-300"
                    }`}
                  />
                  {kkError && (
                    <p className="mt-1 text-sm text-red-600">{kkError}</p>
                  )}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    No. WhatsApp / HP
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: 081234567890"
                    value={formData.no_hp}
                    onChange={(e) =>
                      setFormData({ ...formData, no_hp: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal Terbit KK
                  </label>
                  <input
                    required
                    type="date"
                    value={formData.tanggal_terbit}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        tanggal_terbit: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="relative block-dropdown-container">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Blok Hunian
                  </label>
                  <div className="relative">
                    <input
                      required
                      type="text"
                      value={blockSearchTerm || selectedBlock}
                      onChange={(e) => {
                        setBlockSearchTerm(e.target.value);
                        setShowBlockDropdown(true);
                      }}
                      onFocus={() => setShowBlockDropdown(true)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="Pilih atau cari blok hunian..."
                    />
                    <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />

                    {showBlockDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {filteredBlocks.length > 0 ? (
                          filteredBlocks.map((block) => (
                            <button
                              key={block}
                              type="button"
                              onClick={() => handleBlockSelection(block)}
                              className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100"
                            >
                              {block}
                            </button>
                          ))
                        ) : (
                          <div className="px-3 py-2 text-gray-500">
                            Tidak ada blok ditemukan
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative address-dropdown-container">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Alamat & No Rumah
                  </label>
                  <div className="relative">
                    <input
                      required
                      type="text"
                      value={
                        addressSearchTerm ||
                        (formData.alamat
                          ? `${formData.alamat} No. ${formData.no_rumah}`
                          : "")
                      }
                      onChange={(e) => {
                        setAddressSearchTerm(e.target.value);
                        setShowAddressDropdown(true);
                      }}
                      onFocus={() =>
                        selectedBlock && setShowAddressDropdown(true)
                      }
                      disabled={!selectedBlock}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                      placeholder={
                        selectedBlock
                          ? "Pilih alamat dan nomor rumah..."
                          : "Pilih blok terlebih dahulu"
                      }
                    />
                    <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />

                    {showAddressDropdown && selectedBlock && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {filteredAddresses.length > 0 ? (
                          filteredAddresses.map((housing) => (
                            <button
                              key={`${housing.blok}-${housing.nomor_rumah}`}
                              type="button"
                              onClick={() => handleAddressSelection(housing)}
                              className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100"
                            >
                              <div className="font-medium">
                                {housing.alamat} No. {housing.nomor_rumah}
                              </div>
                              <div className="text-sm text-gray-500">
                                Status: {housing.status_hunian} | Pemilik:{" "}
                                {housing.pemilik}
                              </div>
                            </button>
                          ))
                        ) : (
                          <div className="px-3 py-2 text-gray-500">
                            Tidak ada alamat tersedia untuk blok ini
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    RT
                  </label>
                  <input
                    type="text"
                    value={userData?.RT || userData?.rt || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    RW
                  </label>
                  <input
                    type="text"
                    value={userData?.RW || userData?.rw || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kelurahan
                  </label>
                  <input
                    type="text"
                    value={userData?.Kelurahan || userData?.kelurahan || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kecamatan
                  </label>
                  <input
                    type="text"
                    value={userData?.kecamatan || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kabupaten/Kota
                  </label>
                  <input
                    type="text"
                    value={userData?.kabupaten_kota || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Provinsi
                  </label>
                  <input
                    type="text"
                    value={userData?.Provinsi || userData?.provinsi || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Negara
                  </label>
                  <input
                    type="text"
                    value={userData?.Negara || userData?.negara || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nama Kepala Keluarga
                  </label>
                  <input
                    required
                    type="text"
                    value={namaKepala}
                    onChange={(e) => {
                      const upperVal = toUpperNama(e.target.value);
                      setNamaKepala(upperVal);
                      setFormData((prev) => ({
                        ...prev,
                        nama_kepala_keluarga: upperVal,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 placeholder:normal-case"
                    placeholder="Masukkan nama kepala keluarga"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status KK
                  </label>
                  <select
                    value={formData.status_kk}
                    onChange={(e) =>
                      setFormData({ ...formData, status_kk: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Pilih Status</option>
                    <option value="Tetap">Tetap</option>
                    <option value="Kontrak">Kontrak</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal Mulai Tinggal
                  </label>
                  <input
                    required
                    type="date"
                    value={formData.tanggal_daftar}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        tanggal_daftar: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                {formData.status_kk === "Kontrak" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Tanggal Akhir Tinggal
                    </label>
                    <input
                      type="date"
                      value={formData.tanggal_pindah}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tanggal_pindah: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Keterangan
                  </label>
                  <textarea
                    value={formData.keterangan}
                    onChange={(e) =>
                      setFormData({ ...formData, keterangan: e.target.value })
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Masukkan keterangan (opsional)"
                  />
                </div>
              </div>

              <div className="md:col-span-2 mt-4">
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Upload File Kartu Keluarga dalam format JPG Ukuran maks.300KB
                </label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) =>
                    setFormData({ ...formData, file_gambar: e.target.files[0] })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                />
                {formData.file_gambar && (
                  <img
                    src={
                      typeof formData.file_gambar === "string"
                        ? formData.file_gambar
                        : URL.createObjectURL(formData.file_gambar)
                    }
                    alt="Preview"
                    className="mt-2 max-h-32 rounded border"
                  />
                )}
              </div>

              {formData.status_kk === "Kontrak" && (
                <div className="md:col-span-2 mt-4">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Upload Surat Kontrak dalam format JPG Ukuran maks.300KB
                  </label>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        file_surat_kontrak: e.target.files[0],
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                  {formData.file_surat_kontrak && (
                    <img
                      src={
                        typeof formData.file_surat_kontrak === "string"
                          ? formData.file_surat_kontrak
                          : URL.createObjectURL(formData.file_surat_kontrak)
                      }
                      alt="Preview Surat Kontrak"
                      className="mt-2 max-h-32 rounded border"
                    />
                  )}
                </div>
              )}

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    resetForm();
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={loading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {loading ? "Menyimpan..." : "Simpan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  Edit Data KK
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingKK(null);
                    resetForm();
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nomor KK
                  </label>
                  <input
                    type="text"
                    value={formData.nomor_kk}
                    onChange={(e) =>
                      setFormData({ ...formData, nomor_kk: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Masukkan nomor KK"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    No. WhatsApp / HP
                  </label>
                  <input
                    type="text"
                    value={formData.no_hp}
                    onChange={(e) =>
                      setFormData({ ...formData, no_hp: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Contoh: 081234567890"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal Terbit KK
                  </label>
                  <input
                    type="date"
                    value={formData.tanggal_terbit}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        tanggal_terbit: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="relative block-dropdown-container">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Blok Hunian
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={blockSearchTerm || selectedBlock}
                      onChange={(e) => {
                        setBlockSearchTerm(e.target.value);
                        setShowBlockDropdown(true);
                      }}
                      onFocus={() => setShowBlockDropdown(true)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                      placeholder="Pilih atau cari blok hunian..."
                    />
                    <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />

                    {showBlockDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {filteredBlocks.length > 0 ? (
                          filteredBlocks.map((block) => (
                            <button
                              key={block}
                              type="button"
                              onClick={() => handleBlockSelection(block)}
                              className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100"
                            >
                              {block}
                            </button>
                          ))
                        ) : (
                          <div className="px-3 py-2 text-gray-500">
                            Tidak ada blok ditemukan
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="relative address-dropdown-container">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Alamat & No Rumah
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      value={
                        addressSearchTerm ||
                        (formData.alamat
                          ? `${formData.alamat} No. ${formData.no_rumah}`
                          : "")
                      }
                      onChange={(e) => {
                        setAddressSearchTerm(e.target.value);
                        setShowAddressDropdown(true);
                      }}
                      onFocus={() =>
                        selectedBlock && setShowAddressDropdown(true)
                      }
                      disabled={!selectedBlock}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 disabled:bg-gray-100"
                      placeholder={
                        selectedBlock
                          ? "Pilih alamat dan nomor rumah..."
                          : "Pilih blok terlebih dahulu"
                      }
                    />
                    <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />

                    {showAddressDropdown && selectedBlock && (
                      <div className="absolute z-10 w-full mt-1 bg-white border border-gray-300 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                        {filteredAddresses.length > 0 ? (
                          filteredAddresses.map((housing) => (
                            <button
                              key={`${housing.blok}-${housing.nomor_rumah}`}
                              type="button"
                              onClick={() => handleAddressSelection(housing)}
                              className="w-full px-3 py-2 text-left hover:bg-gray-100 focus:bg-gray-100"
                            >
                              <div className="font-medium">
                                {housing.alamat} No. {housing.nomor_rumah}
                              </div>
                              <div className="text-sm text-gray-500">
                                Status: {housing.status_hunian} | Pemilik:{" "}
                                {housing.pemilik}
                              </div>
                            </button>
                          ))
                        ) : (
                          <div className="px-3 py-2 text-gray-500">
                            Tidak ada alamat tersedia untuk blok ini
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    RT
                  </label>
                  <input
                    type="text"
                    value={userData?.RT || userData?.rt || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    RW
                  </label>
                  <input
                    type="text"
                    value={userData?.RW || userData?.rw || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kelurahan
                  </label>
                  <input
                    type="text"
                    value={userData?.Kelurahan || userData?.kelurahan || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kecamatan
                  </label>
                  <input
                    type="text"
                    value={userData?.kecamatan || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kabupaten/Kota
                  </label>
                  <input
                    type="text"
                    value={userData?.kabupaten_kota || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Provinsi
                  </label>
                  <input
                    type="text"
                    value={userData?.Provinsi || userData?.provinsi || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Negara
                  </label>
                  <input
                    type="text"
                    value={userData?.Negara || userData?.negara || ""}
                    readOnly
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-gray-100"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nama Kepala Keluarga
                  </label>
                  <input
                    type="text"
                    value={namaKepala}
                    onChange={(e) => {
                      const upperVal = toUpperNama(e.target.value);
                      setNamaKepala(upperVal);
                      setFormData((prev) => ({
                        ...prev,
                        nama_kepala_keluarga: upperVal,
                      }));
                    }}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 placeholder:normal-case"
                    placeholder="Masukkan nama kepala keluarga"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status KK
                  </label>
                  <select
                    value={formData.status_kk}
                    onChange={(e) =>
                      setFormData({ ...formData, status_kk: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="">Pilih Status</option>
                    <option value="Tetap">Tetap</option>
                    <option value="Kontrak">Kontrak</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal Daftar
                  </label>
                  <input
                    type="date"
                    value={formData.tanggal_daftar}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        tanggal_daftar: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                {formData.status_kk === "Kontrak" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Tanggal Akhir Tinggal
                    </label>
                    <input
                      type="date"
                      value={formData.tanggal_pindah}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          tanggal_pindah: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                )}

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Keterangan
                  </label>
                  <textarea
                    value={formData.keterangan}
                    onChange={(e) =>
                      setFormData({ ...formData, keterangan: e.target.value })
                    }
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Masukkan keterangan (opsional)"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Ganti Gambar Kartu Keluarga maks. 300KB
                  </label>
                  {formData.file_gambar && !newImage && (
                    <div className="mb-2">
                      <img
                        src={formData.file_gambar}
                        alt="Gambar Lama"
                        className="w-32 h-32 object-cover rounded-lg border"
                      />
                    </div>
                  )}
                  {newImage && (
                    <div className="mb-2">
                      <img
                        src={URL.createObjectURL(newImage)}
                        alt="Preview Gambar Baru"
                        className="w-32 h-32 object-cover rounded-lg border"
                      />
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setNewImage(e.target.files[0])}
                  />
                </div>

                {formData.status_kk === "Kontrak" && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Ganti Gambar Surat Kontrak maks. 300KB
                    </label>
                    {formData.file_surat_kontrak && !newContractImage && (
                      <div className="mb-2">
                        <img
                          src={
                            typeof formData.file_surat_kontrak === "string"
                              ? formData.file_surat_kontrak
                              : URL.createObjectURL(formData.file_surat_kontrak)
                          }
                          alt="Surat Kontrak Lama"
                          className="w-32 h-32 object-cover rounded-lg border"
                        />
                      </div>
                    )}
                    {newContractImage && (
                      <div className="mb-2">
                        <img
                          src={URL.createObjectURL(newContractImage)}
                          alt="Preview Surat Kontrak Baru"
                          className="w-32 h-32 object-cover rounded-lg border"
                        />
                      </div>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => setNewContractImage(e.target.files[0])}
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowEditModal(false);
                    setEditingKK(null);
                    resetForm();
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={loading}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {loading ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {showDetailModal && selectedKK && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-gray-900">
                  Detail Data KK
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    setShowDetailModal(false);
                    setSelectedKK(null);
                  }}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nomor KK
                  </label>
                  <p className="text-gray-900">{selectedKK.nomor_kk}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    No. WhatsApp / HP
                  </label>
                  <p className="text-gray-900 font-medium text-green-600">
                    {selectedKK.no_hp || "-"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal terbit KK
                  </label>
                  <p className="text-gray-900">{selectedKK.tanggal_terbit}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nama Kepala Keluarga
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.nama_kepala_keluarga}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Alamat
                  </label>
                  <p className="text-gray-900">{selectedKK.alamat}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Blok Hunian
                  </label>
                  <p className="text-gray-900">{selectedKK.blok_hunian}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    No Rumah
                  </label>
                  <p className="text-gray-900">{selectedKK.no_rumah}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    RT / RW
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.rt || "-"} / {selectedKK.rw || "-"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kelurahan
                  </label>
                  <p className="text-gray-900">{selectedKK.kelurahan || "-"}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kecamatan
                  </label>
                  <p className="text-gray-900">{selectedKK.kecamatan || "-"}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kabupaten/Kota
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.kabupaten_kota || "-"}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Provinsi
                  </label>
                  <p className="text-gray-900">{selectedKK.provinsi || "-"}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Negara
                  </label>
                  <p className="text-gray-900">{selectedKK.negara || "-"}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Status KK
                  </label>
                  <span
                    className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                      selectedKK.status_kk === "Tetap"
                        ? "bg-green-100 text-green-800"
                        : "bg-yellow-100 text-yellow-800"
                    }`}
                  >
                    {selectedKK.status_kk}
                  </span>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Jumlah Warga
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.jumlah_warga || 0}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal Daftar
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.tanggal_daftar_kk}
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Tanggal Pindah
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.tanggal_pindah || "-"}
                  </p>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Keterangan
                  </label>
                  <p className="text-gray-900">
                    {selectedKK.keterangan || "-"}
                  </p>
                </div>
                {selectedKK.file_gambar && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Gambar Kartu Keluarga
                    </label>
                    <img
                      src={selectedKK.file_gambar}
                      alt="Gambar KK"
                      className="mt-2 max-h-64 rounded border"
                    />
                  </div>
                )}
                {selectedKK.file_surat_kontrak && (
                  <div className="md:col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Gambar Surat Kontrak
                    </label>
                    <img
                      src={selectedKK.file_surat_kontrak}
                      alt="Gambar Surat Kontrak"
                      className="mt-2 max-h-64 rounded border"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={() => {
                    setShowDetailModal(false);
                    setSelectedKK(null);
                  }}
                  className="px-4 py-2 text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowDetailModal(false);
                    handleEdit(selectedKK);
                  }}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                >
                  Edit Data
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DataKKPage;