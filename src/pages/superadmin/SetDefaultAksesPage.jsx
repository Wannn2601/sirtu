"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { motion } from "framer-motion";
import { RotateCcw, Save } from "lucide-react";
import Swal from "sweetalert2";
import { collection, getDocs, setDoc, doc, onSnapshot } from "firebase/firestore";
import { db } from "../../services/firebase";
import { useAppDispatch } from "../../contexts/AppContext";
import {
  ACCESS_ROLES,
  ROLE_LABELS,
  buildDefaultPermissionsFromModules,
  normalizeRoleKey,
} from "../../utils/accessControl";

const normalizeMenuKey = (val) => {
  if (val === null || val === undefined) return "";
  const str = String(val).trim();
  if (!str) return "";
  if (/^\d+(\.\d+)?$/.test(str)) {
    const num = Number(str);
    if (!Number.isNaN(num)) {
      return num.toFixed(2);
    }
  }
  return str;
};

const getRoleCheckedValue = (roleObj, roleKey) => {
  if (!roleObj || typeof roleObj !== "object") return false;
  if (typeof roleObj[roleKey] === "boolean") return roleObj[roleKey];

  const aliases = {
    client: ["client", "superadmin"],
    "ketua rt": ["ketua rt", "pak rt", "ketua_rt"],
    "ketua pkk": ["ketua pkk", "ketua_pkk"],
    "sekretaris rt": ["sekretaris rt", "sekretaris_rt"],
    "sekretaris pkk": ["sekretaris pkk", "sekretaris_pkk"],
    "bendahara rt": ["bendahara rt", "bendahara", "bendahara_rt"],
    "bendahara pkk": ["bendahara pkk", "bendahara_pkk"],
    warga: ["warga", "pengurus"],
  };

  const candidates = aliases[roleKey] || [roleKey];
  for (const k of candidates) {
    if (typeof roleObj[k] === "boolean") return roleObj[k];
  }
  return false;
};

const normalizePermissionsMap = (rawData = {}, modulesList = []) => {
  const source =
    rawData?.permissions && typeof rawData.permissions === "object"
      ? rawData.permissions
      : rawData?.data && typeof rawData.data === "object"
      ? rawData.data
      : rawData;

  const baseDefaults = buildDefaultPermissionsFromModules(modulesList);
  const normalized = {};

  modulesList.forEach((mod) => {
    const mKey = normalizeMenuKey(mod.id_menu);
    if (!mKey) return;

    const existingForMod =
      source?.[mKey] ||
      source?.[mod.id_menu] ||
      source?.[String(Number(mod.id_menu))] ||
      {};

    const row = {};
    ACCESS_ROLES.forEach((role) => {
      if (role === "client") {
        row[role] = true;
      } else if (existingForMod && Object.keys(existingForMod).length > 0) {
        row[role] = getRoleCheckedValue(existingForMod, role);
      } else {
        row[role] = Boolean(baseDefaults?.[mKey]?.[role]);
      }
    });
    normalized[mKey] = row;
  });

  if (source && typeof source === "object") {
    Object.entries(source).forEach(([rawMenuId, rawRoleMap]) => {
      if (!rawRoleMap || typeof rawRoleMap !== "object") return;
      const mKey = normalizeMenuKey(rawMenuId);
      if (!mKey || normalized[mKey]) return;

      const row = {};
      ACCESS_ROLES.forEach((role) => {
        row[role] =
          role === "client" ? true : getRoleCheckedValue(rawRoleMap, role);
      });
      normalized[mKey] = row;
    });
  }

  return normalized;
};

