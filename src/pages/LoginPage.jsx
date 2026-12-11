"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff, LogIn, Shield } from "lucide-react";
import Swal from "sweetalert2";
import { useAppDispatch, useAppContext } from "../contexts/AppContext";
import { doc, getDoc } from "firebase/firestore";
import { db } from "../services/firebase";
import { normalizeRoleKey } from "../utils/accessControl";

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
          </form>
        </div>
      </motion.div>
    </div>
  );
};

export default LoginPage;