"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff, LogIn, Shield } from "lucide-react";
import Swal from "sweetalert2";
import { useAppDispatch, useAppContext } from "../contexts/AppContext";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../services/firebase";
import { normalizeRoleKey } from "../utils/accessControl";

const TOKEN_EXPIRY_MS = 5 * 60 * 1000; // 5 menit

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

const normalizePhoneNumber = (rawPhone) => {
  let cleaned = String(rawPhone || "").replace(/[^0-9]/g, "");
  if (cleaned.startsWith("0")) {
    cleaned = `62${cleaned.slice(1)}`;
  }
  return cleaned;
};

const sendTokenViaFonnte = async (targetPhone, token) => {
  const fonnteToken =
    process.env.NEXT_PUBLIC_FONNTE_TOKEN ||
    process.env.REACT_APP_FONNTE_TOKEN ||
    "";

  if (!fonnteToken) {
    throw new Error(
      "Token API Fonnte belum dikonfigurasi (NEXT_PUBLIC_FONNTE_TOKEN)."
    );
  }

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

const LoginPage = () => {
  const [formData, setFormData] = useState({
    username: "",
    password: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const dispatch = useAppDispatch();
  const { loginWithFirebase } = useAppContext();

  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const loadRolePermissionsFromFirebase = async (rawLevel) => {
    const roleKey = normalizeRoleKey(rawLevel);
    const permSnap = await getDoc(doc(db, "permissions", "default"));
    const allPermissions = permSnap.exists() ? permSnap.data() || {} : {};

    dispatch({ type: "UPDATE_PERMISSIONS", payload: allPermissions });

    // Superadmin mendapat akses penuh ke seluruh menu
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

  const openTokenVerificationPopup = async (phoneNumber, generatedToken, expiresAt) => {
    const verifyResult = await Swal.fire({
      title: "Verifikasi 6 Token",
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.5">
          <p style="margin-bottom:8px">Token (6 huruf & angka acak) telah dikirim ke WhatsApp <b>+${phoneNumber}</b>.</p>
          <p style="margin-bottom:12px;color:#b91c1c;font-weight:600">Masa berlaku token: 5 menit. Lebih dari 5 menit token tidak dapat digunakan.</p>
          <input
            id="swal-token-input"
            type="text"
            maxlength="6"
            autocomplete="off"
            placeholder="Masukkan 6 karakter token"
            style="width:100%;padding:10px 12px;border:1px solid #d1d5db;border-radius:8px;font-size:16px;letter-spacing:4px;text-transform:uppercase;text-align:center"
          />
        </div>
      `,
      confirmButtonText: "Verifikasi Token",
      cancelButtonText: "Batal",
      showCancelButton: true,
      allowOutsideClick: false,
      preConfirm: () => {
        const inputEl = document.getElementById("swal-token-input");
        const enteredToken = String(inputEl?.value || "")
          .trim()
          .toUpperCase();

        if (Date.now() > expiresAt) {
          Swal.showValidationMessage(
            "Token sudah kadaluarsa (lebih dari 5 menit) dan tidak dapat digunakan."
          );
          return false;
        }

        if (enteredToken.length !== 6) {
          Swal.showValidationMessage("Token harus terdiri dari 6 karakter.");
          return false;
        }

        if (enteredToken !== generatedToken) {
          Swal.showValidationMessage("Token tidak sesuai. Silakan periksa kembali.");
          return false;
        }

        return enteredToken;
      },
    });

    if (verifyResult.isConfirmed && verifyResult.value) {
      if (Date.now() > expiresAt) {
        await Swal.fire({
          icon: "error",
          title: "Token Kadaluarsa",
          text: "Token berlaku maksimal 5 menit. Lebih dari 5 menit token tidak dapat digunakan.",
        });
        return;
      }

      localStorage.setItem(
        "sirtu_verified_phone",
        JSON.stringify({
          phone: phoneNumber,
          verifiedAt: new Date().toISOString(),
        })
      );

      await Swal.fire({
        icon: "success",
        title: "Verifikasi Berhasil",
        text: `Nomor HP +${phoneNumber} berhasil diverifikasi.`,
        timer: 1800,
        showConfirmButton: false,
      });
    }
  };

  const handleOpenPhoneVerification = async () => {
    const phonePopup = await Swal.fire({
      title: "Verifikasi No.HP",
      html: `
        <div style="text-align:left;font-size:14px;line-height:1.5">
          <p style="margin-bottom:8px">Masukkan nomor HP aktif yang terhubung dengan WhatsApp.</p>
          <p style="margin-bottom:12px;color:#4b5563">Sistem akan mengirimkan <b>6 token acak</b> (kombinasi huruf dan angka). Token hanya berlaku selama <b>5 menit</b>.</p>
          <input
            id="swal-phone-input"
            type="tel"
            placeholder="Contoh: 081234567890 atau 6281234567890"
            style="width:100%;padding:10px 12px;border:1px solid #d1d5db;border-radius:8px;font-size:14px"
          />
        </div>
      `,
      confirmButtonText: "Kirim",
      cancelButtonText: "Batal",
      showCancelButton: true,
      allowOutsideClick: false,
      preConfirm: () => {
        const rawVal = document.getElementById("swal-phone-input")?.value || "";
        const normalized = normalizePhoneNumber(rawVal);
        if (!normalized || normalized.length < 9) {
          Swal.showValidationMessage("Masukkan nomor HP yang valid.");
          return false;
        }
        return normalized;
      },
    });

    if (!phonePopup.isConfirmed || !phonePopup.value) return;

    const targetPhone = phonePopup.value;
    const token = generateRandomAlphanumericToken(6);
    const expiresAt = Date.now() + TOKEN_EXPIRY_MS;

    Swal.fire({
      title: "Mengirim Token...",
      text: `Mengirim 6 token ke +${targetPhone} via Fonnte`,
      allowOutsideClick: false,
      didOpen: () => {
        Swal.showLoading();
      },
    });

    try {
      await sendTokenViaFonnte(targetPhone, token);
      Swal.close();
      await openTokenVerificationPopup(targetPhone, token, expiresAt);
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: "Gagal Mengirim Token",
        text: err?.message || "Terjadi kesalahan saat mengirim WA melalui Fonnte.",
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const userData = await loginWithFirebase(
        formData.username,
        formData.password
      );

      const { roleKey, menuPermissions } = await loadRolePermissionsFromFirebase(
        userData.level
      );

      const enrichedUser = {
        ...userData,
        level: roleKey,
      };

      dispatch({ type: "SET_USER", payload: enrichedUser });
      dispatch({
        type: "SET_USER_PERMISSIONS",
        payload: {
          userLevel: roleKey,
          userPermissions: menuPermissions,
        },
      });

      localStorage.setItem("app_user", JSON.stringify(enrichedUser));
      localStorage.setItem("app_user_level", roleKey);
      localStorage.setItem(
        "app_user_permissions",
        JSON.stringify(menuPermissions)
      );
      if (userData.id !== undefined && userData.id !== null) {
        localStorage.setItem("userId", String(userData.id));
      }

      Swal.fire({
        icon: "success",
        title: "Login Berhasil!",
        text: `Selamat datang, ${userData.nama || userData.username}`,
        timer: 1800,
        showConfirmButton: false,
      });

      window.location.href = "/dashboard";
    } catch (error) {
      Swal.fire({
        icon: "error",
        title: "Login Gagal!",
        text: error.message || "Username atau password salah",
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
          {/* Logo and Title */}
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

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Username
              </label>
              <input
                type="text"
                name="username"
                value={formData.username}
                onChange={handleInputChange}
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all duration-200"
                placeholder="Masukkan username"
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
                  Masuk
                </>
              )}
            </motion.button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={handleOpenPhoneVerification}
                className="text-sm font-medium text-blue-600 hover:text-blue-700 hover:underline cursor-pointer"
              >
                Verifikasi No.HP
              </button>
            </div>
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default LoginPage;