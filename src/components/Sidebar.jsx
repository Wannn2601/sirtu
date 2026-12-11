"use client";

import React, { useMemo, useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate, useLocation } from "react-router-dom";
import { doc, onSnapshot } from "firebase/firestore";
import { db } from "../services/firebase";
import {
  Home,
  Shield,
  Settings,
  FileText,
  Package,
  Users,
  ChevronRight,
  Table,
  Key,
  Calendar,
  Briefcase,
  UserCheck,
  Building,
  Edit,
  Trash2,
  CheckCircle,
  DollarSign,
  Monitor,
  CreditCard,
  BookOpen,
  ArrowRightLeft,
  Wallet,
  Store,
  ShoppingCart,
  BarChart3,
  TrendingUp,
  History,
  Archive,
  Info,
} from "lucide-react";
import { useAppState, useAppContext } from "../contexts/AppContext";
import {
  normalizeRoleKey,
  RESTRICTED_REPORT_FILTERS,
} from "../utils/accessControl";

const iconMap = {
  Home,
  Shield,
  Settings,
  FileText,
  Package,
  Users,
  Table,
  Key,
  Calendar,
  Briefcase,
  UserCheck,
  Building,
  Edit,
  Trash2,
  CheckCircle,
  DollarSign,
  Monitor,
  CreditCard,
  BookOpen,
  ArrowRightLeft,
  Wallet,
  Store,
  ShoppingCart,
  BarChart3,
  TrendingUp,
  History,
  Archive,
  Info,
};

