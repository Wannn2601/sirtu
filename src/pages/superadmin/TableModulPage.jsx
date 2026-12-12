"use client";

import { useState, useMemo, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus,
  Search,
  Edit,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
  Upload,
  RotateCcw,
} from "lucide-react";
import Swal from "sweetalert2";
import {
  useAppState,
  useAppDispatch,
  useAppContext,
} from "../../contexts/AppContext";

const mainContextModules = [
  { id_menu: "1.00", nama_modul: "Dashboard", url: "/dashboard", id_parent: null, icon: "Home", status: "aktif", no_urut: 1 },
  { id_menu: "2.00", nama_modul: "Superadmin", url: "/superadmin", id_parent: null, icon: "Shield", status: "aktif", no_urut: 2 },
  { id_menu: "2.01", nama_modul: "Table Modul", url: "/superadmin/table-modul", id_parent: "2.00", icon: "Table", status: "aktif" },
  { id_menu: "2.02", nama_modul: "Set Default Akses", url: "/superadmin/set-default-akses", id_parent: "2.00", icon: "Key", status: "aktif" },
  { id_menu: "2.03", nama_modul: "Kategori Usia", url: "/superadmin/kategori-usia", id_parent: "2.00", icon: "Calendar", status: "aktif" },
  { id_menu: "2.04", nama_modul: "Table Satuan Asset", url: "/superadmin/table-satuan-asset", id_parent: "2.00", icon: "Package", status: "aktif" },
  { id_menu: "2.05", nama_modul: "Table Pekerjaan", url: "/superadmin/table-pekerjaan", id_parent: "2.00", icon: "Briefcase", status: "aktif" },
  { id_menu: "2.06", nama_modul: "Jenis Surat", url: "/superadmin/jenis-surat", id_parent: "2.00", icon: "FileText", status: "aktif" },
  { id_menu: "3.00", nama_modul: "Pengaturan", url: "/pengaturan", id_parent: null, icon: "Settings", status: "aktif", no_urut: 3 },
  { id_menu: "3.01", nama_modul: "Pembuatan Kelompok Asset", url: "/pengaturan/kelompok-asset", id_parent: "3.00", icon: "Package", status: "aktif" },
  { id_menu: "3.02", nama_modul: "Pembuatan Jenis Asset", url: "/pengaturan/jenis-asset", id_parent: "3.00", icon: "Package", status: "aktif" },
  { id_menu: "3.03", nama_modul: "Pembuatan Dawis PKK", url: "/pengaturan/dawis-pkk", id_parent: "3.00", icon: "Users", status: "aktif" },
  { id_menu: "3.04", nama_modul: "Set RT RW", url: "/pengaturan/SetRTRW", id_parent: "3.00", icon: "Building", status: "aktif" },
  { id_menu: "4.00", nama_modul: "Secretariat", url: "/secretariat", id_parent: null, icon: "FileText", status: "aktif", no_urut: 4 },
  { id_menu: "4.01", nama_modul: "Data KK", url: "/secretariat/data-kk", id_parent: "4.00", icon: "Users", status: "aktif" },
  { id_menu: "4.02", nama_modul: "Data Warga", url: "/secretariat/data-warga", id_parent: "4.00", icon: "UserCheck", status: "aktif" },
  { id_menu: "4.03", nama_modul: "Pengurus RT", url: "/secretariat/pengurus-rt", id_parent: "4.00", icon: "Building", status: "aktif" },
  { id_menu: "4.04", nama_modul: "Pencatatan Surat", url: "/secretariat/pencatatan-surat", id_parent: "4.00", icon: "FileText", status: "aktif" },
  { id_menu: "4.05", nama_modul: "Data Anggota Dawis", url: "/secretariat/data-anggota-dawis", id_parent: "4.00", icon: "Users", status: "aktif" },
  { id_menu: "4.06", nama_modul: "Pengguna", url: "/secretariat/pengguna", id_parent: "4.00", icon: "Users", status: "aktif" },
  { id_menu: "4.07", nama_modul: "Kependudukan", url: "/secretariat/kependudukan", id_parent: "4.00", icon: "Users", status: "aktif" },
  { id_menu: "4.08", nama_modul: "Pembukaan", url: "/secretariat/pembukaan", id_parent: "4.00", icon: "BookOpen", status: "aktif" },
  { id_menu: "4.09", nama_modul: "E-Arsip Surat", url: "/secretariat/e-arsip-surat", id_parent: "4.00", icon: "Archive", status: "aktif" },
  { id_menu: "5.00", nama_modul: "Asset", url: "/asset", id_parent: null, icon: "Package", status: "aktif", no_urut: 5 },
  { id_menu: "5.01", nama_modul: "Pencatatan", url: "/asset/pencatatan", id_parent: "5.00", icon: "Edit", status: "aktif" },
  { id_menu: "5.02", nama_modul: "Pemakaian", url: "/asset/pemakaian", id_parent: "5.00", icon: "ArrowRightLeft", status: "aktif" },
  { id_menu: "5.03", nama_modul: "Penghapusan/Mutasi", url: "/asset/penghapusan-mutasi", id_parent: "5.00", icon: "Trash2", status: "aktif" },
  { id_menu: "6.00", nama_modul: "eOFFICE Pak RT", url: "/eoffice-pak-rt", id_parent: null, icon: "Briefcase", status: "aktif", no_urut: 6 },
  { id_menu: "6.01", nama_modul: "Approval Permohonan Dokumen", url: "/eoffice-pak-rt/approval-permohonan-dokumen", id_parent: "6.00", icon: "CheckCircle", status: "aktif" },
  { id_menu: "6.02", nama_modul: "Keringanan IUR", url: "/eoffice-pak-rt/keringanan-iur", id_parent: "6.00", icon: "DollarSign", status: "aktif" },
  { id_menu: "6.03", nama_modul: "Monitoring RT-Ku", url: "/eoffice-pak-rt/monitoring-rt-ku", id_parent: "6.00", icon: "Monitor", status: "aktif" },
  { id_menu: "6.04", nama_modul: "Laporan Tahunan", url: "/eoffice-pak-rt/laporan-tahunan", id_parent: "6.00", icon: "FileText", status: "aktif" },
  { id_menu: "6.05", nama_modul: "Set Pengurus RT & PKK", url: "/eoffice-pak-rt/set-pengurus-rt-pkk", id_parent: "6.00", icon: "Users", status: "aktif" },
  { id_menu: "6.06", nama_modul: "Buat Rekening Kegiatan", url: "/eoffice-pak-rt/buat-rekening-kegiatan", id_parent: "6.00", icon: "CreditCard", status: "aktif" },
  { id_menu: "6.07", nama_modul: "Buat Sub Rekening Kegiatan", url: "/eoffice-pak-rt/buat-sub-rekening-kegiatan", id_parent: "6.00", icon: "CreditCard", status: "aktif" },
  { id_menu: "6.08", nama_modul: "Data Hunian", url: "/eoffice-pak-rt/data-hunian", id_parent: "6.00", icon: "Home", status: "aktif" },
  { id_menu: "6.09", nama_modul: "Layanan Surat", url: "/eoffice-pak-rt/layanan-surat", id_parent: "6.00", icon: "FileText", status: "aktif" },
  { id_menu: "6.10", nama_modul: "Monitoring RT", url: "/eoffice-pak-rt/monitoring-rt", id_parent: "6.00", icon: "Monitor", status: "aktif" },
  { id_menu: "6.11", nama_modul: "Reward", url: "/eoffice-pak-rt/reward", id_parent: "6.00", icon: "CheckCircle", status: "aktif" },
  { id_menu: "6.12", nama_modul: "Kirim Berita", url: "/eoffice-pak-rt/kirim-berita", id_parent: "6.00", icon: "Info", status: "aktif" },
  { id_menu: "7.00", nama_modul: "Bendahara", url: "/bendahara", id_parent: null, icon: "DollarSign", status: "aktif", no_urut: 7 },
  { id_menu: "7.01", nama_modul: "Pencatatan/Pembukuan", url: "/bendahara/pencatatan-pembukuan", id_parent: "7.00", icon: "BookOpen", status: "aktif" },
  { id_menu: "7.02", nama_modul: "Mutasi/Hutang", url: "/bendahara/mutasi-hutang", id_parent: "7.00", icon: "ArrowRightLeft", status: "aktif" },
  { id_menu: "7.03", nama_modul: "IUR-KU", url: "/bendahara/iur-ku", id_parent: "7.00", icon: "Wallet", status: "aktif" },
  { id_menu: "7.04", nama_modul: "Set Iuran Warga", url: "/bendahara/set-iuran-warga", id_parent: "7.00", icon: "Settings", status: "aktif" },
  { id_menu: "8.00", nama_modul: "Usaha Mandiri", url: "/usaha-mandiri", id_parent: null, icon: "Store", status: "aktif", no_urut: 8 },
  { id_menu: "8.01", nama_modul: "Penjualan", url: "/usaha-mandiri/penjualan", id_parent: "8.00", icon: "ShoppingCart", status: "aktif" },
  { id_menu: "9.00", nama_modul: "Layanan Warga", url: "/layanan-warga", id_parent: null, icon: "Users", status: "aktif", no_urut: 9 },
  { id_menu: "9.01", nama_modul: "Permohonan Surat", url: "/layanan-warga/permohonan-surat", id_parent: "9.00", icon: "FileText", status: "aktif" },
  { id_menu: "10.00", nama_modul: "Pelaporan", url: "/pelaporan", id_parent: null, icon: "BarChart3", status: "aktif", no_urut: 10 },
  { id_menu: "10.01", nama_modul: "Iuran Warga", url: "/pelaporan/iuran-warga", id_parent: "10.00", icon: "DollarSign", status: "aktif" },
  { id_menu: "10.02", nama_modul: "Keuangan", url: "/pelaporan/keuangan", id_parent: "10.00", icon: "TrendingUp", status: "aktif" },
  { id_menu: "10.03", nama_modul: "History Warga", url: "/pelaporan/history-warga", id_parent: "10.00", icon: "History", status: "aktif" },
  { id_menu: "10.04", nama_modul: "E-Arsip/Agenda Surat", url: "/pelaporan/e-arsip-agenda-surat", id_parent: "10.00", icon: "Archive", status: "aktif" },
  { id_menu: "10.05", nama_modul: "Stok Okname Asset", url: "/pelaporan/stok-okname-asset", id_parent: "10.00", icon: "Package", status: "aktif" },
  { id_menu: "11.00", nama_modul: "About", url: "/about", id_parent: null, icon: "Info", status: "aktif", no_urut: 11 },
  { id_menu: "12.00", nama_modul: "Client Management", url: "/client", id_parent: null, icon: "Shield", status: "aktif", no_urut: 12 },
];