const SetDefaultAksesPage = () => {
  const dispatch = useAppDispatch();

  const [modules, setModules] = useState([]);
  const [rawFirestorePerms, setRawFirestorePerms] = useState(null);
  const [loadingModules, setLoadingModules] = useState(true);
  const [localPermissions, setLocalPermissions] = useState({});
  const [saving, setSaving] = useState(false);

  const lastDispatchedHashRef = useRef("");

  const fetchModulesFromFirestore = useCallback(async () => {
    try {
      setLoadingModules(true);
      const snap = await getDocs(collection(db, "modules"));
      const list = snap.docs
        .map((d) => {
          const data = d.data() || {};
          const normId = normalizeMenuKey(data.id_menu);
          const normParent =
            data.id_parent !== undefined &&
            data.id_parent !== null &&
            String(data.id_parent).trim() !== ""
              ? normalizeMenuKey(data.id_parent)
              : "";

          return {
            docId: d.id,
            ...data,
            id_menu: normId,
            id_parent: normParent,
          };
        })
        .filter((m) => m.id_menu !== "");

      list.sort(
        (a, b) => Number.parseFloat(a.id_menu) - Number.parseFloat(b.id_menu)
      );

      setModules(list);
      dispatch({ type: "SET_MODULES", payload: list });
    } catch (error) {
      console.error("Gagal mengambil koleksi modules:", error);
      Swal.fire({
        icon: "error",
        title: "Gagal Memuat Modul",
        text: "Terjadi kesalahan saat mengambil data dari koleksi modules.",
      });
    } finally {
      setLoadingModules(false);
    }
  }, [dispatch]);

  // Ambil data modules sekali saja saat halaman dibuka
  useEffect(() => {
    fetchModulesFromFirestore();
  }, [fetchModulesFromFirestore]);

  // Dengarkan dokumen permissions/default satu kali listener
  useEffect(() => {
    const unsub = onSnapshot(doc(db, "permissions", "default"), (snap) => {
      setRawFirestorePerms(snap.exists() ? snap.data() || {} : {});
    });

    return () => unsub();
  }, []);

  // Gabungkan hanya saat `modules` atau `rawFirestorePerms` berubah
  useEffect(() => {
    if (modules.length === 0 || rawFirestorePerms === null) return;

    const merged = normalizePermissionsMap(rawFirestorePerms, modules);
    const nextHash = JSON.stringify(merged);

    if (nextHash !== lastDispatchedHashRef.current) {
      lastDispatchedHashRef.current = nextHash;
      setLocalPermissions(merged);
      dispatch({ type: "UPDATE_PERMISSIONS", payload: merged });
    }
  }, [modules, rawFirestorePerms, dispatch]);

  const handlePermissionChange = (moduleId, role, checked) => {
    const normModId = normalizeMenuKey(moduleId);
    const updated = {
      ...localPermissions,
      [normModId]: {
        ...(localPermissions[normModId] || {}),
        [role]: checked,
      },
    };

    if (checked) {
      const childModules = modules.filter(
        (m) => normalizeMenuKey(m.id_parent) === normModId
      );
      childModules.forEach((child) => {
        const childKey = normalizeMenuKey(child.id_menu);
        updated[childKey] = {
          ...(updated[childKey] || {}),
          [role]: true,
        };
      });
    }

    const nextHash = JSON.stringify(updated);
    lastDispatchedHashRef.current = nextHash;
    setLocalPermissions(updated);
    dispatch({ type: "UPDATE_PERMISSIONS", payload: updated });
  };

  const persistPermissionsToFirebase = async (permissionsObj, successText) => {
    setSaving(true);
    try {
      const cleanObj = normalizePermissionsMap(permissionsObj, modules);
      const nextHash = JSON.stringify(cleanObj);
      lastDispatchedHashRef.current = nextHash;

      await setDoc(doc(db, "permissions", "default"), cleanObj);
      setLocalPermissions(cleanObj);
      dispatch({ type: "UPDATE_PERMISSIONS", payload: cleanObj });

      const rawUser = localStorage.getItem("app_user");
      if (rawUser) {
        try {
          const parsedUser = JSON.parse(rawUser);
          const roleKey = normalizeRoleKey(parsedUser?.level);
          if (roleKey) {
            const mappedForRole = {};
            Object.entries(cleanObj).forEach(([menuId, roleMap]) => {
              mappedForRole[menuId] =
                roleKey === "client" || roleKey === "ketua rt"
                  ? true
                  : getRoleCheckedValue(roleMap, roleKey);
            });
            localStorage.setItem(
              "app_user_permissions",
              JSON.stringify(mappedForRole)
            );
          }
        } catch (_) {
          // abaikan error parse localStorage
        }
      }

      Swal.fire({
        icon: "success",
        title: "Berhasil!",
        text: successText,
        timer: 2000,
        showConfirmButton: false,
      });
    } catch (error) {
      console.error("Gagal menyimpan permissions ke Firebase:", error);
      Swal.fire("Error", "Gagal menyimpan hak akses ke Firebase", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleSavePermissions = async () => {
    const result = await Swal.fire({
      title: "Simpan Perubahan",
      text: "Apakah Anda yakin ingin menyimpan perubahan hak akses ke Firebase?",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#10b981",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Ya, Simpan",
      cancelButtonText: "Batal",
    });

    if (!result.isConfirmed) return;
    await persistPermissionsToFirebase(
      localPermissions,
      "Hak akses berhasil disimpan ke Firebase"
    );
  };

  const handleSetToDefault = async () => {
    const result = await Swal.fire({
      title: "Konfirmasi Set to Default",
      text: "Atur seluruh hak akses sesuai tabel HAK AKSES SIRTU berdasarkan data modules dan simpan ke Firebase?",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#6b7280",
      confirmButtonText: "Ya, Set Default",
      cancelButtonText: "Batal",
    });

    if (!result.isConfirmed) return;

    const generatedDefaults = buildDefaultPermissionsFromModules(modules);
    await persistPermissionsToFirebase(
      generatedDefaults,
      "Hak akses default berhasil dibuat dari modules dan disimpan ke Firebase"
    );
  };

  const parentModules = modules.filter((m) => !m.id_parent);
  const getChildModules = (parentId) =>
    modules.filter(
      (m) => normalizeMenuKey(m.id_parent) === normalizeMenuKey(parentId)
    );

  if (loadingModules) {
    return (
      <div className="space-y-6">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="text-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto mb-4"></div>
            <p className="text-gray-600">Memuat data dari koleksi modules...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-800 mb-2">
              Set Default Akses
            </h1>
            <p className="text-gray-600">
              Mengambil modul dari koleksi{" "}
              <code className="text-sm bg-gray-100 px-1.5 py-0.5 rounded">
                modules
              </code>{" "}
              dan menyimpan hak akses ke{" "}
              <code className="text-sm bg-gray-100 px-1.5 py-0.5 rounded">
                permissions/default
              </code>
            </p>
            <p className="text-sm text-blue-600 mt-1">
              Menampilkan {modules.length} modul ({parentModules.length} parent
              modules)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={saving}
              onClick={handleSavePermissions}
              className="bg-green-500 hover:bg-green-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors duration-200 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "Menyimpan..." : "Simpan Perubahan"}</span>
            </motion.button>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              disabled={saving}
              onClick={handleSetToDefault}
              className="bg-red-500 hover:bg-red-600 disabled:opacity-50 text-white px-4 py-2 rounded-lg flex items-center space-x-2 transition-colors duration-200 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Set to Default</span>
            </motion.button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  ID Modul
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Nama Modul
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  Status Modul
                </th>
                <th
                  className="px-6 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider"
                  colSpan={ACCESS_ROLES.length}
                >
                  Default Hak Akses
                </th>
              </tr>
              <tr className="bg-gray-50 border-t">
                <th colSpan={3}></th>
                {ACCESS_ROLES.map((role) => (
                  <th
                    key={role}
                    className="px-3 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider border-l whitespace-nowrap"
                  >
                    {ROLE_LABELS[role] || role}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {parentModules.map((module) => {
                const modKey = normalizeMenuKey(module.id_menu);
                return (
                  <React.Fragment key={modKey}>
                    <tr className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                        {module.id_menu}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                        {module.nama_modul}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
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
                      {ACCESS_ROLES.map((role) => (
                        <td
                          key={role}
                          className="px-3 py-4 text-center border-l"
                        >
                          <input
                            type="checkbox"
                            checked={
                              role === "client" ||
                              getRoleCheckedValue(localPermissions[modKey], role)
                            }
                            disabled={role === "client"}
                            onChange={(e) =>
                              handlePermissionChange(
                                modKey,
                                role,
                                e.target.checked
                              )
                            }
                            className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 focus:ring-2 cursor-pointer disabled:opacity-70"
                          />
                        </td>
                      ))}
                    </tr>

                    {getChildModules(modKey).map((child) => {
                      const childKey = normalizeMenuKey(child.id_menu);
                      return (
                        <tr key={childKey} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 pl-12">
                            {child.id_menu}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700 pl-8">
                            ↳ {child.nama_modul}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                                child.status === "aktif"
                                  ? "bg-green-100 text-green-800"
                                  : "bg-red-100 text-red-800"
                              }`}
                            >
                              {child.status}
                            </span>
                          </td>
                          {ACCESS_ROLES.map((role) => (
                            <td
                              key={role}
                              className="px-3 py-4 text-center border-l"
                            >
                              <input
                                type="checkbox"
                                checked={
                                  role === "client" ||
                                  getRoleCheckedValue(
                                    localPermissions[childKey],
                                    role
                                  )
                                }
                                disabled={role === "client"}
                                onChange={(e) =>
                                  handlePermissionChange(
                                    childKey,
                                    role,
                                    e.target.checked
                                  )
                                }
                                className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded focus:ring-blue-500 focus:ring-2 cursor-pointer disabled:opacity-70"
                              />
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default SetDefaultAksesPage;