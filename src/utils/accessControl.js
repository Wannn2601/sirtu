
export const RESTRICTED_REPORT_FILTERS = {
  "ketua pkk": ["pkk"],
  "sekretaris pkk": ["pkk"],
  "bendahara rt": ["kas rt", "rt"],
  "bendahara pkk": ["kas pkk", "pkk"],
};
export const ACCESS_ROLES = [
  "client",
  "ketua rt",
  "ketua pkk",
  "sekretaris rt",
  "sekretaris pkk",
  "bendahara rt",
  "bendahara pkk",
  "warga",
];

export const ROLE_LABELS = {
  client: "Client",
  "ketua rt": "Ketua RT",
  "ketua pkk": "Ketua PKK",
  "sekretaris rt": "Sekretaris RT",
  "sekretaris pkk": "Sekretaris PKK",
  "bendahara rt": "Bendahara RT",
  "bendahara pkk": "Bendahara PKK",
  warga: "Warga",
};

export const normalizeRoleKey = (role) => {
  const raw = String(role || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");

  if (raw === "superadmin" || raw === "super admin" || raw === "client") {
    return "client";
  }
  if (raw === "ketua rt" || raw === "pak rt" || raw === "ketua_rt") {
    return "ketua rt";
  }
  if (raw === "ketua pkk" || raw === "ketua_pkk") {
    return "ketua pkk";
  }
  if (raw === "sekretaris rt" || raw === "sekretaris_rt") {
    return "sekretaris rt";
  }
  if (raw === "sekretaris pkk" || raw === "sekretaris_pkk") {
    return "sekretaris pkk";
  }
  if (
    raw === "bendahara rt" ||
    raw === "bendahara" ||
    raw === "bendahara_rt"
  ) {
    return "bendahara rt";
  }
  if (raw === "bendahara pkk" || raw === "bendahara_pkk") {
    return "bendahara pkk";
  }
  if (raw === "warga" || raw === "pengurus") {
    return "warga";
  }

  return raw;
};

const getModText = (mod) =>
  `${String(mod?.nama_modul || "")} ${String(mod?.url || "")}`
    .trim()
    .toLowerCase();

const hasAnyKeyword = (mod, keywords = []) => {
  const hay = getModText(mod);
  return keywords.some((kw) => hay.includes(String(kw).toLowerCase()));
};

const isPelaporanSection = (mod, parentMod) =>
  hasAnyKeyword(mod, ["pelaporan", "laporan"]) ||
  (parentMod && hasAnyKeyword(parentMod, ["pelaporan", "laporan"]));

const isBendaharaSection = (mod, parentMod) =>
  hasAnyKeyword(mod, ["bendahara", "keuangan", "iuran", "kas"]) ||
  (parentMod && hasAnyKeyword(parentMod, ["bendahara", "keuangan"]));

const isSekretariatSection = (mod, parentMod) =>
  hasAnyKeyword(mod, ["sekretariat", "kesekretariatan", "surat", "kk"]) ||
  (parentMod && hasAnyKeyword(parentMod, ["sekretariat", "kesekretariatan"]));

const isLayananWargaSection = (mod, parentMod) =>
  hasAnyKeyword(mod, [
    "layanan warga",
    "layanan",
    "permohonan",
    "berita",
    "warga",
  ]) || (parentMod && hasAnyKeyword(parentMod, ["layanan warga", "layanan"]));

const isSuperadminOnlySection = (mod, parentMod) =>
  hasAnyKeyword(mod, [
    "superadmin",
    "set default",
    "table modul",
    "satuan aset",
    "kategori usia",
  ]) || (parentMod && hasAnyKeyword(parentMod, ["superadmin"]));

const isReportItemAllowedForRole = (mod, role) => {
  const hay = getModText(mod);

  switch (role) {
    case "ketua pkk":
    case "sekretaris pkk":
      // Khusus / lock Laporan PKK
      return hay.includes("pkk") && !hay.includes("kas rt");

    case "bendahara rt":
      // Khusus / lock Laporan Kas RT
      return (
        hay.includes("kas rt") ||
        (hay.includes("rt") && !hay.includes("pkk") && !hay.includes("kas pkk"))
      );

    case "bendahara pkk":
      // Khusus / lock Laporan Kas PKK
      return hay.includes("kas pkk") || hay.includes("pkk");

    case "sekretaris rt":
    case "warga":
      // Seluruh submenu Pelaporan yang tersedia
      return true;

    default:
      return false;
  }
};

const isSingleModuleAllowed = (mod, parentMod, role) => {
  if (!mod) return false;

  // 1. Client & Ketua RT: All Modul
  if (role === "client" || role === "ketua rt") {
    return true;
  }

  // 2. Blokir modul superadmin internal untuk role selain Client & Ketua RT
  if (isSuperadminOnlySection(mod, parentMod)) {
    return false;
  }

  const isSubmenu = Boolean(String(mod?.id_parent || "").trim());

  // 3. Aturan khusus modul / submenu Pelaporan
  if (isPelaporanSection(mod, parentMod)) {
    if (!isSubmenu) {
      // Baris parent Pelaporan sendiri aktif jika role punya hak pelaporan
      return [
        "ketua pkk",
        "sekretaris rt",
        "sekretaris pkk",
        "bendahara rt",
        "bendahara pkk",
        "warga",
      ].includes(role);
    }
    return isReportItemAllowedForRole(mod, role);
  }

  // 4. Aturan non-pelaporan per level
  switch (role) {
    case "ketua pkk":
      return isBendaharaSection(mod, parentMod);

    case "sekretaris rt":
      return (
        isSekretariatSection(mod, parentMod) ||
        isLayananWargaSection(mod, parentMod)
      );

    case "sekretaris pkk":
      // Hanya Pelaporan (khusus/lock Laporan PKK)
      return false;

    case "bendahara rt":
      return isBendaharaSection(mod, parentMod);

    case "bendahara pkk":
      return isBendaharaSection(mod, parentMod);

    case "warga":
      return isLayananWargaSection(mod, parentMod);

    default:
      return false;
  }
};

/**
 * Menghasilkan hak akses default per id_menu sesuai level pada tabel HAK AKSES SIRTU.
 * Format: { [id_menu]: { client: bool, "ketua rt": bool, ... } }
 */
export const buildDefaultPermissionsFromModules = (modules = []) => {
  const byId = new Map(
    modules.map((m) => [String(m.id_menu ?? "").trim(), m])
  );

  const result = {};

  modules.forEach((mod) => {
    const idMenu = String(mod.id_menu ?? "").trim();
    if (!idMenu) return;

    const parentMod = mod.id_parent
      ? byId.get(String(mod.id_parent).trim()) || null
      : null;

    const children = modules.filter(
      (c) => String(c.id_parent ?? "").trim() === idMenu
    );

    const rolePerms = {};

    ACCESS_ROLES.forEach((role) => {
      if (role === "client" || role === "ketua rt") {
        rolePerms[role] = true;
        return;
      }

      if (children.length > 0) {
        // Parent hanya aktif jika ada minimal 1 child yang diizinkan untuk role ini
        rolePerms[role] = children.some((child) => {
          const childParent =
            byId.get(String(child.id_parent ?? "").trim()) || mod;
          return isSingleModuleAllowed(child, childParent, role);
        });
      } else {
        rolePerms[role] = isSingleModuleAllowed(mod, parentMod, role);
      }
    });

    result[idMenu] = rolePerms;
  });

  return result;
};