const pdfKkDataRT005RW008 = [
  { id_kk: "KK_RT005_RW008_001", alamat: "Merbau Raya", blok_hunian: "A", no_rumah: "316", nama_kepala_keluarga: "SLAMET RUDIANSAH", nomor_kk: "3374111507200004", no_hp: "", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_002", alamat: "Merbau Raya", blok_hunian: "A", no_rumah: "316", nama_kepala_keluarga: "YURIADI", nomor_kk: "3374011212055286", no_hp: "+6281326782683", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_003", alamat: "Merbau Raya", blok_hunian: "A", no_rumah: "317", nama_kepala_keluarga: "EDY SARDJONO", nomor_kk: "3374111312052646", no_hp: "+6285641137607", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_004", alamat: "Merbau Raya", blok_hunian: "A", no_rumah: "317", nama_kepala_keluarga: "HARDANTI WIDIHASTUTI", nomor_kk: "6472050711230012", no_hp: "", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_005", alamat: "Merbau Raya", blok_hunian: "A", no_rumah: "318", nama_kepala_keluarga: "MUHAMMAD HAFID", nomor_kk: "3374111412058249", no_hp: "+6282137508805", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_006", alamat: "Merbau Raya", blok_hunian: "A", no_rumah: "320", nama_kepala_keluarga: "UMAMAH", nomor_kk: "3374111412053759", no_hp: "+6283878385353", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_007", alamat: "Merbau Raya", blok_hunian: "B", no_rumah: "149", nama_kepala_keluarga: "KASIMIN", nomor_kk: "3374111412055564", no_hp: "+6281577770779", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_008", alamat: "Merbau Raya", blok_hunian: "B", no_rumah: "150", nama_kepala_keluarga: "WAWAN GUNAWAN UTAMA", nomor_kk: "3374111212054511", no_hp: "+6281514141456", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_009", alamat: "Merbau Raya", blok_hunian: "B", no_rumah: "151", nama_kepala_keluarga: "RUKMINI", nomor_kk: "3374110602130011", no_hp: "+6282329656150", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_010", alamat: "Merbau Raya", blok_hunian: "B", no_rumah: "153", nama_kepala_keluarga: "ESTIONO KUSBEKTI PUTRO", nomor_kk: "3374112311060007", no_hp: "+6281325575735", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_011", alamat: "Merbau Raya", blok_hunian: "B", no_rumah: "157", nama_kepala_keluarga: "SLAMET", nomor_kk: "3374111412051560", no_hp: "+6285225935582", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_012", alamat: "Merbau Selatan Dalam", blok_hunian: "C", no_rumah: "321", nama_kepala_keluarga: "KOESHARYANTO", nomor_kk: "3374111512055485", no_hp: "089614195189", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_013", alamat: "Merbau Selatan Dalam", blok_hunian: "C", no_rumah: "322", nama_kepala_keluarga: "GRESSA GEMILANG", nomor_kk: "337403290311006", no_hp: "+628121558805", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_014", alamat: "Merbau Selatan Dalam", blok_hunian: "C", no_rumah: "323", nama_kepala_keluarga: "RISKA ARDIARTA", nomor_kk: "3374111301230005", no_hp: "", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_015", alamat: "Merbau Selatan Dalam", blok_hunian: "C", no_rumah: "323", nama_kepala_keluarga: "YUSTINUS ARIOTO UTOMO", nomor_kk: "3374111412058630", no_hp: "+6285865952103", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_016", alamat: "Merbau Selatan Dalam", blok_hunian: "C", no_rumah: "325", nama_kepala_keluarga: "SATRIO PINADITO", nomor_kk: "3374113107130001", no_hp: "+6281310967773", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_017", alamat: "Merbau Selatan Dalam", blok_hunian: "D", no_rumah: "171", nama_kepala_keluarga: "RUSTIYAMTA", nomor_kk: "3374111212059621", no_hp: "081284582628", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_018", alamat: "Merbau Selatan Dalam", blok_hunian: "D", no_rumah: "172", nama_kepala_keluarga: "NETTY APRILIASTUTI", nomor_kk: "3374110307190003", no_hp: "+628112701012", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_019", alamat: "Merbau Selatan Dalam", blok_hunian: "D", no_rumah: "172", nama_kepala_keluarga: "WAHYU SRI INDIYAH", nomor_kk: "337411512050106", no_hp: "", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_020", alamat: "Merbau Selatan Dalam", blok_hunian: "D", no_rumah: "174", nama_kepala_keluarga: "ANUGERAH BAGUS ANANDIKA", nomor_kk: "3374110607200005", no_hp: "082111127274", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_021", alamat: "Merbau Selatan Dalam", blok_hunian: "D", no_rumah: "175", nama_kepala_keluarga: "TRIBIYATI", nomor_kk: "33741115120522506", no_hp: "+6285713507110", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_022", alamat: "Merbau Selatan Dalam I", blok_hunian: "D", no_rumah: "176", nama_kepala_keluarga: "SRI HANDAYANI", nomor_kk: "3374111403180007", no_hp: "", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_023", alamat: "Merbau Selatan Dalam", blok_hunian: "D", no_rumah: "177", nama_kepala_keluarga: "DIDID PRAWIRADIKARTA", nomor_kk: "3373042608130005", no_hp: "081234934556", status_kk: "Kontrak", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_024", alamat: "Merbau Selatan Dalam", blok_hunian: "D", no_rumah: "178", nama_kepala_keluarga: "DJUHADI S", nomor_kk: "3374111412057624", no_hp: "085640220054", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_025", alamat: "Merbau Selatan Dalam", blok_hunian: "D", no_rumah: "178", nama_kepala_keluarga: "SANDRA SUKMANAHADI", nomor_kk: "33741111005170006", no_hp: "", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_026", alamat: "Merbau Selatan Dalam", blok_hunian: "D", no_rumah: "180", nama_kepala_keluarga: "DICKY", nomor_kk: "3374111412055160", no_hp: "08156586622", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_027", alamat: "Merbau Selatan Dalam", blok_hunian: "D", no_rumah: "180", nama_kepala_keluarga: "RAGABI REZA NEKTARA", nomor_kk: "3374110309200005", no_hp: "", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_028", alamat: "Merbau Selatan Dalam", blok_hunian: "E", no_rumah: "193", nama_kepala_keluarga: "IRWAN", nomor_kk: "3374111207070009", no_hp: "081326799288", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_029", alamat: "Merbau Selatan Dalam", blok_hunian: "E", no_rumah: "194", nama_kepala_keluarga: "ARIS WARSITO", nomor_kk: "3374111212053719", no_hp: "+6282224485424", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_030", alamat: "Merbau Selatan Dalam", blok_hunian: "E", no_rumah: "194", nama_kepala_keluarga: "DIAN YUNITA SARI", nomor_kk: "3374110301120019", no_hp: "+6282136640216", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_031", alamat: "Merbau Selatan Dalam", blok_hunian: "E", no_rumah: "195", nama_kepala_keluarga: "WAHYU CANDRA TAMA", nomor_kk: "33741130906230005", no_hp: "", status_kk: "Kontrak", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_032", alamat: "Merbau Selatan Dalam", blok_hunian: "E", no_rumah: "197", nama_kepala_keluarga: "TITIK ULFAH", nomor_kk: "3374112310190001", no_hp: "+6282133309344", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
  { id_kk: "KK_RT005_RW008_033", alamat: "Merbau Selatan Dalam", blok_hunian: "E", no_rumah: "199", nama_kepala_keluarga: "DJUNAEDI", nomor_kk: "3374111412051511", no_hp: "+628156639553", status_kk: "Tetap", keterangan: "", rt: "005", rw: "008", kelurahan: "PADANGSARI", kabupaten_kota: "SEMARANG", jumlah_warga: 0 },
];

const TableModulPage = () => {
  const { state } = useAppState();
  const dispatch = useAppDispatch();
  const { firestoreService, refreshModulesFromFirebase } = useAppContext();

  const modules = state?.modul?.modules || [];
  const loading = state?.modul?.loading || false;

  const [showModal, setShowModal] = useState(false);
  const [editingModule, setEditingModule] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage] = useState(10);
  const [formData, setFormData] = useState({
    parent: "none",
    no_urut: "",
    id_menu: "",
    nama_modul: "",
    url: "",
    icon: null,
    status: "aktif",
  });

  const dummyModules = mainContextModules;

  const comprehensiveDummyData = {
    users: [
      { id: 1, username: "superadmin", password: "admin123", nama: "Super Administrator", level: "superadmin", status: "aktif" },
      { id: 2, username: "pakrt", password: "pakrt123", nama: "Pak RT", level: "pak rt", status: "aktif" },
      { id: 3, username: "ketuapkk", password: "ketuapkk123", nama: "Ketua PKK", level: "ketua pkk", status: "aktif" },
      { id: 4, username: "bendahara", password: "bendahara123", nama: "Bendahara RT", level: "bendahara", status: "aktif" },
      { id: 5, username: "pengurus1", password: "pengurus123", nama: "Pengurus RT 1", level: "pengurus", status: "aktif" },
      { id: 6, username: "warga1", password: "warga123", nama: "Warga 1", level: "warga", status: "aktif" },
    ],
    ageCategories: [
      { id: 1, kategori: "Balita", dari: 0, sampai: 5 },
      { id: 2, kategori: "Anak-anak", dari: 6, sampai: 12 },
      { id: 3, kategori: "Remaja", dari: 13, sampai: 17 },
      { id: 4, kategori: "Dewasa", dari: 18, sampai: 59 },
      { id: 5, kategori: "Lansia", dari: 60, sampai: 100 },
    ],
    kk: pdfKkDataRT005RW008,
    warga: [
      {
        id_warga: "A01-01.01",
        nama: "Budi Santoso",
        nik: "3201011234567890",
        id_kk: "A01-01",
        nama_kepala_keluarga: "Budi Santoso",
        no_kk: "3201012345678901",
        status_kependudukan: "Penduduk Tetap",
        alamat_tinggal: "Jl. Mawar No. 1",
        hubungan_kk: "Kepala Keluarga",
        status_dalam_keluarga: "Suami",
        tempat_lahir: "Jakarta",
        tanggal_lahir: "1985-05-15",
        agama: "Islam",
        pekerjaan: "Pegawai Swasta",
        tanggal_register: "2023-01-15",
        status_domisili: "Tinggal",
        no_telepon: "+628123456789",
        alamat_lain: "",
        tanggal_selesai_tinggal: null,
        status_warga: "Aktif",
      },
      {
        id_warga: "A01-01.02",
        nama: "Sari Santoso",
        nik: "3201011234567891",
        id_kk: "A01-01",
        nama_kepala_keluarga: "Budi Santoso",
        no_kk: "3201012345678901",
        status_kependudukan: "Penduduk Tetap",
        alamat_tinggal: "Jl. Mawar No. 1",
        hubungan_kk: "Istri",
        status_dalam_keluarga: "Istri",
        tempat_lahir: "Bandung",
        tanggal_lahir: "1987-08-20",
        agama: "Islam",
        pekerjaan: "Ibu Rumah Tangga",
        tanggal_register: "2023-01-15",
        status_domisili: "Tinggal",
        no_telepon: "+628123456790",
        alamat_lain: "",
        tanggal_selesai_tinggal: null,
        status_warga: "Aktif",
      },
    ],
    pekerjaan: [
      { id: 1, nama_pekerjaan: "Pegawai Swasta", status: "Aktif" },
      { id: 2, nama_pekerjaan: "PNS", status: "Aktif" },
      { id: 3, nama_pekerjaan: "TNI/POLRI", status: "Aktif" },
      { id: 4, nama_pekerjaan: "Wiraswasta", status: "Aktif" },
      { id: 5, nama_pekerjaan: "Guru", status: "Aktif" },
      { id: 6, nama_pekerjaan: "Dokter", status: "Aktif" },
      { id: 7, nama_pekerjaan: "Perawat", status: "Aktif" },
      { id: 8, nama_pekerjaan: "Petani", status: "Aktif" },
      { id: 9, nama_pekerjaan: "Buruh", status: "Aktif" },
      { id: 10, nama_pekerjaan: "Ibu Rumah Tangga", status: "Aktif" },
    ],
    kelompokAssets: [
      { id: "KLP001", nama: "Peralatan Kantor", keterangan: "Peralatan untuk administrasi RT", status: "Aktif" },
      { id: "KLP002", nama: "Peralatan Kebersihan", keterangan: "Alat-alat kebersihan lingkungan", status: "Aktif" },
      { id: "KLP003", nama: "Peralatan Keamanan", keterangan: "Peralatan untuk keamanan RT", status: "Aktif" },
      { id: "KLP004", nama: "Infrastruktur", keterangan: "Bangunan dan infrastruktur RT", status: "Aktif" },
      { id: "KLP005", nama: "Kendaraan", keterangan: "Kendaraan operasional RT", status: "Aktif" },
    ],
    jenisAssets: [
      { id: "JNS001", id_jenis_aset: "KLP001.001", kelompok_id: "KLP001", kelompok_nama: "Peralatan Kantor", nama: "Komputer Desktop", satuan: "Unit", status: "Aktif" },
      { id: "JNS002", id_jenis_aset: "KLP001.002", kelompok_id: "KLP001", kelompok_nama: "Peralatan Kantor", nama: "Printer", satuan: "Unit", status: "Aktif" },
    ],
    iurRates: [
      { id: 1, bulan_berlaku: "Januari 2025", dasar_hukum: "SK RT No. 001/2025", besaran_iuran: 15000, tanggal_berlaku: "2025-01-01", status: "aktif" },
      { id: 2, bulan_berlaku: "Februari 2025", dasar_hukum: "SK RT No. 002/2025", besaran_iuran: 15000, tanggal_berlaku: "2025-02-01", status: "aktif" },
    ],
  };

  const parentModules = modules.filter((m) => !m.id_parent);

  useEffect(() => {
    const loadModules = async () => {
      try {
        await refreshModulesFromFirebase();
      } catch (error) {
        console.error("Error loading modules:", error);
      }
    };

    loadModules();
  }, [refreshModulesFromFirebase]);

  const upsertCollectionItems = async (collectionName, items, matchFn) => {
    if (!Array.isArray(items) || items.length === 0) return 0;

    let existing = [];
    if (typeof firestoreService.getAll === "function") {
      try {
        existing = (await firestoreService.getAll(collectionName)) || [];
      } catch (_) {
        existing = [];
      }
    }

    const now = new Date();
    const todayStr = now.toISOString().split("T")[0];
    let processed = 0;

    for (const item of items) {
      try {
        const matchedDoc = existing.find((doc) => matchFn(doc, item));
        const basePayload =
          collectionName === "kkData"
            ? {
                tanggal_terbit: item.tanggal_terbit || "",
                tanggal_daftar_kk: item.tanggal_daftar_kk || todayStr,
                tanggal_pindah: item.tanggal_pindah || null,
                file_gambar: item.file_gambar || null,
                file_surat_kontrak: item.file_surat_kontrak || null,
                kecamatan: item.kecamatan || "",
                provinsi: item.provinsi || "",
                negara: item.negara || "",
                ...item,
                updatedAt: now,
              }
            : {
                ...item,
                updatedAt: now,
              };

        const docId =
          matchedDoc && matchedDoc.id !== undefined && matchedDoc.id !== null
            ? String(matchedDoc.id).trim()
            : "";

        if (docId) {
          if (
            collectionName === "modules" &&
            typeof firestoreService.updateModule === "function"
          ) {
            await firestoreService.updateModule(docId, basePayload);
          } else if (typeof firestoreService.update === "function") {
            await firestoreService.update(collectionName, docId, basePayload);
          }
          processed += 1;
          continue;
        }

        const createPayload = {
          ...basePayload,
          createdAt: now,
        };

        if (
          collectionName === "modules" &&
          typeof firestoreService.addModule === "function"
        ) {
          await firestoreService.addModule(createPayload);
        } else {
          await firestoreService.add(collectionName, createPayload);
        }
        processed += 1;
      } catch (itemError) {
        console.warn(
          `Skip/retry item on ${collectionName}:`,
          item,
          itemError?.message || itemError
        );
      }
    }

    return processed;
  };

  const handleForceRestoreFullDataset = async () => {
    const result = await Swal.fire({
      title: "Paksa Kirim & Restore Penuh?",
      text: "Seluruh modul (57 modul), 33 data KK RT 005 / RW 008, warga, pengguna, kategori usia, pekerjaan, kelompok aset, jenis aset, dan tarif IUR akan dikirim dan disinkronkan penuh ke Firebase.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#16a34a",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Ya, Kirim & Restore Penuh",
      cancelButtonText: "Batal",
    });

    if (!result.isConfirmed) return;

    try {
      Swal.fire({
        title: "Mengirim & Merestore Seluruh Data...",
        text: "Mohon tunggu, sedang menulis seluruh data ke Firebase",
        allowOutsideClick: false,
        didOpen: () => Swal.showLoading(),
      });

      let totalProcessed = 0;

      totalProcessed += await upsertCollectionItems(
        "modules",
        mainContextModules,
        (doc, item) =>
          String(doc.id_menu || "").trim() === String(item.id_menu || "").trim() ||
          String(doc.url || "").trim() === String(item.url || "").trim()
      );

      totalProcessed += await upsertCollectionItems(
        "kkData",
        pdfKkDataRT005RW008,
        (doc, item) =>
          String(doc.nomor_kk || "").trim() === String(item.nomor_kk || "").trim()
      );

      totalProcessed += await upsertCollectionItems(
        "users",
        comprehensiveDummyData.users,
        (doc, item) =>
          String(doc.username || "").trim() === String(item.username || "").trim()
      );

      totalProcessed += await upsertCollectionItems(
        "ageCategories",
        comprehensiveDummyData.ageCategories,
        (doc, item) =>
          String(doc.kategori || "").trim() === String(item.kategori || "").trim()
      );

      totalProcessed += await upsertCollectionItems(
        "wargaData",
        comprehensiveDummyData.warga,
        (doc, item) =>
          String(doc.nik || "").trim() === String(item.nik || "").trim()
      );

      totalProcessed += await upsertCollectionItems(
        "pekerjaan",
        comprehensiveDummyData.pekerjaan,
        (doc, item) =>
          String(doc.nama_pekerjaan || "").trim() ===
          String(item.nama_pekerjaan || "").trim()
      );

      totalProcessed += await upsertCollectionItems(
        "kelompokAssets",
        comprehensiveDummyData.kelompokAssets,
        (doc, item) => String(doc.id || "").trim() === String(item.id || "").trim()
      );

      totalProcessed += await upsertCollectionItems(
        "jenisAssets",
        comprehensiveDummyData.jenisAssets,
        (doc, item) =>
          String(doc.id_jenis_aset || "").trim() ===
          String(item.id_jenis_aset || "").trim()
      );

      totalProcessed += await upsertCollectionItems(
        "iurRates",
        comprehensiveDummyData.iurRates,
        (doc, item) =>
          String(doc.bulan_berlaku || "").trim() ===
          String(item.bulan_berlaku || "").trim()
      );

      await refreshModulesFromFirebase();
      window.dispatchEvent(new CustomEvent("modulesUpdated"));

      Swal.fire({
        icon: "success",
        title: "Berhasil!",
        text: `${totalProcessed} item data telah diproses dan disinkronkan penuh ke Firebase.`,
        timer: 2500,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Error force restoring full dataset:", error);
      Swal.fire({
        icon: "error",
        title: "Gagal!",
        text: error?.message || "Terjadi kesalahan saat merestore data ke Firebase",
      });
    }
  };

  const handleSendDummyData = async () => {
    const result = await Swal.fire({
      title: "Kirim Data Dummy Lengkap",
      text: "Apakah Anda yakin ingin mengirim semua data dummy lengkap ke Firebase? Ini akan mengirim modules, users, KK, warga, assets, dan data lainnya.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Ya, Kirim Semua",
      cancelButtonText: "Batal",
    });

    if (result.isConfirmed) {
      try {
        Swal.fire({
          title: "Mengirim Data Lengkap...",
          text: "Mohon tunggu, sedang mengirim semua data dummy ke Firebase",
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          },
        });

        const allDummyData = {
          modules: dummyModules,
          users: comprehensiveDummyData.users,
          ageCategories: comprehensiveDummyData.ageCategories,
          kkData: comprehensiveDummyData.kk,
          wargaData: comprehensiveDummyData.warga,
          pekerjaan: comprehensiveDummyData.pekerjaan,
          kelompokAssets: comprehensiveDummyData.kelompokAssets,
          jenisAssets: comprehensiveDummyData.jenisAssets,
          iurRates: comprehensiveDummyData.iurRates,
        };

        const results = await firestoreService.syncDummyData(allDummyData);

        let totalSent = 0;
        Object.values(results).forEach((collection) => {
          if (Array.isArray(collection)) {
            totalSent += collection.length;
          }
        });

        await refreshModulesFromFirebase();
        window.dispatchEvent(new CustomEvent("modulesUpdated"));

        Swal.fire({
          icon: "success",
          title: "Berhasil!",
          text: `${totalSent} data dummy berhasil dikirim ke Firebase`,
          timer: 3000,
          showConfirmButton: false,
        });
      } catch (error) {
        console.error("Error sending comprehensive dummy data:", error);
        Swal.fire({
          icon: "error",
          title: "Gagal!",
          text: error.message || "Terjadi kesalahan saat mengirim data dummy",
        });
      }
    }
  };

  useEffect(() => {
    if (formData.parent !== "none" && !editingModule) {
      const parentModule = modules.find((m) => m.id_menu === formData.parent);
      if (parentModule) {
        const parentUrl = parentModule.url.endsWith("/")
          ? parentModule.url
          : parentModule.url + "/";

        setFormData((prev) => ({
          ...prev,
          url: parentUrl,
        }));
      }
    }
  }, [formData.parent, modules, editingModule]);

  const filteredModules = useMemo(() => {
    if (!modules || modules.length === 0) {
      return [];
    }

    return modules
      .filter((module) => {
        const nama = module?.nama_modul?.toLowerCase() || "";
        const url = module?.url?.toLowerCase() || "";
        const id = module?.id_menu || "";

        return (
          nama.includes(searchTerm.toLowerCase()) ||
          url.includes(searchTerm.toLowerCase()) ||
          id.includes(searchTerm)
        );
      })
      .sort((a, b) => {
        if (a.id_menu !== b.id_menu) {
          return Number.parseFloat(a.id_menu) - Number.parseFloat(b.id_menu);
        }
        return a.status === "aktif" ? -1 : 1;
      });
  }, [modules, searchTerm]);

  const totalPages = Math.ceil(filteredModules.length / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedModules = filteredModules.slice(
    startIndex,
    startIndex + itemsPerPage
  );

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      const allowedTypes = [
        "image/jpeg",
        "image/jpg",
        "image/png",
        "image/gif",
        "image/svg+xml",
      ];
      if (!allowedTypes.includes(file.type)) {
        Swal.fire({
          icon: "error",
          title: "Format File Tidak Valid",
          text: "Hanya file gambar (JPG, PNG, GIF, SVG) yang diperbolehkan",
        });
        return;
      }

      if (file.size > 2 * 1024 * 1024) {
        Swal.fire({
          icon: "error",
          title: "File Terlalu Besar",
          text: "Ukuran file maksimal 2MB",
        });
        return;
      }

      setFormData((prev) => ({
        ...prev,
        icon: file,
      }));
    }
  };

  const resetForm = () => {
    setFormData({
      parent: "none",
      no_urut: "",
      id_menu: "",
      nama_modul: "",
      url: "",
      icon: null,
      status: "aktif",
    });
    setEditingModule(null);
  };

  const handleAddModule = () => {
    setShowModal(true);
    resetForm();
  };

  const handleEditModule = (module) => {
    setEditingModule({ ...module, firebaseId: module.id });
    setFormData({
      parent: module.id_parent || "none",
      no_urut: module.no_urut || "",
      id_menu: module.id_menu || "",
      nama_modul: module.nama_modul,
      url: module.url,
      icon: module.icon,
      status: module.status,
    });
    setShowModal(true);
  };

  const generateModuleId = () => {
    if (formData.parent === "none") {
      const parentIds = modules
        .filter((m) => !m.id_parent)
        .map((m) => Number.parseInt(m.id_menu))
        .filter((id) => !isNaN(id))
        .sort((a, b) => a - b);

      let nextId = 1;
      for (const id of parentIds) {
        if (id === nextId) {
          nextId++;
        } else {
          break;
        }
      }
      return nextId.toString().padStart(2, "0") + ".00";
    } else {
      const parentId = formData.parent;
      const childModules = modules
        .filter((m) => m.id_parent === parentId)
        .map((m) => {
          const parts = m.id_menu.split(".");
          return parts.length > 1 ? Number.parseInt(parts[1]) : 0;
        })
        .filter((id) => !isNaN(id))
        .sort((a, b) => a - b);

      let nextSubId = 1;
      for (const id of childModules) {
        if (id === nextSubId) {
          nextSubId++;
        } else {
          break;
        }
      }

      const parentParts = parentId.split(".");
      return parentParts[0] + "." + nextSubId.toString().padStart(2, "0");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.nama_modul.trim()) {
      Swal.fire("Error!", "Nama modul wajib diisi!", "error");
      return;
    }

    try {
      const trimmedIdMenu = String(formData.id_menu || "").trim();
      const moduleData = {
        id_parent: formData.parent === "none" ? null : formData.parent,
        nama_modul: formData.nama_modul,
        url: formData.url,
        icon:
          formData.icon instanceof File
            ? formData.icon.name
            : formData.icon || "Archive",
        status: formData.status,
        no_urut: formData.no_urut || "",
        ...(trimmedIdMenu ? { id_menu: trimmedIdMenu } : {}),
      };

      if (editingModule) {
        const oldIdMenu = String(editingModule.id_menu || "").trim();
        const oldUrl = String(editingModule.url || "").trim();

        if (editingModule.id_parent !== moduleData.id_parent) {
          if (moduleData.id_parent) {
            const newParent = modules.find(
              (m) => m.id_menu === moduleData.id_parent
            );
            if (newParent) {
              const parentUrl = newParent.url.endsWith("/")
                ? newParent.url
                : newParent.url + "/";
              const currentModuleName = moduleData.url.split("/").pop() || "";
              moduleData.url = parentUrl + currentModuleName;

              const parentParts = newParent.id_menu.split(".");
              const childModules = modules
                .filter((m) => m.id_parent === moduleData.id_parent)
                .map((m) => {
                  const parts = m.id_menu.split(".");
                  return parts.length > 1 ? Number.parseInt(parts[1]) : 0;
                })
                .filter((id) => !isNaN(id))
                .sort((a, b) => a - b);

              let nextSubId = 1;
              for (const id of childModules) {
                if (id === nextSubId) {
                  nextSubId++;
                } else {
                  break;
                }
              }

              moduleData.id_menu =
                parentParts[0] + "." + nextSubId.toString().padStart(2, "0");
            }
          } else {
            const currentModuleName = moduleData.url.split("/").pop() || "";
            moduleData.url = "/" + currentModuleName;

            const parentIds = modules
              .filter((m) => !m.id_parent)
              .map((m) => Number.parseInt(m.id_menu))
              .filter((id) => !isNaN(id))
              .sort((a, b) => a - b);

            let nextId = 1;
            for (const id of parentIds) {
              if (id === nextId) {
                nextId++;
              } else {
                break;
              }
            }
            moduleData.id_menu = nextId.toString().padStart(2, "0") + ".00";
          }
        }

        const newIdMenu = String(moduleData.id_menu || oldIdMenu).trim();
        moduleData.id_menu = newIdMenu;

        await firestoreService.updateModule(editingModule.id, moduleData);

        // Jika id_menu parent berubah, update semua sub menu yang id_parent-nya mengarah ke oldIdMenu
        if (oldIdMenu && newIdMenu && newIdMenu !== oldIdMenu) {
          const newParentPrefix = newIdMenu.split(".")[0];
          const newUrlBase = String(moduleData.url || "").replace(/\/+$/, "");
          const oldUrlBase = oldUrl.replace(/\/+$/, "");

          const childModulesToUpdate = modules.filter(
            (m) =>
              m.id !== editingModule.id &&
              String(m.id_parent || "").trim() === oldIdMenu
          );

          for (let i = 0; i < childModulesToUpdate.length; i++) {
            const child = childModulesToUpdate[i];
            const childParts = String(child.id_menu || "").split(".");
            const parsedSubNum =
              childParts.length > 1 ? Number.parseInt(childParts[1], 10) : NaN;
            const subNum = !isNaN(parsedSubNum) && parsedSubNum > 0 ? parsedSubNum : i + 1;
            const updatedChildIdMenu = `${newParentPrefix}.${String(subNum).padStart(2, "0")}`;

            let updatedChildUrl = child.url || "";
            if (oldUrlBase && updatedChildUrl.startsWith(oldUrlBase + "/")) {
              updatedChildUrl = newUrlBase + updatedChildUrl.slice(oldUrlBase.length);
            }

            await firestoreService.updateModule(child.id, {
              id_parent: newIdMenu,
              id_menu: updatedChildIdMenu,
              url: updatedChildUrl,
            });
          }
        }
      } else {
        moduleData.id_menu = moduleData.id_menu || generateModuleId();
        await firestoreService.addModule(moduleData);
      }

      await refreshModulesFromFirebase();

      setTimeout(() => {
        window.dispatchEvent(new CustomEvent("modulesUpdated"));
        if (editingModule) {
          window.location.reload();
        }
      }, 500);

      setShowModal(false);
      resetForm();

      Swal.fire({
        icon: "success",
        title: "Berhasil!",
        text: `Modul berhasil ${editingModule ? "diubah" : "ditambahkan"}!`,
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (err) {
      console.error("Error saving module:", err);
      Swal.fire("Error!", err.message, "error");
    }
  };

  const handleDeleteModule = async (module) => {
    const result = await Swal.fire({
      title: "Konfirmasi Hapus",
      text: `Apakah Anda yakin ingin menghapus modul "${module.nama_modul}"?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#22c55e",
      confirmButtonText: "Ya, Hapus",
      cancelButtonText: "Batal",
    });

    if (result.isConfirmed) {
      try {
        await firestoreService.deleteModule(module.id);
        await refreshModulesFromFirebase();

        setTimeout(() => {
          window.dispatchEvent(new CustomEvent("modulesUpdated"));
        }, 500);

        Swal.fire({
          icon: "success",
          title: "Berhasil!",
          text: "Modul berhasil dihapus",
          timer: 2000,
          showConfirmButton: false,
        });
      } catch (error) {
        console.error("Error deleting module:", error);
        Swal.fire({
          icon: "error",
          title: "Gagal!",
          text: "Terjadi kesalahan saat menghapus modul",
        });
      }
    }
  };

  const handleCancel = async () => {
    const result = await Swal.fire({
      title: "Konfirmasi Batal",
      text: "Apakah Anda yakin ingin membatalkan? Data yang diinput akan hilang.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Ya, Batal",
      cancelButtonText: "Tidak",
    });

    if (result.isConfirmed) {
      setShowModal(false);
      resetForm();
    }
  };

  return (
    <div className="space-y-6 max-w-full overflow-hidden">
      <div className="bg-white rounded-lg shadow-sm p-4 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-gray-800 mb-2">
              Table Modul
            </h1>
            <p className="text-sm md:text-base text-gray-600">
              Kelola modul dan submenu sistem
            </p>
          </div>
          <div className="mt-4 md:mt-0 flex flex-wrap gap-2">
            {/* <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleForceRestoreFullDataset}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors duration-200 text-sm md:text-base"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Paksa Kirim &amp; Restore Penuh</span>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleSendDummyData}
              className="bg-blue-500 hover:bg-blue-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors duration-200 text-sm md:text-base"
            >
              <Upload className="w-4 h-4" />
              <span>Kirim Data Dummy Lengkap</span>
            </motion.button> */}
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={handleAddModule}
              className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors duration-200 text-sm md:text-base"
            >
              <Plus className="w-4 h-4" />
              <span>Tambah Modul</span>
            </motion.button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm p-4 md:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0">
          <div className="relative flex-1 max-w-md">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
            <input
              type="text"
              placeholder="Cari modul..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm md:text-base"
            />
          </div>
          <div className="text-xs md:text-sm text-gray-600">
            Menampilkan {startIndex + 1}-
            {Math.min(startIndex + itemsPerPage, filteredModules.length)} dari{" "}
            {filteredModules.length} data
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-red-500 mx-auto"></div>
            <p className="mt-2 text-gray-600">Memuat data...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-3 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ID Menu
                  </th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Nama Modul
                  </th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    URL
                  </th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    ID Parent
                  </th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Icon
                  </th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredModules.length === 0 ? (
                  <tr>
                    <td
                      colSpan="7"
                      className="px-6 py-8 text-center text-gray-500"
                    >
                      {modules.length === 0 ? (
                        <div>
                          <p className="text-lg font-medium">
                            Tidak ada data modul
                          </p>
                          <p className="text-sm mt-1">
                            Klik &quot;Paksa Kirim &amp; Restore Penuh&quot; untuk
                            memulihkan modul, 33 data KK, dan data sistem ke
                            Firebase
                          </p>
                        </div>
                      ) : (
                        "Tidak ada data yang sesuai dengan pencarian"
                      )}
                    </td>
                  </tr>
                ) : (
                  paginatedModules.map((module) => (
                    <motion.tr
                      key={module.id || module.id_menu}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="hover:bg-gray-50"
                    >
                      <td className="px-3 md:px-6 py-4 whitespace-nowrap text-xs md:text-sm font-medium text-gray-900">
                        {module.id_menu}
                      </td>
                      <td className="px-3 md:px-6 py-4 whitespace-nowrap text-xs md:text-sm text-gray-900">
                        {module.nama_modul}
                      </td>
                      <td className="px-3 md:px-6 py-4 whitespace-nowrap text-xs md:text-sm text-gray-500">
                        {module.url}
                      </td>
                      <td className="px-3 md:px-6 py-4 whitespace-nowrap text-xs md:text-sm text-gray-500">
                        {module.id_parent || "-"}
                      </td>
                      <td className="px-3 md:px-6 py-4 whitespace-nowrap text-xs md:text-sm text-gray-500">
                        {module.icon}
                      </td>
                      <td className="px-3 md:px-6 py-4 whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            module.status === "aktif"
                              ? "bg-green-100 text-green-800"
                              : "bg-red-100 text-red-800"
                          }`}
                        >
                          {module.status}
                        </span>
                      </td>
                      <td className="px-3 md:px-6 py-4 whitespace-nowrap text-sm font-medium space-x-2">
                        <button
                          onClick={() => handleEditModule(module)}
                          className="text-blue-600 hover:text-blue-900 p-1 rounded"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteModule(module)}
                          className="text-red-600 hover:text-red-900 p-1 rounded"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="bg-white px-4 py-3 border-t border-gray-200 sm:px-6">
            <div className="flex items-center justify-between">
              <button
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                disabled={currentPage === 1}
                className="relative inline-flex items-center px-2 py-2 rounded-l-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex space-x-1">
                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`relative inline-flex items-center px-4 py-2 border text-sm font-medium ${
                        currentPage === page
                          ? "bg-blue-50 border-blue-500 text-blue-600"
                          : "bg-white border-gray-300 text-gray-500 hover:bg-gray-50"
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}
              </div>

              <button
                onClick={() =>
                  setCurrentPage((prev) => Math.min(prev + 1, totalPages))
                }
                disabled={currentPage === totalPages}
                className="relative inline-flex items-center px-2 py-2 rounded-r-md border border-gray-300 bg-white text-sm font-medium text-gray-500 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white rounded-lg shadow-xl w-full max-w-md max-h-[90vh] overflow-y-auto"
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-4">
                  <h2 className="text-xl font-semibold text-gray-800">
                    {editingModule ? "Edit Modul" : "Tambah Modul"}
                  </h2>
                  <button
                    onClick={() => setShowModal(false)}
                    className="text-gray-400 hover:text-gray-600"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Parent
                    </label>
                    <select
                      name="parent"
                      value={formData.parent}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="none">None</option>
                      {parentModules.map((module) => (
                        <option key={module.id_menu} value={module.id_menu}>
                          {module.nama_modul}
                        </option>
                      ))}
                    </select>
                  </div>

                  {formData.parent === "none" && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        No Urut
                      </label>
                      <input
                        type="number"
                        name="no_urut"
                        value={formData.no_urut}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        required
                      />
                    </div>
                  )}

                  {editingModule && (
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        ID Menu
                      </label>
                      <input
                        type="text"
                        name="id_menu"
                        value={formData.id_menu}
                        onChange={handleInputChange}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        required
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Nama Modul
                    </label>
                    <input
                      type="text"
                      name="nama_modul"
                      value={formData.nama_modul}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      URL
                    </label>
                    <input
                      type="text"
                      name="url"
                      value={formData.url}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Icon
                    </label>
                    <div className="flex items-center space-x-2">
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="hidden"
                        id="icon-upload"
                      />
                      <label
                        htmlFor="icon-upload"
                        className="flex-1 px-3 py-2 border border-gray-300 rounded-lg cursor-pointer hover:bg-gray-50 flex items-center space-x-2"
                      >
                        <Upload className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-500 text-sm">
                          {formData.icon
                            ? formData.icon instanceof File
                              ? formData.icon.name
                              : formData.icon
                            : "Pilih file icon..."}
                        </span>
                      </label>
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      Format: JPG, PNG, GIF, SVG (Max: 2MB)
                    </p>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Status
                    </label>
                    <select
                      name="status"
                      value={formData.status}
                      onChange={handleInputChange}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="aktif">Aktif</option>
                      <option value="tidak aktif">Tidak Aktif</option>
                    </select>
                  </div>

                  <div className="flex space-x-3 pt-4">
                    <button
                      type="button"
                      onClick={handleCancel}
                      className="flex-1 bg-green-500 hover:bg-green-600 text-white py-2 px-4 rounded-lg transition-colors duration-200"
                    >
                      Batal
                    </button>
                    <button
                      type="submit"
                      className="flex-1 bg-red-500 hover:bg-red-600 text-white py-2 px-4 rounded-lg transition-colors duration-200"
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
    </div>
  );
};

export default TableModulPage;