"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Building2, Eye, EyeOff, LogIn, Shield, User } from "lucide-react";
import Swal from "sweetalert2";
import { useAppDispatch, useAppContext } from "../contexts/AppContext";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  updateDoc,
  setDoc,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "../services/firebase";
import { normalizeRoleKey } from "../utils/accessControl";

const FONNTE_VERIFICATION_TOKEN = "znnG3G6TfBh2g7z2Hcgf";
const TOKEN_EXPIRY_MS = 30 * 60 * 1000; // 5 menit

const generateRandomAlphanumericToken = (length = 6) => {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let result = "";
  const cryptoObj =
    typeof window !== "undefined" ? window.crypto || window.msCrypto : null;

  for (let i = 0; i < length; i++) {
    if (cryptoObj && typeof cryptoObj.getRandomValues === "function") {
      const arr = new Uint32Array(1);
      cryptoObj.getRandomValues(arr);
      result += chars[arr[0] % chars.length];
    } else {
      result += chars[Math.floor(Math.random() * chars.length)];
    }
  }
  return result;
};

const createLoginSessionId = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `sess_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
};

const normalizePhoneNumber = (rawPhone) => {
  let cleaned = String(rawPhone || "").replace(/[^0-9]/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = `62${cleaned.slice(1)}`;
  }
  return cleaned;
};

const formatHMS = (ms = Date.now()) => {
  const d = new Date(Number(ms));
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};

const getPhoneVariants = (rawPhone) => {
  const digits = String(rawPhone || "").replace(/[^0-9]/g, "");
  const normalized62 = normalizePhoneNumber(rawPhone);
  const local0 = normalized62.startsWith("62")
    ? `0${normalized62.slice(2)}`
    : digits;
  const plus62 = normalized62 ? `+${normalized62}` : "";
  return new Set(
    [rawPhone, digits, normalized62, local0, plus62]
      .map((v) => String(v || "").trim().toLowerCase())
      .filter(Boolean)
  );
};

const isSuperAdminRecord = (record) => {
  if (!record || typeof record !== "object") return false;
  const level = String(record.level || "").trim().toLowerCase();
  const levelAkun = String(record.level_akun || "").trim().toLowerCase();
  const mode = String(record.login_mode || "").trim().toLowerCase();
  return (
    level === "superadmin" ||
    levelAkun === "superadmin" ||
    level === "super admin" ||
    levelAkun === "super admin" ||
    mode === "superadmin"
  );
};

export const isPhoneVerifiedRecord = (record) => {
  if (!record || typeof record !== "object") return false;
  if (isSuperAdminRecord(record)) return true;

  if (record.no_hp_terverifikasi === false || record.terverifikasi === false) {
    return false;
  }
  return (
    record.no_hp_terverifikasi === true ||
    record.terverifikasi === true ||
    String(record.status_verifikasi || "")
      .trim()
      .toLowerCase() === "terverifikasi"
  );
};

const isRecordActiveResident = (record) => {
  if (!record || typeof record !== "object") return false;
  const statusWarga = String(record.status_warga || record.status || "")
    .trim()
    .toLowerCase();
  const domisili = String(record.status_domisili || "")
    .trim()
    .toLowerCase();

  if (
    statusWarga === "nonaktif" ||
    statusWarga === "tidak aktif" ||
    statusWarga === "inactive" ||
    statusWarga === "meninggal" ||
    statusWarga === "pindah"
  ) {
    return false;
  }

  if (domisili === "meninggal" || domisili === "pindah") {
    return false;
  }

  return true;
};

const validateStrongPassword = (pwd) => {
  const value = String(pwd || "");
  if (!value) return "Password wajib diisi.";
  if (!/[A-Z]/.test(value)) return "Password harus mengandung huruf besar.";
  if (!/[a-z]/.test(value)) return "Password harus mengandung huruf kecil.";
  if (!/[0-9]/.test(value)) return "Password harus mengandung angka.";
  if (!/[^A-Za-z0-9\s]/.test(value)) return "Password harus mengandung tanda baca.";
  return "";
};

const sendTokenViaFonnte = async (targetPhone, token) => {
  const fonnteToken =
    FONNTE_VERIFICATION_TOKEN ||
    process.env.NEXT_PUBLIC_FONNTE_TOKEN ||
    process.env.REACT_APP_FONNTE_TOKEN ||
    "";

  if (!fonnteToken) throw new Error("Token API Fonnte belum dikonfigurasi.");

  const formBody = new URLSearchParams();
  formBody.append("target", targetPhone);
  formBody.append(
    "message",
    `[SIRTU] Kode token verifikasi No.HP Anda adalah: *${token}*\nBerlaku selama 5 menit. Jangan bagikan kode ini kepada siapa pun.`
  );
  formBody.append("countryCode", "62");

  const response = await fetch("https://api.fonnte.com/send", {
    method: "POST",
    headers: {
      Authorization: fonnteToken,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: formBody.toString(),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || data?.status === false) {
    throw new Error(data?.reason || data?.message || "Gagal mengirim WA via Fonnte.");
  }
  return data;
};

const checkClientSubscriptionActive = async (userRecord, stateAuth) => {
  const clientId = String(
    userRecord?.id_client || userRecord?.idClient || stateAuth?.idClient || ""
  ).trim();

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);

  const parseDateValue = (val) => {
    if (!val) return null;
    if (typeof val?.toDate === "function") return val.toDate();
    if (val instanceof Date) return val;
    const d = new Date(val);
    return Number.isNaN(d.getTime()) ? null : d;
  };

  let clientDocData = null;

  if (clientId) {
    try {
      const directSnap = await getDoc(doc(db, "clients", clientId));
      if (directSnap.exists()) {
        clientDocData = directSnap.data();
      } else {
        const clientsSnap = await getDocs(collection(db, "clients"));
        const found = clientsSnap.docs.find((d) => {
          const data = d.data() || {};
          return (
            d.id === clientId ||
            String(data.id_client || data.id || "").trim() === clientId
          );
        });
        if (found) clientDocData = found.data();
      }
    } catch (err) {
      console.error("Gagal memeriksa status klient:", err);
    }
  }

  const targetObj = clientDocData || userRecord || {};
  const rawStatus = String(
    targetObj.status_client || targetObj.status_langganan || targetObj.status || ""
  )
    .trim()
    .toLowerCase();

  if (
    [
      "tidak aktif",
      "nonaktif",
      "inactive",
      "expired",
      "kadaluarsa",
      "suspended",
    ].includes(rawStatus)
  ) {
    return false;
  }

  const endDateRaw =
    targetObj.date_akhirpakai ||
    targetObj.tanggal_berakhir ||
    targetObj.masa_aktif_sampai ||
    userRecord?.date_akhirpakai;

  const endDate = parseDateValue(endDateRaw);
  if (endDate) {
    endDate.setHours(23, 59, 59, 999);
    if (Date.now() > endDate.getTime()) return false;
  }

  const startDateRaw = targetObj.date_awalpakai || userRecord?.date_awalpakai;
  const startDate = parseDateValue(startDateRaw);
  if (startDate) {
    startDate.setHours(0, 0, 0, 0);
    if (startDate.getTime() > todayStart.getTime() + 86400000 * 3650) return false;
  }

  return true;
};

const LoginPage = () => {
  const [loginAs, setLoginAs] = useState("user"); // "user" | "client"
  const [formData, setFormData] = useState({ identifier: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const dispatch = useAppDispatch();
  const contextValue = useAppContext();
  const {
    state,
    loginWithFirebase,
    updateWaktuInteraksi,
    logout,
    INACTIVITY_TIMEOUT_MS = 5 * 60 * 1000,
  } = contextValue;

  const clearUnverifiedSession = () => {
    if (typeof logout === "function") {
      logout({ skipFirestoreUpdate: true });
    } else {
      dispatch({ type: "LOGOUT" });
      dispatch({ type: "SET_USER", payload: null });
    }
    localStorage.removeItem("sirtu_session");
    localStorage.removeItem("user");
    localStorage.removeItem("app_user");
    localStorage.removeItem("app_user_level");
    localStorage.removeItem("app_user_permissions");
    localStorage.removeItem("userId");
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleLoginModeChange = (mode) => {
    setLoginAs(mode);
    setFormData((prev) => ({ ...prev, identifier: "" }));
  };

  const resolveLoginDocId = async (userData, mode = "user") => {
    const candidates = await getDocs(collection(db, "users"));
    const docs = candidates.docs.map((d) => ({ id: d.id, data: d.data() || {} }));

    if (userData?.docId) {
      const exact = docs.find((d) => d.id === String(userData.docId));
      if (exact) return exact.id;
    }

    const targetUser = String(userData?.username || "").trim().toLowerCase();
    const targetPhoneVariants = getPhoneVariants(
      userData?.hp || userData?.no_hp || userData?.no_telepon || userData?.username
    );
    const targetClientId = String(
      userData?.id_client || userData?.idClient || ""
    ).trim();

    if (mode === "client" && targetClientId) {
      const clientDoc = docs.find(
        (d) => String(d.data.id_client || d.data.idClient || "").trim() === targetClientId
      );
      if (clientDoc) return clientDoc.id;
    }

    const matched = docs.filter((d) => {
      const u = String(d.data.username || "").trim().toLowerCase();
      if (targetUser && u === targetUser) return true;
      const dVars = getPhoneVariants(
        d.data.hp || d.data.no_hp || d.data.no_telepon || d.data.username
      );
      for (const v of targetPhoneVariants) {
        if (dVars.has(v)) return true;
      }
      return false;
    });

    if (matched.length > 0) {
      const preferred =
        matched.find((d) => d.id !== String(d.data.id ?? "")) || matched[0];
      return preferred.id;
    }

    return userData?.id !== undefined && userData?.id !== null
      ? String(userData.id)
      : null;
  };

  const pushLoginSessionToFirebase = async (userData, mode = "user") => {
    if (!userData) return null;

    const sessionId = userData.sessionId || createLoginSessionId();
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const nowHms = formatHMS(nowMs);
    const docId = await resolveLoginDocId(userData, mode);

    const { password: _pwd, ...safeUser } = userData;
    const enrichedUser = {
      ...safeUser,
      docId: docId ? String(docId) : null,
      sessionId,
      sessionActive: true,
      login_mode: mode,
      waktu_interaksi: nowHms,
      waktu_interaksi_hms: nowHms,
      waktu_interaksi_iso: nowIso,
      waktu_interaksi_ts: nowMs,
    };

    const sessionRecord = {
      user: enrichedUser,
      userLevel: enrichedUser.level_akun || enrichedUser.level || "warga",
      sessionId,
      loginAt: nowMs,
      waktu_interaksi: nowHms,
      waktu_interaksi_hms: nowHms,
      waktu_interaksi_iso: nowIso,
      waktu_interaksi_ts: nowMs,
      lastActivityAt: nowMs,
      timestamp: nowMs,
      expiresAt: nowMs + INACTIVITY_TIMEOUT_MS,
    };

    localStorage.setItem("sirtu_session", JSON.stringify(sessionRecord));
    localStorage.setItem("user", JSON.stringify(enrichedUser));

    if (docId) {
      try {
        await setDoc(
          doc(db, "users", String(docId)),
          {
            sessionActive: true,
            sessionId,
            loginModeActive: mode,
            lastLoginAt: serverTimestamp(),
            lastLoginAtIso: nowIso,
            waktu_interaksi: nowHms,
            waktu_interaksi_hms: nowHms,
            waktu_interaksi_iso: nowIso,
            waktu_interaksi_ts: nowMs,
            lastLogoutAt: null,
            lastLogoutAtIso: null,
            lastDevice:
              typeof navigator !== "undefined" ? navigator.userAgent : "",
          },
          { merge: true }
        );
      } catch (err) {
        console.error(
          "Gagal sync sesi ke Firestore saat login:",
          err?.code,
          err?.message,
          { docId }
        );
      }
    }

    if (typeof updateWaktuInteraksi === "function") {
      try {
        await updateWaktuInteraksi({
          force: true,
          userOverride: enrichedUser,
          sessionIdOverride: sessionId,
        });
      } catch (err) {
        console.error("Gagal updateWaktuInteraksi saat login:", err);
      }
    }

    return { docId: docId ? String(docId) : null, sessionId };
  };

  const loadRolePermissionsFromFirebase = async (rawLevel) => {
    const roleKey = normalizeRoleKey(rawLevel);
    let allPermissions = {};
    try {
      const permSnap = await getDoc(doc(db, "permissions", "default"));
      allPermissions = permSnap.exists() ? permSnap.data() || {} : {};
    } catch (err) {
      console.warn("Gagal memuat permissions/default:", err);
    }

    dispatch({ type: "UPDATE_PERMISSIONS", payload: allPermissions });

    if (roleKey === "superadmin") {
      const fullAccess = {};
      Object.keys(allPermissions).forEach((menuId) => {
        fullAccess[menuId] = true;
      });
      return { roleKey, menuPermissions: fullAccess };
    }

    const menuPermissions = {};
    Object.entries(allPermissions).forEach(([menuId, roleMap]) => {
      menuPermissions[menuId] = Boolean(roleMap?.[roleKey]);
    });

    return { roleKey, menuPermissions };
  };

  const findActiveResidentByPhone = async (rawPhone) => {
    const variants = getPhoneVariants(rawPhone);
    const [wargaSnap, kkSnap, usersSnap] = await Promise.all([
      getDocs(collection(db, "wargaData")),
      getDocs(collection(db, "kkData")),
      getDocs(collection(db, "users")),
    ]);

    const matchList = (snap, fields) =>
      snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .filter((item) => {
          const itemVars = getPhoneVariants(fields.map((f) => item[f]).find(Boolean));
          for (const v of variants) {
            if (itemVars.has(v)) return true;
          }
          return false;
        })
        .find((item) => isRecordActiveResident(item));

    const activeWarga = matchList(wargaSnap, ["no_telepon", "no_hp", "hp"]);
    if (activeWarga) {
      return { isActiveResident: true, phone: normalizePhoneNumber(rawPhone), wargaDoc: activeWarga };
    }
    const activeKK = matchList(kkSnap, ["no_hp", "no_telepon", "hp"]);
    if (activeKK) {
      return { isActiveResident: true, phone: normalizePhoneNumber(rawPhone), kkDoc: activeKK };
    }
    const activeUser = matchList(usersSnap, ["hp", "no_hp", "no_telepon", "username"]);
    if (activeUser) {
      return { isActiveResident: true, phone: normalizePhoneNumber(rawPhone), userDoc: activeUser };
    }
    return { isActiveResident: false, phone: normalizePhoneNumber(rawPhone) };
  };

  const checkUserPhoneVerifiedInFirebase = async (identifier, loggedInUser) => {
    if (isSuperAdminRecord(loggedInUser)) return true;
    if (
      loggedInUser?.no_hp_terverifikasi === false ||
      loggedInUser?.terverifikasi === false
    ) {
      return false;
    }
    if (isPhoneVerifiedRecord(loggedInUser)) return true;

    const variants = getPhoneVariants(identifier);
    const usersSnap = await getDocs(collection(db, "users"));
    const matchedUsers = usersSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((u) => {
        if (
          loggedInUser?.id !== undefined &&
          loggedInUser?.id !== null &&
          String(u.id) === String(loggedInUser.id)
        ) {
          return true;
        }
        if (
          loggedInUser?.username &&
          String(u.username || "").trim().toLowerCase() ===
            String(loggedInUser.username).trim().toLowerCase()
        ) {
          return true;
        }
        const uVariants = getPhoneVariants(
          u.hp || u.no_hp || u.no_telepon || u.username
        );
        for (const v of variants) {
          if (uVariants.has(v)) return true;
        }
        return false;
      });

    if (matchedUsers.length === 0) return false;
    return matchedUsers.some((u) => isPhoneVerifiedRecord(u));
  };

  const saveVerifiedPasswordForPhone = async (rawPhone, newPassword) => {
    const variants = getPhoneVariants(rawPhone);
    const normalizedPhone = normalizePhoneNumber(rawPhone);
    const now = new Date();

    const [usersSnap, wargaSnap, kkSnap] = await Promise.all([
      getDocs(collection(db, "users")),
      getDocs(collection(db, "wargaData")),
      getDocs(collection(db, "kkData")),
    ]);

    for (const userDocSnap of usersSnap.docs) {
      const data = userDocSnap.data() || {};
      const uVariants = getPhoneVariants(
        data.hp || data.no_hp || data.no_telepon || data.username
      );
      if ([...variants].some((v) => uVariants.has(v))) {
        await updateDoc(doc(db, "users", userDocSnap.id), {
          password: newPassword,
          hp: data.hp || `0${normalizedPhone.slice(2)}`,
          no_hp_terverifikasi: true,
          terverifikasi: true,
          status_verifikasi: "terverifikasi",
          verifiedAt: now,
          updatedAt: now,
        });
      }
    }

    for (const wargaDocSnap of wargaSnap.docs) {
      const data = wargaDocSnap.data() || {};
      const wVariants = getPhoneVariants(data.no_telepon || data.no_hp || data.hp);
      if ([...variants].some((v) => wVariants.has(v))) {
        await updateDoc(doc(db, "wargaData", wargaDocSnap.id), {
          password: newPassword,
          no_hp_terverifikasi: true,
          terverifikasi: true,
          verifiedAt: now,
          updatedAt: now,
        });
      }
    }

    for (const kkDocSnap of kkSnap.docs) {
      const data = kkDocSnap.data() || {};
      const kVariants = getPhoneVariants(data.no_hp || data.no_telepon || data.hp);
      if ([...variants].some((v) => kVariants.has(v))) {
        await updateDoc(doc(db, "kkData", kkDocSnap.id), {
          password: newPassword,
          no_hp_terverifikasi: true,
          terverifikasi: true,
          verifiedAt: now,
          updatedAt: now,
        });
      }
    }

    localStorage.setItem(
      "sirtu_verified_phone",
      JSON.stringify({ phone: normalizedPhone, verifiedAt: now.toISOString() })
    );
  };

  const openPasswordCreationPopup = async (phoneNumber) => {
    const pwdResult = await Swal.fire({
      title: "Buat Password",
      html: `
        <div style="text-align:left;font-size:13.5px;line-height:1.5">
          <p style="margin-bottom:8px">No. HP <b>+${phoneNumber}</b> terverifikasi. Silakan buat password akun Anda.</p>
          <div style="background:#fef3c7;border:1px solid #fcd34d;color:#92400e;padding:8px 10px;border-radius:8px;margin-bottom:12px;font-size:12.5px">
            <b>Catatan:</b> Password harus mengandung huruf besar, huruf kecil, angka dan tanda baca.
          </div>
          <label style="display:block;font-weight:600;margin-bottom:4px">Password</label>
          <input id="swal-new-password" type="password" placeholder="Masukkan password" style="width:100%;padding:9px 12px;border:1px solid #d1d5db;border-radius:8px;margin-bottom:10px;font-size:14px" />
          <label style="display:block;font-weight:600;margin-bottom:4px">Ulangi Password</label>
          <input id="swal-repeat-password" type="password" placeholder="Ulangi password" style="width:100%;padding:9px 12px;border:1px solid #d1d5db;border-radius:8px;font-size:14px" />
        </div>
      `,
      confirmButtonText: "Simpan Password",
      cancelButtonText: "Batal",
      showCancelButton: true,
      allowOutsideClick: false,
      preConfirm: () => {
        const pwdVal = document.getElementById("swal-new-password")?.value || "";
        const repeatPwdVal = document.getElementById("swal-repeat-password")?.value || "";
        const ruleError = validateStrongPassword(pwdVal);
        if (ruleError) {
          Swal.showValidationMessage(`${ruleError} Password harus mengandung huruf besar, huruf kecil, angka dan tanda baca.`);
          return false;
        }
        if (pwdVal !== repeatPwdVal) {
          Swal.showValidationMessage("Password yang anda masukkan tidak sama.");
          return false;
        }
        return pwdVal;
      },
    });

    if (!pwdResult.isConfirmed || !pwdResult.value) return;

    Swal.fire({ title: "Menyimpan & Memverifikasi...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    await saveVerifiedPasswordForPhone(phoneNumber, pwdResult.value);

    await Swal.fire({
      icon: "success",
      title: "Verifikasi No HP Sukses",
      text: "Data akun Anda telah diperbarui menjadi terverifikasi dan siap digunakan untuk login.",
      confirmButtonText: "Kembali ke Login",
    });

    setLoginAs("user");
    setFormData({
      identifier: phoneNumber.startsWith("62") ? `0${phoneNumber.slice(2)}` : phoneNumber,
      password: "",
    });
  };

  const openTokenVerificationPopup = async (phoneNumber, generatedToken, expiresAt) => {
    const verifyResult = await Swal.fire({
      title: "Verifikasi Token WA",
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.5">
          <p style="margin-bottom:8px">Token 6 digit telah dikirim ke WhatsApp <b>+${phoneNumber}</b>.</p>
          <p style="margin-bottom:12px;color:#b91c1c;font-size:12.5px">Berlaku selama 5 menit.</p>
          <input id="swal-token-input" type="text" maxlength="6" autocomplete="off" placeholder="Masukkan 6 digit token" style="width:100%;padding:10px 12px;border:1px solid #d1d5db;border-radius:8px;font-size:16px;letter-spacing:4px;text-transform:uppercase;text-align:center" />
        </div>
      `,
      confirmButtonText: "Verifikasi",
      cancelButtonText: "Batal",
      showCancelButton: true,
      allowOutsideClick: false,
      preConfirm: () => {
        const enteredToken = String(document.getElementById("swal-token-input")?.value || "")
          .trim()
          .toUpperCase();
        if (!enteredToken || Date.now() > expiresAt || enteredToken !== generatedToken) {
          Swal.showValidationMessage("Token yang dimasukan salah, pastikan Token Benar");
          return false;
        }
        return enteredToken;
      },
    });

    if (verifyResult.isConfirmed && verifyResult.value) {
      await openPasswordCreationPopup(phoneNumber);
    }
  };

  const handleOpenPhoneVerification = async (prefilledPhone = "") => {
    const phonePopup = await Swal.fire({
      title: "Verifikasi No HP",
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.5">
          <p style="margin-bottom:10px">Masukkan No HP Anda untuk mengecek status penduduk aktif dan mengirim 6 digit token via WA.</p>
          <input id="swal-phone-input" type="tel" value="${String(prefilledPhone || "").replace(/"/g, "&quot;")}" placeholder="Contoh: 081234567890 atau +6281234567890" style="width:100%;padding:10px 12px;border:1px solid #d1d5db;border-radius:8px;font-size:14px" />
        </div>
      `,
      confirmButtonText: "Kirim Token",
      cancelButtonText: "Batal",
      showCancelButton: true,
      allowOutsideClick: false,
      preConfirm: () => {
        const rawVal = document.getElementById("swal-phone-input")?.value || "";
        const normalized = normalizePhoneNumber(rawVal);
        if (!normalized || normalized.length < 9) {
          Swal.showValidationMessage("Masukkan No HP yang valid.");
          return false;
        }
        return rawVal.trim();
      },
    });

    if (!phonePopup.isConfirmed || !phonePopup.value) return;

    const rawPhoneInput = phonePopup.value;
    const targetPhone = normalizePhoneNumber(rawPhoneInput);

    Swal.fire({ title: "Memeriksa No HP...", text: "Mengecek status penduduk aktif", allowOutsideClick: false, didOpen: () => Swal.showLoading() });

    try {
      const checkResult = await findActiveResidentByPhone(rawPhoneInput);
      if (!checkResult.isActiveResident) {
        await Swal.fire({
          icon: "warning",
          title: "Penduduk Tidak Terdaftar",
          text: "Anda tidak terdaftar dalam warga kependudukan, hubungi Ketua RT untuk mendata Anda terlebih dahulu",
        });
        return;
      }

      const token = generateRandomAlphanumericToken(6);
      const expiresAt = Date.now() + TOKEN_EXPIRY_MS;

      Swal.update({ title: "Mengirim Token...", text: `Mengirim 6 digit token ke WA +${targetPhone}` });
      await sendTokenViaFonnte(targetPhone, token);
      Swal.close();

      await openTokenVerificationPopup(targetPhone, token, expiresAt);
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Gagal Memproses Verifikasi",
        text: err?.message || "Terjadi kesalahan saat memverifikasi No HP.",
      });
    }
  };

  const authenticateUserWithPhoneVariants = async (identifier, password, mode = "user") => {
    const cleanId = String(identifier || "").trim();
    const cleanPwd = String(password || "");
    const inputId = cleanId.toLowerCase();
    const variants = getPhoneVariants(cleanId);

    const usersSnap = await getDocs(collection(db, "users"));
    let matchedDoc = null;

    usersSnap.forEach((d) => {
      if (matchedDoc) return;
      const data = d.data() || {};
      const docStatus = String(data.status || "").trim().toLowerCase();
      if (docStatus !== "aktif") return;

      const docPwd = String(data.password ?? "");
      const isPasswordMatch = docPwd === cleanPwd || docPwd.trim() === cleanPwd.trim();
      if (!isPasswordMatch) return;

      if (mode === "client") {
        const docClientId = String(data.id_client || data.idClient || "").trim();
        if (docClientId && docClientId === cleanId) {
          matchedDoc = { id: d.id, docId: d.id, ...data };
        }
        return;
      }

      const docUser = String(data.username || "").trim().toLowerCase();
      const docPhoneVariants = getPhoneVariants(data.hp || data.no_hp || data.no_telepon || data.username);
      let isIdentifierMatch = Boolean(inputId && docUser === inputId);
      if (!isIdentifierMatch) {
        for (const v of variants) {
          if (docPhoneVariants.has(v) || docUser === v) {
            isIdentifierMatch = true;
            break;
          }
        }
      }

      if (isIdentifierMatch) {
        matchedDoc = { id: d.id, docId: d.id, ...data };
      }
    });

    if (!matchedDoc && typeof loginWithFirebase === "function") {
      try {
        return await loginWithFirebase(cleanId, cleanPwd, mode);
      } catch (err) {
        if (err?.code === "PHONE_NOT_VERIFIED") throw err;
        throw new Error("CREDENTIAL_INVALID");
      }
    }

    if (!matchedDoc) {
      throw new Error("CREDENTIAL_INVALID");
    }

    const userData = {
      ...matchedDoc,
      docId: matchedDoc.id,
      login_mode: mode,
      level: matchedDoc.level || matchedDoc.level_akun || "",
      level_akun: matchedDoc.level_akun || matchedDoc.level || "",
      permissions: matchedDoc.permissions || matchedDoc.hak_akses || {},
      hak_akses: matchedDoc.hak_akses || matchedDoc.permissions || {},
    };

    if (mode === "user" && !isPhoneVerifiedRecord(userData)) {
      const err = new Error("No HP belum terverifikasi.");
      err.code = "PHONE_NOT_VERIFIED";
      err.userData = userData;
      throw err;
    }

    return userData;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const userData = await authenticateUserWithPhoneVariants(
        formData.identifier,
        formData.password,
        loginAs
      );

      if (loginAs === "user" && !isSuperAdminRecord(userData)) {
        const isVerified = await checkUserPhoneVerifiedInFirebase(formData.identifier, userData);
        if (!isVerified) {
          clearUnverifiedSession();
          const res = await Swal.fire({
            icon: "warning",
            title: "No HP Belum Terverifikasi",
            text: "No HP Anda belum terverifikasi. Anda tidak dapat masuk ke halaman utama sebelum memverifikasi No HP melalui token WhatsApp.",
            confirmButtonText: "Verifikasi No HP",
            cancelButtonText: "Tetap di Login",
            showCancelButton: true,
            allowOutsideClick: false,
          });
          if (res.isConfirmed) {
            await handleOpenPhoneVerification(formData.identifier || userData?.hp || "");
          }
          return;
        }
      }

      const isClientActive = await checkClientSubscriptionActive(userData, state?.auth);
      if (!isClientActive) {
        clearUnverifiedSession();
        await Swal.fire({
          icon: "error",
          title: "Langganan Tidak Aktif",
          text: "Anda tidak bisa mendapat layanan, dikarenakan RT anda sudah tidak berlangganan layanan aplikasi RT (SIRTU)/masa langganan kadaluwarsa, hubungi Ketua RT Anda",
        });
        return;
      }

      const sessionSync = await pushLoginSessionToFirebase(userData, loginAs);
      const { roleKey, menuPermissions } = await loadRolePermissionsFromFirebase(userData.level);

      const { password: _pwd, ...safeUserData } = userData;
      const nowMs = Date.now();
      const nowIso = new Date(nowMs).toISOString();
      const nowHms = formatHMS(nowMs);
      const enrichedUser = {
        ...safeUserData,
        docId: sessionSync?.docId || safeUserData.docId,
        sessionId: sessionSync?.sessionId || safeUserData.sessionId,
        sessionActive: true,
        waktu_interaksi: nowHms,
        waktu_interaksi_hms: nowHms,
        waktu_interaksi_iso: nowIso,
        waktu_interaksi_ts: nowMs,
        level: roleKey,
        login_mode: loginAs,
      };

      dispatch({
        type: "SET_AUTH",
        payload: {
          isAuthenticated: true,
          user: enrichedUser,
          userLevel: roleKey,
          userPermissions: menuPermissions,
          idClient: enrichedUser.id_client || null,
          subscriptionStatus: { isValid: true, daysRemaining: 365, message: "" },
        },
      });
      dispatch({ type: "SET_USER", payload: enrichedUser });
      dispatch({ type: "UPDATE_USER_PERMISSIONS", payload: menuPermissions });
      dispatch({ type: "SET_ID_CLIENT", payload: enrichedUser.id_client || null });

      localStorage.setItem("app_user", JSON.stringify(enrichedUser));
      localStorage.setItem("app_user_level", roleKey);
      localStorage.setItem("app_user_permissions", JSON.stringify(menuPermissions));
      if (userData.id !== undefined && userData.id !== null) {
        localStorage.setItem("userId", String(userData.id));
      }

      await Swal.fire({
        icon: "success",
        title: "Login Berhasil!",
        text: `Selamat datang, ${userData.nama || userData.username}`,
        timer: 1200,
        showConfirmButton: false,
      });

      window.location.href = "/dashboard";
    } catch (error) {
      if (error?.code === "PHONE_NOT_VERIFIED") {
        clearUnverifiedSession();
        const res = await Swal.fire({
          icon: "warning",
          title: "No HP Belum Terverifikasi",
          text: "No HP Anda belum terverifikasi. Anda tidak dapat masuk ke halaman utama sebelum memverifikasi No HP melalui token WhatsApp.",
          confirmButtonText: "Verifikasi No HP",
          cancelButtonText: "Tetap di Login",
          showCancelButton: true,
          allowOutsideClick: false,
        });
        if (res.isConfirmed) {
          await handleOpenPhoneVerification(formData.identifier || error?.userData?.hp || "");
        }
        return;
      }

      const msg = String(error?.message || "");
      const isInactiveClientError =
        msg.toLowerCase().includes("langganan") ||
        msg.toLowerCase().includes("kadaluwarsa") ||
        msg.toLowerCase().includes("tidak aktif");

      if (msg === "CREDENTIAL_INVALID" || isInactiveClientError) {
        clearUnverifiedSession();
        await Swal.fire({
          icon: "error",
          title: isInactiveClientError ? "Langganan Tidak Aktif" : "Login Gagal!",
          text: isInactiveClientError
            ? "Anda tidak bisa mendapat layanan, dikarenakan RT anda sudah tidak berlangganan layanan aplikasi RT (SIRTU)/masa langganan kadaluwarsa, hubungi Ketua RT Anda"
            : loginAs === "client"
              ? "ID Client atau password tidak sesuai, pastikan ID Client dan password benar"
              : "Password tidak sesuai, pastikan password yang anda entry benar",
        });
        return;
      }

      console.error("Login error:", error);
      await Swal.fire({
        icon: "error",
        title: "Terjadi Kesalahan",
        text: msg || "Gagal memproses login.",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-cyan-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-md"
      >
        <div className="bg-white rounded-2xl shadow-xl p-8 border border-gray-100">
          <div className="text-center mb-8">
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
              className="inline-flex items-center justify-center w-16 h-16 rounded-full mb-4 overflow-hidden"
            >
              <img
                src={
                  localStorage.getItem("appLogo") ||
                  "/placeholder.svg?height=64&width=64&query=SIRTU logo"
                }
                alt="SIRTU Logo"
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.target.style.display = "none";
                  e.target.nextSibling.style.display = "flex";
                }}
              />
              <div className="w-16 h-16 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-full items-center justify-center hidden">
                <Shield className="w-8 h-8 text-white" />
              </div>
            </motion.div>
            <h1 className="text-3xl font-bold text-gray-800 mb-2">SIRTU</h1>
            <p className="text-gray-600">Sistem Informasi RT Terpadu</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <span className="block text-sm font-medium text-gray-700 mb-2">
                Login sebagai
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleLoginModeChange("user")}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    loginAs === "user"
                      ? "border-blue-500 bg-blue-50/80 shadow-sm"
                      : "border-gray-200 bg-white hover:border-gray-300"
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      loginAs === "user"
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    <User className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold ${
                        loginAs === "user" ? "text-blue-900" : "text-gray-800"
                      }`}
                    >
                      User
                    </div>
                    <div className="text-xs text-gray-500 truncate">
                      Masuk dengan No HP
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleLoginModeChange("client")}
                  className={`flex items-center gap-3 p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer ${
                    loginAs === "client"
                      ? "border-blue-500 bg-blue-50/80 shadow-sm"
                      : "border-gray-200 bg-white hover:border-gray-300"
                  }`}
                >
                  <div
                    className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                      loginAs === "client"
                        ? "bg-blue-600 text-white"
                        : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div
                      className={`text-sm font-semibold ${
                        loginAs === "client" ? "text-blue-900" : "text-gray-800"
                      }`}
                    >
                      Client
                    </div>
                    <div className="text-xs text-gray-500 truncate">
                      Masuk dengan ID Client
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                {loginAs === "client" ? "ID Client" : "No HP"}
              </label>
              <input
                type="text"
                name="identifier"
                value={formData.identifier}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                placeholder={loginAs === "client" ? "Masukkan ID Client" : "Masukkan No HP"}
                required
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  name="password"
                  value={formData.password}
                  onChange={handleInputChange}
                  className="w-full px-4 py-3 pr-12 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                  placeholder="Masukkan password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 hover:text-gray-700"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              type="submit"
              disabled={loading}
              className="w-full bg-gradient-to-r from-blue-500 to-cyan-500 text-white py-3 px-4 rounded-lg font-medium hover:from-blue-600 hover:to-cyan-600 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center cursor-pointer"
            >
              {loading ? (
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
              ) : (
                <>
                  <LogIn className="w-5 h-5 mr-2" />
                  Login
                </>
              )}
            </motion.button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => handleOpenPhoneVerification()}
                className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
              >
                Verifikasi No HP
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default LoginPage;