const Sidebar = () => {
  const { state } = useAppState();
  const { refreshModulesFromFirebase } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();

  const [firestorePermissions, setFirestorePermissions] = useState(
    state?.permissions || {}
  );

  const userLevel = useMemo(() => {
    const fromAuth = state?.auth?.userLevel;
    const fromUser = state?.user?.level;
    let fromStorage = "";

    if (typeof window !== "undefined") {
      fromStorage = localStorage.getItem("app_user_level") || "";
      if (!fromStorage) {
        try {
          const parsed = JSON.parse(localStorage.getItem("app_user") || "{}");
          fromStorage = parsed?.level || "";
        } catch (_) {
          fromStorage = "";
        }
      }
    }

    return normalizeRoleKey(fromAuth || fromUser || fromStorage || "warga");
  }, [state?.auth?.userLevel, state?.user?.level]);

  const { sidebarOpen = true } = state?.ui || {};
  const modules = state?.modul?.modules || [];

  useEffect(() => {
    if (!modules || modules.length === 0) {
      refreshModulesFromFirebase();
    }
  }, [refreshModulesFromFirebase, modules]);

  useEffect(() => {
    const handleModulesUpdated = () => {
      refreshModulesFromFirebase();
    };

    window.addEventListener("modulesUpdated", handleModulesUpdated);
    return () => {
      window.removeEventListener("modulesUpdated", handleModulesUpdated);
    };
  }, [refreshModulesFromFirebase]);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "permissions", "default"), (snap) => {
      if (snap.exists()) {
        setFirestorePermissions(snap.data() || {});
      }
    });

    return () => unsub();
  }, []);

  useEffect(() => {
    if (state?.permissions && Object.keys(state.permissions).length > 0) {
      setFirestorePermissions(state.permissions);
    }
  }, [state?.permissions]);

  const menuItems = useMemo(() => {
    if (!modules || modules.length === 0) return [];

    const isFullAccess =
      userLevel === "superadmin" || userLevel === "client" || userLevel === "ketua rt";

    const isChildAllowedByReportScope = (child, parent) => {
      const restrictedKeywords = RESTRICTED_REPORT_FILTERS[userLevel];
      if (!restrictedKeywords) return true;

      const isUnderPelaporan =
        `${parent?.nama_modul || ""} ${parent?.url || ""}`
          .toLowerCase()
          .includes("pelaporan") ||
        `${parent?.nama_modul || ""} ${parent?.url || ""}`
          .toLowerCase()
          .includes("laporan");

      if (!isUnderPelaporan) return true;

      const childHay = `${child?.nama_modul || ""} ${child?.url || ""}`.toLowerCase();
      return restrictedKeywords.some((kw) => childHay.includes(kw));
    };

    const hasMenuAccess = (idMenu) => {
      if (isFullAccess) return true;
      const key = String(idMenu ?? "").trim();
      const roleMap = firestorePermissions?.[key];
      if (roleMap && typeof roleMap === "object") {
        return Boolean(roleMap[userLevel]);
      }
      return Boolean(state?.auth?.userPermissions?.[key]);
    };

    const parentModules = modules
      .filter((m) => {
        const hasNoParent =
          !m.id_parent || m.id_parent === null || String(m.id_parent).trim() === "";
        const isActive = m.status === "aktif";
        if (!hasNoParent || !isActive) return false;
        if (isFullAccess) return true;

        const allowedChildren = modules.filter(
          (child) =>
            String(child.id_parent || "").trim() === String(m.id_menu).trim() &&
            child.status === "aktif" &&
            hasMenuAccess(child.id_menu) &&
            isChildAllowedByReportScope(child, m)
        );

        return hasMenuAccess(m.id_menu) || allowedChildren.length > 0;
      })
      .sort(
        (a, b) => Number.parseFloat(a.id_menu) - Number.parseFloat(b.id_menu)
      );

    return parentModules.map((parent) => {
      const children = modules
        .filter((m) => {
          const isChild =
            String(m.id_parent || "").trim() === String(parent.id_menu).trim();
          const isActive = m.status === "aktif";
          return (
            isChild &&
            isActive &&
            (isFullAccess ||
              (hasMenuAccess(m.id_menu) && isChildAllowedByReportScope(m, parent)))
          );
        })
        .sort(
          (a, b) => Number.parseFloat(a.id_menu) - Number.parseFloat(b.id_menu)
        )
        .map((child) => ({
          id: child.id_menu,
          title: child.nama_modul,
          icon: iconMap[child.icon] || FileText,
          path: child.url,
        }));

      return {
        id: parent.id_menu,
        title: parent.nama_modul,
        icon: iconMap[parent.icon] || FileText,
        path: parent.url,
        children: children.length > 0 ? children : undefined,
      };
    });
  }, [modules, firestorePermissions, state?.auth?.userPermissions, userLevel]);

  const [expandedMenus, setExpandedMenus] = React.useState(["1.00", "2.00"]);

  const toggleMenu = (menuId) => {
    setExpandedMenus((prev) =>
      prev.includes(menuId)
        ? prev.filter((id) => id !== menuId)
        : [...prev, menuId]
    );
  };

  const handleMenuClick = (item) => {
    if (item.children) {
      toggleMenu(item.id);
    } else if (item.path && item.path !== "#") {
      navigate(item.path);
    }
  };

  const isCurrentPage = (path) => location.pathname === path;

  return (
    <motion.div
      initial={{ x: -300 }}
      animate={{ x: 0, width: sidebarOpen ? 256 : 64 }}
      transition={{ duration: 0.3, ease: "easeInOut" }}
      className="fixed left-0 top-0 h-full bg-white shadow-lg border-r border-gray-200 z-40 overflow-hidden"
    >
      <div className="flex flex-col h-full">
        {/* Logo */}
        <div className="flex items-center justify-center h-16 border-b border-gray-200 flex-shrink-0">
          <motion.div
            animate={{ scale: sidebarOpen ? 1 : 0.8 }}
            className="flex items-center"
          >
            <div className="w-8 h-8 rounded-lg flex items-center justify-center overflow-hidden">
              <img
                src={
                  localStorage.getItem("appLogo") ||
                  "/placeholder.svg?height=32&width=32&query=SIRTU logo"
                }
                alt="SIRTU Logo"
                className="w-full h-full object-contain"
                onError={(e) => {
                  e.target.style.display = "none";
                  e.target.nextSibling.style.display = "flex";
                }}
              />
              <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-cyan-500 rounded-lg items-center justify-center hidden">
                <Shield className="w-5 h-5 text-white" />
              </div>
            </div>
            <AnimatePresence>
              {sidebarOpen && (
                <motion.span
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -10 }}
                  className="ml-3 text-xl font-bold text-gray-800"
                >
                  SIRTU
                </motion.span>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        {/* Menu Items */}
        <div className="flex-1 overflow-y-auto py-4 scrollbar-hide">
          {menuItems.map((item) => (
            <div key={item.id} className="mb-1">
              <motion.button
                whileHover={{ backgroundColor: "#f3f4f6" }}
                onClick={() => handleMenuClick(item)}
                className={`w-full flex items-center px-4 py-3 text-left transition-colors duration-200 cursor-pointer ${
                  isCurrentPage(item.path) || expandedMenus.includes(item.id)
                    ? "bg-blue-50 text-blue-600 border-r-2 border-blue-600"
                    : "text-gray-700 hover:bg-gray-50"
                }`}
              >
                <item.icon className="w-5 h-5 flex-shrink-0" />
                <AnimatePresence>
                  {sidebarOpen && (
                    <motion.span
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      className="ml-3 flex-1 text-sm font-medium"
                    >
                      {item.title}
                    </motion.span>
                  )}
                </AnimatePresence>
                {item.children && sidebarOpen && (
                  <motion.div
                    animate={{
                      rotate: expandedMenus.includes(item.id) ? 90 : 0,
                    }}
                    transition={{ duration: 0.2 }}
                  >
                    <ChevronRight className="w-4 h-4" />
                  </motion.div>
                )}
              </motion.button>

              {/* Submenu */}
              <AnimatePresence>
                {item.children &&
                  expandedMenus.includes(item.id) &&
                  sidebarOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.3 }}
                      className="overflow-hidden"
                    >
                      {item.children.map((child) => (
                        <motion.button
                          key={child.id}
                          whileHover={{ backgroundColor: "#f9fafb" }}
                          onClick={() => navigate(child.path)}
                          className={`w-full flex items-center px-8 py-2 text-left text-sm transition-colors duration-200 cursor-pointer ${
                            isCurrentPage(child.path)
                              ? "bg-blue-50 text-blue-600"
                              : "text-gray-600 hover:bg-gray-50"
                          }`}
                        >
                          <child.icon className="w-4 h-4 mr-3 flex-shrink-0" />
                          <span className="text-xs">{child.title}</span>
                        </motion.button>
                      ))}
                    </motion.div>
                  )}
              </AnimatePresence>
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
};

export default Sidebar;