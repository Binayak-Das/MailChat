import { cookieStorage } from '../services/storage';
import { auth } from '../config/firebase';
import { useState, useEffect, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import {
  Shield,
  Users,
  UserCheck,
  Clock,
  Search,
  LogOut,
  Sun,
  Moon,
  Check,
  AlertCircle,
  Loader2,
  ChevronDown,
  Menu,
  X,
  RefreshCw,
  Mail,
  MessageSquare,
  Bell,
  Activity,
  AlertTriangle,
  UserX,
  Trash2,
  Edit2,
  CheckCircle,
  Radio,
  Settings,
  BellRing,
  Volume2,
  Save,
  User as UserIcon,
  Info,
  ShieldCheck,
  KeyRound,
  Video,
  ArrowLeft,
  Bot,
  Send,
  BarChart3,
  TrendingUp,
  Server,
  Paperclip,
} from "lucide-react";
import {
  getAllUsers,
  updateUserRole,
  updateProfile,
  getPlatformActivity,
  adminDeleteUser,
  adminToggleBan,
  getAllReports,
  updateReport,
  fetchChats,
  send2faSetupOtp,
  enable2fa,
  disable2fa,
  getPresenceStatus,
  getAdminChatbotQueries,
  solveAdminChatbotQuery,
} from "../services/api";
import MailModule from "../components/mail/MailModule";
import ChatModule from "../components/chat/ChatModule";
import MeetModule from "../components/meet/MeetModule";
import UserAvatar from "../components/common/UserAvatar";
import ProfileAvatarEditor from "../components/common/ProfileAvatarEditor";
import { initSocket } from "../services/socket";
import { playWhatsAppNotificationSound } from "../services/sound";
import {
  sendDesktopNotification,
  requestPushPermission,
  getPushPermission,
} from "../services/pushNotification";

// Format date as dd/mm/yyyy in Indian Standard Time
const formatDateDDMMYYYY = (dateVal) => {
  if (!dateVal) return "";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  });
};

// Admin dashboard for managing users, reports, platform activity, mail, chats, and settings
export default function AdminDashboard({ user = {}, onLogout, onUserUpdate }) {
  const { module } = useParams();
  const navigate = useNavigate();
  const activeTab = module || "users";
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const dropdownRef = useRef(null);

  const [adminNameInput, setAdminNameInput] = useState(user.name || "");
  const [updatingProfile, setUpdatingProfile] = useState(false);

  useEffect(() => {
    setAdminNameInput(user.name || "");
  }, [user.name]);

  const [users, setUsers] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [errorMsg, setErrorMsg] = useState("");

  const [chatbotQueries, setChatbotQueries] = useState([]);
  const [chatbotStats, setChatbotStats] = useState({ total: 0, solved: 0, pending: 0 });
  const [loadingChatbotQueries, setLoadingChatbotQueries] = useState(false);
  const [chatbotFilter, setChatbotFilter] = useState("all");
  const [chatbotSearch, setChatbotSearch] = useState("");
  const [solutionInputs, setSolutionInputs] = useState({});
  const [solvingQueryId, setSolvingQueryId] = useState(null);
  const [selectedChatbotUserId, setSelectedChatbotUserId] = useState(null);
  const [chatbotChatFilter, setChatbotChatFilter] = useState("all");
  const chatbotChatEndRef = useRef(null);

  const [twoFactorLoading, setTwoFactorLoading] = useState(false);
  const [show2faSetupModal, setShow2faSetupModal] = useState(false);
  const [twoFactorSetupOtp, setTwoFactorSetupOtp] = useState("");
  const [twoFactorStep, setTwoFactorStep] = useState(1);
  const [twoFactorCooldown, setTwoFactorCooldown] = useState(0);
  const [show2faDisableModal, setShow2faDisableModal] = useState(false);

  useEffect(() => {
    let timer;
    if (twoFactorCooldown > 0) {
      timer = setTimeout(
        () => setTwoFactorCooldown(twoFactorCooldown - 1),
        1000,
      );
    }
    return () => clearTimeout(timer);
  }, [twoFactorCooldown]);

  // Returns a fresh Firebase ID token or falls back to the stored session token
  const getFreshSessionToken = async () => {
    if (auth.currentUser) {
      try {
        const fbToken = await auth.currentUser.getIdToken(true);
        cookieStorage.setItem("mailchat_token", fbToken);
        return fbToken;
      } catch {
        // Fallback to stored token
      }
    }
    return cookieStorage.getItem("mailchat_token");
  };

  // Sends a 6-digit OTP to start enabling two-factor authentication
  const handleStart2faSetup = async () => {
    const token = await getFreshSessionToken();
    if (!token) return;
    setTwoFactorLoading(true);
    try {
      const res = await send2faSetupOtp(token);
      showToast(
        res.message || "Verification code sent to your email",
        "success",
      );
      setTwoFactorStep(2);
      setTwoFactorCooldown(60);
      setTwoFactorSetupOtp("");
    } catch (err) {
      showToast(err.message || "Failed to send 2FA verification code", "error");
    } finally {
      setTwoFactorLoading(false);
    }
  };

  // Verifies the setup OTP and enables two-factor authentication
  const handleConfirmEnable2fa = async (e) => {
    if (e) e.preventDefault();
    if (!twoFactorSetupOtp || twoFactorSetupOtp.trim().length < 6) {
      showToast("Please enter the full 6-digit verification code", "error");
      return;
    }
    const token = await getFreshSessionToken();
    if (!token) return;

    setTwoFactorLoading(true);
    try {
      const res = await enable2fa(token, { otp: twoFactorSetupOtp.trim() });
      if (res.user) {
        if (onUserUpdate) onUserUpdate(res.user);
      }
      showToast("Two-Factor Authentication is now ENABLED!", "success");
      setShow2faSetupModal(false);
      setTwoFactorStep(1);
      setTwoFactorSetupOtp("");
    } catch (err) {
      showToast(err.message || "Invalid or expired verification code", "error");
    } finally {
      setTwoFactorLoading(false);
    }
  };

  // Disables two-factor authentication for the admin account
  const handleConfirmDisable2fa = async () => {
    const token = await getFreshSessionToken();
    if (!token) return;

    setTwoFactorLoading(true);
    try {
      const res = await disable2fa(token);
      if (res.user) {
        if (onUserUpdate) onUserUpdate(res.user);
      }
      showToast("Two-Factor Authentication has been DISABLED", "info");
      setShow2faDisableModal(false);
    } catch (err) {
      showToast(err.message || "Failed to disable 2FA", "error");
    } finally {
      setTwoFactorLoading(false);
    }
  };

  // Opens either the 2FA setup or disable confirmation modal
  const handleToggle2fa = () => {
    if (user.twoFactorEnabled) {
      setShow2faDisableModal(true);
    } else {
      setShow2faSetupModal(true);
      setTwoFactorStep(1);
      setTwoFactorSetupOtp("");
    }
  };

  const [activityData, setActivityData] = useState(null);
  const [loadingActivity, setLoadingActivity] = useState(false);
  const [analyticsPeriod, setAnalyticsPeriod] = useState("daily");

  const [reports, setReports] = useState([]);
  const [loadingReports, setLoadingReports] = useState(false);
  const [reportFilter, setReportFilter] = useState("all");
  const [processingReportId, setProcessingReportId] = useState(null);

  const [unreadEmailCount, setUnreadEmailCount] = useState(0);
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  const showToast = useCallback(() => {}, []);

  const [isDark, setIsDark] = useState(() => {
    return cookieStorage.getItem("mailchat_theme") === "dark";
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add("dark");
      root.classList.remove("light");
      cookieStorage.setItem("mailchat_theme", "dark");
    } else {
      root.classList.remove("dark");
      root.classList.add("light");
      cookieStorage.setItem("mailchat_theme", "light");
    }
  }, [isDark]);

  useEffect(() => {
    // Closes the admin profile dropdown when clicking outside
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setUserDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const token = cookieStorage.getItem("mailchat_token");

  const [pushNotificationsEnabled, setPushNotificationsEnabled] = useState(
    () => {
      return (
        cookieStorage.getItem("mailchat_pref_push_notifications") === "true"
      );
    },
  );
  const [pushPermission, setPushPermission] = useState(() =>
    getPushPermission(),
  );

  const [desktopAudioAlerts, setDesktopAudioAlerts] = useState(() => {
    const saved = cookieStorage.getItem("mailchat_pref_audio_alerts");
    return saved !== null ? saved === "true" : true;
  });

  const [emailNotifications, setEmailNotifications] = useState(() => {
    const saved = cookieStorage.getItem("mailchat_pref_email_notifications");
    return saved !== null ? saved === "true" : true;
  });

  const [adminPriorityAlerts, setAdminPriorityAlerts] = useState(() => {
    const saved = cookieStorage.getItem("mailchat_pref_admin_priority_alerts");
    return saved !== null ? saved === "true" : true;
  });

  // Requests permission and toggles desktop push notifications
  const handleTogglePushNotifications = async () => {
    if (pushPermission !== "granted") {
      const result = await requestPushPermission();
      setPushPermission(result);
      if (result === "granted") {
        setPushNotificationsEnabled(true);
        cookieStorage.setItem("mailchat_pref_push_notifications", "true");
        showToast("Push notifications enabled successfully", "success");
        sendDesktopNotification("MailChat Admin Push Notifications", {
          body: "You will receive instant native desktop notifications for reports, system activity, emails, and chats.",
        });
      } else {
        showToast(
          "Push notifications permission was not granted by your browser",
          "error",
        );
      }
    } else {
      const next = !pushNotificationsEnabled;
      setPushNotificationsEnabled(next);
      cookieStorage.setItem("mailchat_pref_push_notifications", String(next));
      showToast(
        next ? "Push notifications turned ON" : "Push notifications paused",
      );
    }
  };

  // Toggles desktop notification sound alerts
  const toggleDesktopAudioAlerts = () => {
    setDesktopAudioAlerts((prev) => {
      const next = !prev;
      cookieStorage.setItem("mailchat_pref_audio_alerts", String(next));
      showToast(
        next ? "Desktop audio alerts enabled" : "Desktop audio alerts muted",
      );
      return next;
    });
  };

  // Toggles email summary notifications
  const toggleEmailNotifications = () => {
    setEmailNotifications((prev) => {
      const next = !prev;
      cookieStorage.setItem("mailchat_pref_email_notifications", String(next));
      showToast(next ? "Email summaries enabled" : "Email summaries paused");
      return next;
    });
  };

  // Toggles high-priority admin alerts
  const toggleAdminPriorityAlerts = () => {
    setAdminPriorityAlerts((prev) => {
      const next = !prev;
      cookieStorage.setItem("mailchat_pref_admin_priority_alerts", String(next));
      showToast(
        next ? "Admin priority alerts enabled" : "Admin priority alerts paused",
      );
      return next;
    });
  };

  // Triggers a test sound and desktop notification
  const handleSendTestNotification = async () => {
    let perm = pushPermission;
    if (perm !== "granted") {
      perm = await requestPushPermission();
      setPushPermission(perm);
    }

    if (perm === "granted") {
      setPushNotificationsEnabled(true);
      cookieStorage.setItem("mailchat_pref_push_notifications", "true");
    }

    const audioPref = cookieStorage.getItem("mailchat_pref_audio_alerts");
    if (audioPref !== "false") {
      playWhatsAppNotificationSound();
    }

    sendDesktopNotification("MailChat Admin Notification Test", {
      body: "Instant desktop popups are active! Live alerts are working.",
      force: true,
    });

    showToast(
      "Test notification triggered! If no Windows desktop banner appears, verify Windows Do Not Disturb is OFF.",
      "success",
    );
  };

  // Fetches all users and their online presence status
  const fetchUsers = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErrorMsg("");
    try {
      const [res, presRes] = await Promise.all([
        getAllUsers(token),
        getPresenceStatus(token).catch(() => ({ onlineUsers: [] })),
      ]);
      setUsers(res.users || []);
      if (presRes?.onlineUsers) {
        setOnlineUsers(presRes.onlineUsers);
      }
    } catch (err) {
      setErrorMsg(err.message || "Failed to load users");
    } finally {
      setLoading(false);
    }
  }, [token]);

  // Fetches platform-wide activity statistics
  const fetchActivity = useCallback(async (periodOverride) => {
    if (!token) return;
    const targetPeriod =
      typeof periodOverride === "string" ? periodOverride : analyticsPeriod;
    setLoadingActivity(true);
    try {
      const res = await getPlatformActivity(token, targetPeriod);
      setActivityData(res);
    } catch (err) {
      console.error("Failed to load activity:", err);
    } finally {
      setLoadingActivity(false);
    }
  }, [token, analyticsPeriod]);

  // Fetches moderation reports filtered by status
  const fetchReportsData = useCallback(async () => {
    if (!token) return;
    setLoadingReports(true);
    try {
      const res = await getAllReports(token, reportFilter);
      setReports(res.reports || []);
    } catch (err) {
      console.error("Failed to load reports:", err);
    } finally {
      setLoadingReports(false);
    }
  }, [token, reportFilter]);

  // Fetches all user queries to MailChat AI filtered by status
  const fetchChatbotQueries = useCallback(async () => {
    if (!token) return;
    setLoadingChatbotQueries(true);
    try {
      const res = await getAdminChatbotQueries(token, chatbotFilter);
      setChatbotQueries(res.queries || []);
      if (res.stats) setChatbotStats(res.stats);
    } catch (err) {
      console.error("Failed to load chatbot queries:", err);
    } finally {
      setLoadingChatbotQueries(false);
    }
  }, [token, chatbotFilter]);

  // Submits an admin solution for an unresolved/pending chatbot query
  const handleSolveChatbotQuery = async (queryId) => {
    const text = (solutionInputs[queryId] || "").trim();
    if (!text) return;
    setSolvingQueryId(queryId);
    try {
      const res = await solveAdminChatbotQuery(token, queryId, text);
      const updated = res.queryRecord;
      setChatbotQueries((prev) =>
        prev.map((q) => (q._id === queryId ? updated : q))
      );
      setSolutionInputs((prev) => ({ ...prev, [queryId]: "" }));
      showToast("Solution saved and query marked as solved.", "success");
      fetchChatbotQueries();
    } catch (err) {
      showToast(err.message || "Failed to save solution.", "error");
    } finally {
      setSolvingQueryId(null);
    }
  };

  const processedMessageIdsRef = useRef(new Set());

  useEffect(() => {
    if (activeTab === "chatbot-queries" && selectedChatbotUserId) {
      const timer = setTimeout(() => {
        chatbotChatEndRef.current?.scrollIntoView({ behavior: "smooth" });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [activeTab, selectedChatbotUserId, chatbotChatFilter, chatbotQueries]);

  // Calculates the initial unread chat message count
  const fetchInitialChatsUnread = useCallback(async () => {
    if (!token) return;
    try {
      const data = await fetchChats(token);
      if (data && data.chats) {
        const total = data.chats.reduce(
          (acc, c) => acc + (c.unreadCount || 0),
          0,
        );
        setUnreadChatCount(total);
      }
    } catch { }
  }, [token]);

  useEffect(() => {
    if (activeTab === "users") fetchUsers();
    if (activeTab === "activity") fetchActivity();
    if (activeTab === "reports") fetchReportsData();
    if (activeTab === "chatbot-queries") fetchChatbotQueries();
    fetchInitialChatsUnread();
  }, [
    activeTab,
    fetchUsers,
    fetchActivity,
    fetchReportsData,
    fetchChatbotQueries,
    fetchInitialChatsUnread,
  ]);

  useEffect(() => {
    if (!user) return;
    const socket = initSocket(user);

    // Alerts the admin when a new chat message arrives outside the Chats tab
    const handleChatActivity = ({ chatId, message }) => {
      if (message) {
        const msgId = (message._id || message.id)?.toString();
        if (msgId) {
          if (processedMessageIdsRef.current.has(msgId)) {
            return;
          }
          processedMessageIdsRef.current.add(msgId);
          if (processedMessageIdsRef.current.size > 200) {
            const first = processedMessageIdsRef.current.values().next().value;
            processedMessageIdsRef.current.delete(first);
          }
        }
      }

      if (activeTab !== "chats") {
        const audioPref = cookieStorage.getItem("mailchat_pref_audio_alerts");
        if (audioPref !== "false") playWhatsAppNotificationSound();
        setUnreadChatCount((prev) => prev + 1);
        sendDesktopNotification(
          `Chat message from ${message?.sender?.name || "Someone"}`,
          {
            body: message?.content || "New attachment sent",
          },
        );
        showToast(
          `Message from ${message?.sender?.name || "Someone"}: ${message?.content || "Attachment"}`,
          "info",
        );
      }
    };

    // Alerts the admin and increments unread count when a new email arrives
    const handleNewEmail = (emailData) => {
      if (emailData?.isSpam) return;
      setUnreadEmailCount((prev) => prev + 1);
      sendDesktopNotification(
        `New Email from ${emailData.sender || "Someone"}`,
        {
          body: emailData.subject || "You received a new email",
        },
      );
      showToast(`New email received from ${emailData.sender}`, "info");
    };

    // Alerts the admin and refreshes data when a new user report is filed
    const handleNewReport = (report) => {
      const audioPref = cookieStorage.getItem("mailchat_pref_audio_alerts");
      if (audioPref !== "false") playWhatsAppNotificationSound();
      showToast(
        `Account reported: ${report.reportedUser?.name} (${report.reason})`,
        "warning",
      );
      sendDesktopNotification("New Account Report Filed", {
        body: `${report.reporter?.name} reported ${report.reportedUser?.name} for "${report.reason}".`,
      });
      if (activeTab === "reports") fetchReportsData();
      if (activeTab === "activity") fetchActivity();
    };

    // Plays a sound and shows a toast/desktop alert for new notifications
    const handleNewNotification = (notif) => {
      if (notif?.type !== "email") {
        const audioPref = cookieStorage.getItem("mailchat_pref_audio_alerts");
        if (audioPref !== "false") playWhatsAppNotificationSound();
      }
      sendDesktopNotification(notif.title, {
        body: notif.message,
        tag: `notif-${notif.id || notif._id}`,
      });
      showToast(`${notif.title}: ${notif.message}`, "info");
    };

    // Refreshes the user list or activity stats when a user changes
    const handleUserUpdate = () => {
      if (activeTab === "users") fetchUsers();
      if (activeTab === "activity") fetchActivity();
    };

    // Refreshes unread chat count when the admin reads messages
    const handleMessagesRead = ({ chatId, userId }) => {
      const myId = (user._id || user.id)?.toString();
      if (userId?.toString() === myId) {
        fetchInitialChatsUnread();
      }
    };

    // Updates the list of online user IDs
    const handleOnlineUsers = (onlineList) => {
      if (Array.isArray(onlineList)) setOnlineUsers(onlineList);
    };

    // Updates a single user's online status and last-seen timestamp
    const handleUserPresence = (data) => {
      if (data?.onlineUsers) setOnlineUsers(data.onlineUsers);
      if (data?.userId) {
        setUsers((prev) =>
          prev.map((u) => {
            if ((u._id || u.id)?.toString() === data.userId?.toString()) {
              return {
                ...u,
                isOnline: data.status === "online",
                lastSeen: data.lastSeen || new Date(),
              };
            }
            return u;
          }),
        );
      }
    };

    socket.on("online_users", handleOnlineUsers);
    socket.on("user_presence", handleUserPresence);
    socket.on("chat_activity", handleChatActivity);
    socket.on("new_email", handleNewEmail);
    socket.on("new_report", handleNewReport);
    socket.on("new_notification", handleNewNotification);
    socket.on("user_registered", handleUserUpdate);
    socket.on("user_updated", handleUserUpdate);
    socket.on("user_deleted", handleUserUpdate);
    socket.on("messages_read", handleMessagesRead);

    return () => {
      socket.off("online_users", handleOnlineUsers);
      socket.off("user_presence", handleUserPresence);
      socket.off("chat_activity", handleChatActivity);
      socket.off("new_email", handleNewEmail);
      socket.off("new_report", handleNewReport);
      socket.off("new_notification", handleNewNotification);
      socket.off("user_registered", handleUserUpdate);
      socket.off("user_updated", handleUserUpdate);
      socket.off("user_deleted", handleUserUpdate);
      socket.off("messages_read", handleMessagesRead);
    };
  }, [
    user,
    activeTab,
    fetchUsers,
    fetchActivity,
    fetchReportsData,
    showToast,
    fetchInitialChatsUnread,
  ]);

  // Changes a user's role (e.g. user, admin, pending)
  const handleRoleChange = async (userId, newRole) => {
    setUpdatingId(userId);
    setErrorMsg("");
    try {
      const res = await updateUserRole(token, userId, newRole);
      setUsers((prev) =>
        prev.map((u) => (u._id === userId ? { ...u, role: res.user.role } : u)),
      );
      showToast("User role updated", "success");
    } catch (err) {
      setErrorMsg(err.message || "Failed to update user role");
    } finally {
      setUpdatingId(null);
    }
  };

  // Bans or unbans a user account after confirmation
  const handleToggleBan = async (targetUser) => {
    const isBanned = targetUser.status === "banned";
    const nextStatus = isBanned ? "active" : "banned";
    if (
      !window.confirm(
        `${isBanned ? "Unban" : "Ban"} user "${targetUser.name}"?`,
      )
    )
      return;

    setUpdatingId(targetUser._id);
    try {
      const res = await adminToggleBan(token, targetUser._id, nextStatus);
      setUsers((prev) =>
        prev.map((u) =>
          u._id === targetUser._id ? { ...u, status: res.user.status } : u,
        ),
      );
      showToast(`User is now ${nextStatus}`, "success");
      fetchActivity();
    } catch (err) {
      showToast(err.message || "Failed to update status", "error");
    } finally {
      setUpdatingId(null);
    }
  };

  // Permanently deletes a user account after confirmation
  const handleDeleteUser = async (targetUser) => {
    if (
      !window.confirm(
        `Permanently delete account for "${targetUser.name}"? This action cannot be undone.`,
      )
    )
      return;

    setUpdatingId(targetUser._id);
    try {
      await adminDeleteUser(token, targetUser._id);
      setUsers((prev) => prev.filter((u) => u._id !== targetUser._id));
      showToast("User account deleted permanently", "success");
      fetchActivity();
    } catch (err) {
      showToast(err.message || "Failed to delete user", "error");
    } finally {
      setUpdatingId(null);
    }
  };

  // Updates a moderation report's status and action taken
  const handleUpdateReport = async (reportId, status, actionTaken = "") => {
    setProcessingReportId(reportId);
    try {
      await updateReport(token, reportId, { status, actionTaken });
      setReports((prev) =>
        prev.map((r) =>
          r._id === reportId
            ? { ...r, status, actionTaken: actionTaken || r.actionTaken }
            : r,
        ),
      );
      showToast(`Report marked as ${status}`, "success");
      fetchActivity();
    } catch (err) {
      showToast(err.message || "Failed to update report", "error");
    } finally {
      setProcessingReportId(null);
    }
  };

  // Bans a reported user and marks the associated report as resolved
  const handleBanReportedAccount = async (report) => {
    const reportedId = report.reportedUser?._id || report.reportedUser?.id;
    if (!reportedId) return;
    if (!window.confirm(`Ban reported account "${report.reportedUser?.name}"?`))
      return;

    setProcessingReportId(report._id);
    try {
      await adminToggleBan(token, reportedId, "banned");
      await updateReport(token, report._id, {
        status: "resolved",
        actionTaken: "Account Banned by Admin",
      });
      setReports((prev) =>
        prev.map((r) =>
          r._id === report._id
            ? {
              ...r,
              status: "resolved",
              actionTaken: "Account Banned by Admin",
            }
            : r,
        ),
      );
      showToast(`Account banned and report marked resolved`, "success");
      fetchUsers();
      fetchActivity();
    } catch (err) {
      showToast(err.message || "Failed to ban user", "error");
    } finally {
      setProcessingReportId(null);
    }
  };

  // Saves the admin's updated display name
  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault();
    if (!adminNameInput.trim()) {
      showToast("Name cannot be empty", "error");
      return;
    }
    setUpdatingProfile(true);
    try {
      const res = await updateProfile(token, { name: adminNameInput.trim() });
      if (res.user) {
        if (onUserUpdate) onUserUpdate(res.user);
        showToast("Admin profile name updated", "success");
        setShowProfileModal(false);
      }
    } catch (err) {
      showToast(err.message || "Failed to update name", "error");
    } finally {
      setUpdatingProfile(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const matchesStatus =
      statusFilter === "all" || (u.status || "active") === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const totalUsers = users.length;
  const adminCount = users.filter((u) => u.role === "admin").length;
  const userCount = users.filter((u) => u.role === "user").length;
  const pendingCount = users.filter((u) => u.role === "pending").length;
  const bannedCount = users.filter((u) => u.status === "banned").length;

  return (
    <div className="flex h-screen h-[100dvh] w-full max-w-full bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 font-sans overflow-hidden transition-colors duration-200">
      <aside
        className={`
        fixed inset-y-0 left-0 z-50 w-68 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between transition-transform duration-200 md:static md:translate-x-0
        ${mobileSidebarOpen ? "translate-x-0" : "-translate-x-full"}
      `}
      >
        <div>
          <div className="h-18 px-5 flex items-center justify-between border-b border-slate-200 dark:border-slate-800">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center shadow-md shadow-indigo-600/20 shrink-0">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <div>
                <span className="font-extrabold text-xl text-slate-900 dark:text-white tracking-tight">
                  Mail
                  <span className="text-indigo-600 dark:text-indigo-400">
                    Chat
                  </span>
                </span>
                <div className="text-xs text-indigo-600 dark:text-indigo-400 font-bold tracking-wide">
                  Admin Console
                </div>
              </div>
            </div>
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="md:hidden p-1.5 rounded-lg text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <nav className="p-3 space-y-1.5">
            <button
              onClick={() => {
                navigate("/admin/users");
                setMobileSidebarOpen(false);
              }}
              className={`w-full px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${activeTab === "users"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
            >
              <div className="flex items-center gap-3">
                <Users className="w-4.5 h-4.5 shrink-0" />
                <span>Users & Roles</span>
              </div>
              {pendingCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${activeTab === "users"
                    ? "bg-white/20 text-white"
                    : "bg-amber-100 dark:bg-amber-900/60 text-amber-800 dark:text-amber-300"
                    }`}
                >
                  {pendingCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                navigate("/admin/mails");
                setMobileSidebarOpen(false);
              }}
              className={`w-full px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${activeTab === "mails" || activeTab === "inbox"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
            >
              <div className="flex items-center gap-3">
                <Mail className="w-4.5 h-4.5 shrink-0" />
                <span>Mails</span>
              </div>
              {unreadEmailCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${activeTab === "mails" || activeTab === "inbox"
                    ? "bg-white/20 text-white"
                    : "bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300"
                    }`}
                >
                  {unreadEmailCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                navigate("/admin/chats");
                setMobileSidebarOpen(false);
              }}
              className={`w-full px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${activeTab === "chats"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
            >
              <div className="flex items-center gap-3">
                <MessageSquare className="w-4.5 h-4.5 shrink-0" />
                <span>Chats</span>
              </div>
              {unreadChatCount > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${activeTab === "chats"
                    ? "bg-white/20 text-white"
                    : "bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300"
                    }`}
                >
                  {unreadChatCount}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                navigate("/admin/meet");
                setMobileSidebarOpen(false);
              }}
              className={`w-full px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${activeTab === "meet"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
            >
              <div className="flex items-center gap-3">
                <Video className="w-4.5 h-4.5 shrink-0" />
                <span>Meet</span>
              </div>

            </button>

            <button
              onClick={() => {
                navigate("/admin/activity");
                setMobileSidebarOpen(false);
              }}
              className={`w-full px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${activeTab === "activity"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
            >
              <div className="flex items-center gap-3">
                <Activity className="w-4.5 h-4.5 shrink-0" />
                <span>Platform Activity</span>
              </div>
            </button>

            <button
              onClick={() => {
                navigate("/admin/reports");
                setMobileSidebarOpen(false);
              }}
              className={`w-full px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${activeTab === "reports"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
            >
              <div className="flex items-center gap-3">
                <AlertTriangle className="w-4.5 h-4.5 shrink-0" />
                <span>Reported Accounts</span>
              </div>
            </button>

            <button
              onClick={() => {
                navigate("/admin/chatbot-queries");
                setMobileSidebarOpen(false);
              }}
              className={`w-full px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${activeTab === "chatbot-queries"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
            >
              <div className="flex items-center gap-3">
                <Bot className="w-4.5 h-4.5 shrink-0" />
                <span>Chatbot Queries</span>
              </div>
              {chatbotStats.pending > 0 && (
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-bold ${activeTab === "chatbot-queries"
                    ? "bg-white/20 text-white"
                    : "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300"
                    }`}
                >
                  {chatbotStats.pending}
                </span>
              )}
            </button>

            <button
              onClick={() => {
                navigate("/admin/settings");
                setMobileSidebarOpen(false);
              }}
              className={`w-full px-3.5 py-3 rounded-xl text-sm font-semibold flex items-center justify-between transition-colors cursor-pointer ${activeTab === "settings"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
            >
              <div className="flex items-center gap-3">
                <Settings className="w-4.5 h-4.5 shrink-0" />
                <span>Settings</span>
              </div>
            </button>
          </nav>
        </div>

        <div className="p-3 border-t border-slate-200 dark:border-slate-800">
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <UserAvatar
                src={user.avatar}
                name={user.name}
                fallback="AD"
                className="w-9 h-9 rounded-xl bg-indigo-600 text-white text-xs shadow-xs"
              />
              <div className="overflow-hidden min-w-0">
                <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                  {user.name || "Administrator"}
                </div>
                <div className="text-xs text-indigo-600 dark:text-indigo-400 font-bold truncate">
                  Admin
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowProfileModal(true)}
              className="p-1.5 text-slate-400 hover:text-indigo-600 cursor-pointer"
              title="Edit Profile Name"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </aside>

      {mobileSidebarOpen && (
        <div
          onClick={() => setMobileSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs md:hidden"
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <header className="relative z-40 h-18 px-4 sm:px-6 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileSidebarOpen(true)}
              className="md:hidden p-2 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white capitalize">
              {activeTab === "users" && "Users & Roles"}
              {activeTab === "activity" && "Platform Activity"}
              {activeTab === "reports" && "Reported Accounts"}
              {activeTab === "chatbot-queries" && "Chatbot Queries"}
              {(activeTab === "mails" || activeTab === "inbox") &&
                "Mails"}
              {activeTab === "chats" && "Chats"}
              {activeTab === "meet" && "Video Meet"}
              {activeTab === "settings" && "Settings"}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsDark(!isDark)}
              className="p-2.5 rounded-xl text-slate-700 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer"
              title={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {isDark ? (
                <Sun className="w-4.5 h-4.5 text-amber-400" />
              ) : (
                <Moon className="w-4.5 h-4.5 text-blue-600" />
              )}
            </button>

            <div className="relative z-50" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200/80 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 transition-colors cursor-pointer select-none"
              >
                <UserAvatar
                  src={user.avatar}
                  name={user.name}
                  fallback="AD"
                  className="w-8 h-8 rounded-lg bg-indigo-600 text-white text-xs shadow-xs"
                />
                <span className="text-sm font-bold text-slate-900 dark:text-white hidden sm:inline">
                  {user.name || "Admin"}
                </span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-600 dark:text-slate-300 transition-transform ${userDropdownOpen ? "rotate-180" : ""}`}
                />
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-2 shadow-2xl z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-3.5 py-2.5 mb-1 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {user.name}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-300 font-medium truncate">
                      {user.email}
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setUserDropdownOpen(false);
                      setShowProfileModal(true);
                    }}
                    className="w-full px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4 text-indigo-600" />
                    <span>Update Name</span>
                  </button>
                  <button
                    onClick={() => {
                      setUserDropdownOpen(false);
                      navigate("/admin/settings");
                    }}
                    className="w-full px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Settings className="w-4 h-4 text-indigo-600" />
                    <span>Settings & Preferences</span>
                  </button>
                  <button
                    onClick={() => {
                      setUserDropdownOpen(false);
                      if (onLogout) onLogout();
                    }}
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4.5 h-4.5" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div
          className={`flex-1 min-h-0 relative flex flex-col ${activeTab === "mails" ||
            activeTab === "inbox" ||
            activeTab === "chats" ||
            activeTab === "chatbot-queries"
            ? "p-2 sm:p-4 overflow-hidden"
            : "overflow-y-auto p-4 sm:p-6 lg:p-8"
            }`}
        >
          {errorMsg && activeTab === "users" && (
            <div className="mb-6 p-4 rounded-xl bg-rose-50 dark:bg-rose-950/80 border border-rose-300 dark:border-rose-900 text-rose-800 dark:text-rose-200 text-sm font-medium flex items-center gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {activeTab === "users" && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 sm:gap-4">
                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                      Total
                    </span>
                    <Users className="w-4.5 h-4.5 text-blue-600" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-2">
                    {totalUsers}
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                      Pending
                    </span>
                    <Clock className="w-4.5 h-4.5 text-amber-500" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-amber-600 dark:text-amber-400 mt-2">
                    {pendingCount}
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                      Users
                    </span>
                    <UserCheck className="w-4.5 h-4.5 text-emerald-500" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-2">
                    {userCount}
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                      Admins
                    </span>
                    <Shield className="w-4.5 h-4.5 text-indigo-600" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-2">
                    {adminCount}
                  </div>
                </div>

                <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                  <div className="flex items-center justify-between">
                    <span className="text-xs sm:text-sm font-bold text-slate-700 dark:text-slate-200">
                      Suspended
                    </span>
                    <UserX className="w-4.5 h-4.5 text-rose-500" />
                  </div>
                  <div className="text-2xl sm:text-3xl font-extrabold text-rose-600 dark:text-rose-400 mt-2">
                    {bannedCount}
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="relative w-full sm:w-80">
                  <Search className="w-4.5 h-4.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search user by name or email..."
                    className="w-full pl-9.5 pr-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white placeholder:text-slate-500 focus:outline-none focus:border-indigo-600"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Role:
                    </span>
                    <select
                      value={roleFilter}
                      onChange={(e) => setRoleFilter(e.target.value)}
                      className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="all">All Roles</option>
                      <option value="pending">Pending Only</option>
                      <option value="user">User Only</option>
                      <option value="admin">Admin Only</option>
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Status:
                    </span>
                    <select
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="px-3 py-2 text-xs font-semibold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active Only</option>
                      <option value="banned">Suspended Only</option>
                    </select>
                  </div>

                  <button
                    onClick={fetchUsers}
                    className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:text-indigo-600 transition-colors cursor-pointer"
                    title="Refresh user list"
                  >
                    <RefreshCw className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>

              <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-xs">
                {loading ? (
                  <div className="py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
                    <Loader2 className="w-7 h-7 animate-spin text-indigo-600" />
                    <span className="text-sm font-medium">
                      Loading user database...
                    </span>
                  </div>
                ) : filteredUsers.length === 0 ? (
                  <div className="py-16 text-center text-slate-500">
                    <Users className="w-10 h-10 mx-auto text-slate-300 mb-2" />
                    <p className="text-sm font-semibold">
                      No users matching search criteria
                    </p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[650px] text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          <th className="py-3 px-4">User</th>
                          <th className="py-3 px-4">Role Assignment</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-4">Joined Date</th>
                          <th className="py-3 px-4 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80 text-sm">
                        {filteredUsers.map((u) => {
                          const isSelf = u._id === (user._id || user.id);
                          const isBanned = u.status === "banned";
                          return (
                            <tr
                              key={u._id}
                              className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors"
                            >
                              <td className="py-3 px-4">
                                <div className="flex items-center gap-3">
                                  <div className="relative shrink-0">
                                    <UserAvatar
                                      src={u.avatar}
                                      name={u.name}
                                      fallback="U"
                                      className="w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-xs"
                                    />
                                    <span
                                      className={`w-2.5 h-2.5 rounded-full absolute -bottom-0.5 -right-0.5 border-2 border-white dark:border-slate-900 ${onlineUsers.includes(u._id)
                                        ? "bg-emerald-500"
                                        : "bg-slate-400"
                                        }`}
                                      title={
                                        onlineUsers.includes(u._id)
                                          ? "Online"
                                          : "Offline"
                                      }
                                    />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 dark:text-white truncate flex items-center gap-1.5">
                                      <span>{u.name}</span>
                                      {isSelf && (
                                        <span className="text-[10px] text-indigo-600 font-bold">
                                          (You)
                                        </span>
                                      )}
                                      {u.twoFactorEnabled && (
                                        <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300 border border-blue-200 dark:border-blue-900">
                                          2FA
                                        </span>
                                      )}
                                    </div>
                                    <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                                      {u.email}
                                    </div>
                                  </div>
                                </div>
                              </td>

                              <td className="py-3 px-4">
                                <select
                                  value={u.role}
                                  disabled={isSelf || updatingId === u._id}
                                  onChange={(e) =>
                                    handleRoleChange(u._id, e.target.value)
                                  }
                                  className={`px-2.5 py-1 text-xs font-bold rounded-lg border focus:outline-none cursor-pointer ${u.role === "admin"
                                    ? "bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border-indigo-200"
                                    : u.role === "user"
                                      ? "bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border-emerald-200"
                                      : "bg-amber-50 dark:bg-amber-950/70 text-amber-700 dark:text-amber-300 border-amber-200"
                                    }`}
                                >
                                  <option value="user">User</option>
                                  <option value="admin">Admin</option>
                                  <option value="pending">Pending</option>
                                </select>
                              </td>

                              <td className="py-3 px-4">
                                <div className="flex flex-col gap-1">
                                  <span
                                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold self-start ${isBanned
                                      ? "bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300"
                                      : "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                                      }`}
                                  >
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${isBanned ? "bg-rose-500" : "bg-emerald-500"}`}
                                    />
                                    <span>
                                      {isBanned ? "Suspended" : "Active"}
                                    </span>
                                  </span>

                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                                    <span
                                      className={`w-1.5 h-1.5 rounded-full ${onlineUsers.includes(u._id) ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`}
                                    />
                                    <span>
                                      {onlineUsers.includes(u._id)
                                        ? "Online now"
                                        : "Offline"}
                                    </span>
                                  </span>
                                </div>
                              </td>

                              <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400">
                                {u.createdAt
                                  ? formatDateDDMMYYYY(u.createdAt) || "—"
                                  : "—"}
                              </td>

                              <td className="py-3 px-4 text-right">
                                {!isSelf && (
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      disabled={updatingId === u._id}
                                      onClick={() => handleToggleBan(u)}
                                      className={`p-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${isBanned
                                        ? "text-emerald-600 hover:bg-emerald-50"
                                        : "text-amber-600 hover:bg-amber-50"
                                        }`}
                                      title={
                                        isBanned
                                          ? "Unban Account"
                                          : "Suspend Account"
                                      }
                                    >
                                      {isBanned ? (
                                        <CheckCircle className="w-4 h-4" />
                                      ) : (
                                        <UserX className="w-4 h-4" />
                                      )}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={updatingId === u._id}
                                      onClick={() => handleDeleteUser(u)}
                                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                      title="Delete Account"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  </div>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === "activity" && (() => {
            const stats = activityData?.stats || {};
            const analytics = activityData?.analytics || {};
            const periodStats = analytics.periodStats || {};
            const timeline = analytics.timeline || [];
            const insights = analytics.insights || {};
            const directVsGroup = insights.directVsGroup || {};
            const messageTypes = insights.messageTypes || {};
            const emailBreakdown = insights.emailBreakdown || {};
            const chatbotInfo = insights.chatbot || {};
            const systemHealth = activityData?.systemHealth || {};

            const periodLabels = {
              daily: "Last 24 Hours",
              weekly: "Last 7 Days",
              monthly: "Last 30 Days",
              yearly: "Last 12 Months",
            };

            const maxBucketValue = Math.max(
              1,
              ...timeline.map((t) => Math.max(t.messages || 0, t.emails || 0, t.meetings || 0))
            );

            const totalPeriodMsgs =
              (directVsGroup.directMessages || 0) + (directVsGroup.groupMessages || 0);
            const directMsgPct =
              totalPeriodMsgs > 0
                ? Math.round(((directVsGroup.directMessages || 0) / totalPeriodMsgs) * 100)
                : 0;
            const groupMsgPct = totalPeriodMsgs > 0 ? 100 - directMsgPct : 0;

            const formatUptime = (sec = 0) => {
              const h = Math.floor(sec / 3600);
              const m = Math.floor((sec % 3600) / 60);
              return h > 0 ? `${h}h ${m}m` : `${m}m ${sec % 60}s`;
            };

            return (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                      <BarChart3 className="w-5 h-5 text-indigo-600" />
                      <span>Admin Analytics & Platform Activity</span>
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Application statistics, user activities, chat usage, and communication insights ({periodLabels[analyticsPeriod]})
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                      {["daily", "weekly", "monthly", "yearly"].map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => setAnalyticsPeriod(p)}
                          className={`px-3 py-1 rounded-lg text-xs font-bold capitalize transition-colors cursor-pointer ${
                            analyticsPeriod === p
                              ? "bg-indigo-600 text-white shadow-xs"
                              : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => fetchActivity(analyticsPeriod)}
                      disabled={loadingActivity}
                      className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingActivity ? "animate-spin" : ""}`} />
                      <span>Refresh</span>
                    </button>
                  </div>
                </div>

                {loadingActivity && !activityData ? (
                  <div className="py-20 flex flex-col items-center justify-center text-slate-400">
                    <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mb-2" />
                    <span className="text-xs font-semibold">
                      Gathering platform analytics data...
                    </span>
                  </div>
                ) : activityData ? (
                  <>
                    {/* Row 1: Core Application Statistics */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <span className="text-xs font-bold text-slate-500 uppercase">
                          Users
                        </span>
                        <div className="text-2xl font-black text-slate-900 dark:text-white mt-1">
                          {stats.totalUsers || 0}
                        </div>
                        <div className="text-[11px] text-emerald-600 font-semibold mt-1">
                          {stats.activeUsers || 0} active · +{periodStats.newUsersCount || 0} new
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <span className="text-xs font-bold text-slate-500 uppercase">
                          Online Sockets
                        </span>
                        <div className="text-2xl font-black text-emerald-600 mt-1 flex items-center gap-2">
                          <Radio className="w-5 h-5 text-emerald-500 animate-pulse" />
                          <span>{stats.onlineUsersCount || 0}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1">
                          {periodStats.activeCommunicatorsCount || 0} active in period
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <span className="text-xs font-bold text-slate-500 uppercase">
                          Chats
                        </span>
                        <div className="text-2xl font-black text-indigo-600 mt-1">
                          {stats.totalChats || 0}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-1">
                          {stats.groupChats || 0} groups / {stats.directChats || 0} direct
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <span className="text-xs font-bold text-slate-500 uppercase">
                          Messages
                        </span>
                        <div className="text-2xl font-black text-blue-600 mt-1">
                          {stats.totalMessages || 0}
                        </div>
                        <div className="text-[11px] text-emerald-600 font-semibold mt-1">
                          +{periodStats.messagesCount || 0} ({analyticsPeriod})
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <span className="text-xs font-bold text-slate-500 uppercase">
                          Emails
                        </span>
                        <div className="text-2xl font-black text-purple-600 mt-1">
                          {stats.totalEmails || 0}
                        </div>
                        <div className="text-[11px] text-emerald-600 font-semibold mt-1">
                          +{periodStats.emailsCount || 0} ({analyticsPeriod})
                        </div>
                      </div>

                      <div className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                        <span className="text-xs font-bold text-slate-500 uppercase">
                          Meets & Reports
                        </span>
                        <div className="text-2xl font-black text-amber-600 mt-1">
                          {stats.totalMeetings || 0}
                        </div>
                        <div className="text-[11px] text-amber-600 font-semibold mt-1">
                          {stats.pendingReports || 0} pending reports
                        </div>
                      </div>
                    </div>

                    {/* Row 2: Communication Trends Timeline Chart */}
                    <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                        <div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                            <TrendingUp className="w-4 h-4 text-indigo-600" />
                            <span>Communication Volume ({periodLabels[analyticsPeriod]})</span>
                          </h3>
                          <p className="text-xs text-slate-500">
                            Messages, emails, and video meetings over time
                          </p>
                        </div>
                        <div className="flex items-center gap-4 text-xs font-semibold">
                          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                            <span className="w-2.5 h-2.5 rounded-sm bg-blue-500 inline-block" />
                            Messages ({periodStats.messagesCount || 0})
                          </span>
                          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                            <span className="w-2.5 h-2.5 rounded-sm bg-purple-500 inline-block" />
                            Emails ({periodStats.emailsCount || 0})
                          </span>
                          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" />
                            Meetings ({periodStats.meetingsCount || 0})
                          </span>
                        </div>
                      </div>

                      {timeline.length === 0 ? (
                        <div className="h-44 flex items-center justify-center text-xs text-slate-400">
                          No timeline data available for this period.
                        </div>
                      ) : (
                        <div className="overflow-x-auto pb-1">
                          <div className="relative min-w-[540px] pl-8">
                            {/* Y-axis gridlines */}
                            <div className="absolute inset-x-0 left-8 top-4 bottom-6 flex flex-col justify-between pointer-events-none">
                              {[maxBucketValue, Math.ceil(maxBucketValue / 2), 0].map((tick, tIdx) => (
                                <div key={tIdx} className="relative w-full border-b border-dashed border-slate-200/80 dark:border-slate-800/80">
                                  <span className="absolute -left-8 -top-2 text-[10px] text-slate-400 tabular-nums w-6 text-right">
                                    {tick}
                                  </span>
                                </div>
                              ))}
                            </div>

                            <div className="h-48 flex items-end gap-1.5 sm:gap-2 pt-4 border-b border-slate-200 dark:border-slate-800 relative z-10">
                              {timeline.map((bucket, idx) => {
                                const msgH = Math.round(((bucket.messages || 0) / maxBucketValue) * 100);
                                const emailH = Math.round(((bucket.emails || 0) / maxBucketValue) * 100);
                                const meetH = Math.round(((bucket.meetings || 0) / maxBucketValue) * 100);
                                const showLabel =
                                  timeline.length <= 14 ||
                                  idx % (timeline.length > 24 ? 3 : 2) === 0 ||
                                  idx === timeline.length - 1;

                                return (
                                  <div
                                    key={`${bucket.label}-${idx}`}
                                    className="flex-1 flex flex-col items-center justify-end h-full group relative"
                                  >
                                    <div className="hidden group-hover:flex flex-col items-start absolute -top-2 z-20 px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-800 text-white text-[10px] shadow-lg whitespace-nowrap pointer-events-none">
                                      <span className="font-bold text-slate-200 mb-0.5">{bucket.fullLabel || bucket.label}</span>
                                      <span>Messages: {bucket.messages || 0}</span>
                                      <span>Emails: {bucket.emails || 0}</span>
                                      <span>Meetings: {bucket.meetings || 0}</span>
                                      <span>New Users: {bucket.newUsers || 0}</span>
                                    </div>

                                    <div className="w-full flex items-end justify-center gap-0.5 h-36 px-0.5">
                                      <div
                                        style={{ height: `${Math.max(bucket.messages ? 6 : 2, msgH)}%` }}
                                        className="flex-1 max-w-[12px] rounded-t bg-blue-500/90 group-hover:bg-blue-500 transition-all"
                                      />
                                      <div
                                        style={{ height: `${Math.max(bucket.emails ? 6 : 2, emailH)}%` }}
                                        className="flex-1 max-w-[12px] rounded-t bg-purple-500/90 group-hover:bg-purple-500 transition-all"
                                      />
                                      <div
                                        style={{ height: `${Math.max(bucket.meetings ? 6 : 2, meetH)}%` }}
                                        className="flex-1 max-w-[12px] rounded-t bg-emerald-500/90 group-hover:bg-emerald-500 transition-all"
                                      />
                                    </div>

                                    <span className="text-[10px] text-slate-400 mt-1.5 h-4 truncate max-w-full">
                                      {showLabel ? bucket.label : ""}
                                    </span>
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Row 2.5: Distribution Donut Charts */}
                    {(() => {
                      const r = 38;
                      const c = 2 * Math.PI * r;
                      const chatSegments = [
                        { label: "Direct Messages", value: directVsGroup.directMessages || 0, color: "#3b82f6" },
                        { label: "Group Messages", value: directVsGroup.groupMessages || 0, color: "#a855f7" },
                      ];
                      const chatTotal = chatSegments.reduce((s, x) => s + x.value, 0);

                      const emailSegments = [
                        { label: "Sent", value: emailBreakdown.sent || 0, color: "#10b981" },
                        { label: "Scheduled", value: emailBreakdown.scheduled || 0, color: "#3b82f6" },
                        { label: "Drafts", value: emailBreakdown.drafts || 0, color: "#94a3b8" },
                        { label: "Spam", value: emailBreakdown.spam || 0, color: "#f43f5e" },
                      ];
                      const emailTotal = emailSegments.reduce((s, x) => s + x.value, 0);

                      const renderDonut = (segments, total, emptyLabel) => {
                        if (total === 0) {
                          return (
                            <svg viewBox="0 0 100 100" className="w-28 h-28 shrink-0">
                              <circle cx="50" cy="50" r={r} fill="none" stroke="currentColor" strokeWidth="12" className="text-slate-200 dark:text-slate-800" />
                              <text x="50" y="53" textAnchor="middle" className="fill-slate-400 text-[10px] font-bold">
                                {emptyLabel}
                              </text>
                            </svg>
                          );
                        }
                        let offset = 0;
                        return (
                          <svg viewBox="0 0 100 100" className="w-28 h-28 shrink-0 -rotate-90">
                            {segments.map((seg) => {
                              const dash = (seg.value / total) * c;
                              const el = (
                                <circle
                                  key={seg.label}
                                  cx="50"
                                  cy="50"
                                  r={r}
                                  fill="none"
                                  stroke={seg.color}
                                  strokeWidth="12"
                                  strokeDasharray={`${dash} ${c - dash}`}
                                  strokeDashoffset={-offset}
                                />
                              );
                              offset += dash;
                              return el;
                            })}
                            <text
                              x="50"
                              y="54"
                              textAnchor="middle"
                              transform="rotate(90 50 50)"
                              className="fill-slate-900 dark:fill-white text-[14px] font-black"
                            >
                              {total}
                            </text>
                          </svg>
                        );
                      };

                      return (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-5">
                            {renderDonut(chatSegments, chatTotal, "0 msgs")}
                            <div className="flex-1 min-w-0 space-y-2">
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                Chat Traffic Share ({analyticsPeriod})
                              </h3>
                              <div className="space-y-1.5 text-xs">
                                {chatSegments.map((seg) => (
                                  <div key={seg.label} className="flex items-center justify-between">
                                    <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                                      {seg.label}
                                    </span>
                                    <span className="font-bold text-slate-900 dark:text-white">
                                      {seg.value} ({chatTotal ? Math.round((seg.value / chatTotal) * 100) : 0}%)
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>

                          <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs flex items-center gap-5">
                            {renderDonut(emailSegments, emailTotal, "0 mails")}
                            <div className="flex-1 min-w-0 space-y-2">
                              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                Email Distribution ({analyticsPeriod})
                              </h3>
                              <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
                                {emailSegments.map((seg) => (
                                  <div key={seg.label} className="flex items-center justify-between">
                                    <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                                      <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: seg.color }} />
                                      {seg.label}
                                    </span>
                                    <span className="font-bold text-slate-900 dark:text-white">{seg.value}</span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    {/* Row 3: Chat Usage, Communication Insights, and System Health */}
                    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                      {/* Chat Usage */}
                      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <MessageSquare className="w-4 h-4 text-blue-600" />
                          <span>Chat Usage Breakdown</span>
                        </h3>

                        <div className="space-y-2">
                          <div className="flex justify-between text-xs font-semibold">
                            <span className="text-slate-600 dark:text-slate-300">
                              Direct Messages ({directVsGroup.directMessages || 0})
                            </span>
                            <span className="text-blue-600">{directMsgPct}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full"
                              style={{ width: `${directMsgPct}%` }}
                            />
                          </div>

                          <div className="flex justify-between text-xs font-semibold pt-1">
                            <span className="text-slate-600 dark:text-slate-300">
                              Group Messages ({directVsGroup.groupMessages || 0})
                            </span>
                            <span className="text-purple-600">{groupMsgPct}%</span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full bg-purple-600 rounded-full"
                              style={{ width: `${groupMsgPct}%` }}
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                            <div className="text-slate-400 text-[11px]">Text Only</div>
                            <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                              {messageTypes.textOnly || 0}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                            <div className="text-slate-400 text-[11px] flex items-center gap-1">
                              <Paperclip className="w-3 h-3" /> With Media
                            </div>
                            <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                              {messageTypes.withAttachments || 0}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                            <div className="text-slate-400 text-[11px]">Forwarded / Edited</div>
                            <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                              {messageTypes.forwarded || 0} / {messageTypes.edited || 0}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                            <div className="text-slate-400 text-[11px]">New Chats Created</div>
                            <div className="font-bold text-slate-900 dark:text-white mt-0.5">
                              {periodStats.chatsCreated || 0}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Communication Insights */}
                      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Mail className="w-4 h-4 text-purple-600" />
                          <span>Communication Insights</span>
                        </h3>

                        <div className="space-y-2.5 text-xs">
                          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                            <span className="text-slate-500">Peak Activity Window</span>
                            <span className="font-bold text-indigo-600 dark:text-indigo-400">
                              {insights.peakActivityHour?.label || "N/A"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                            <span className="text-slate-500">Avg Messages / Active Chat</span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {insights.avgMessagesPerActiveChat ?? 0}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                            <span className="text-slate-500">Active Communicators</span>
                            <span className="font-bold text-emerald-600">
                              {periodStats.activeCommunicatorsCount || 0} users
                            </span>
                          </div>
                        </div>

                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                          <div className="text-[11px] font-bold text-slate-400 uppercase mb-2">
                            Email Breakdown ({analyticsPeriod})
                          </div>
                          <div className="grid grid-cols-4 gap-2 text-center text-xs">
                            <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30">
                              <div className="font-black text-emerald-600">{emailBreakdown.sent || 0}</div>
                              <div className="text-[10px] text-slate-500">Sent</div>
                            </div>
                            <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-950/30">
                              <div className="font-black text-blue-600">{emailBreakdown.scheduled || 0}</div>
                              <div className="text-[10px] text-slate-500">Sched</div>
                            </div>
                            <div className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800">
                              <div className="font-black text-slate-700 dark:text-slate-200">{emailBreakdown.drafts || 0}</div>
                              <div className="text-[10px] text-slate-500">Drafts</div>
                            </div>
                            <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/30">
                              <div className="font-black text-rose-600">{emailBreakdown.spam || 0}</div>
                              <div className="text-[10px] text-slate-500">Spam</div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* System Health & Chatbot */}
                      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-4">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                          <Server className="w-4 h-4 text-emerald-600" />
                          <span>Infrastructure & Support</span>
                        </h3>

                        <div className="space-y-2.5 text-xs">
                          <div className="flex items-center justify-between p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/60 dark:border-emerald-900/50">
                            <span className="font-semibold text-emerald-800 dark:text-emerald-300">API Status</span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-600 text-white text-[10px] font-bold uppercase">
                              {systemHealth.status || "operational"}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                            <span className="text-slate-500">Server Uptime</span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {formatUptime(systemHealth.uptimeSeconds || 0)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/50">
                            <span className="text-slate-500">AI Support Queries</span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {chatbotInfo.solved || 0}/{chatbotInfo.total || 0} solved ({chatbotInfo.pending || 0} pending)
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Row 4: Top Active Users & Recently Registered Accounts */}
                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs w-full">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
                          Most Active Users ({periodLabels[analyticsPeriod]})
                        </h3>
                        {!insights.topActiveUsers || insights.topActiveUsers.length === 0 ? (
                          <div className="py-8 text-center text-xs text-slate-400">
                            No user communication activity recorded in this period.
                          </div>
                        ) : (
                          <div className="space-y-2">
                            {insights.topActiveUsers.map((u, idx) => (
                              <div
                                key={u._id}
                                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between text-xs"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-5 h-5 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-extrabold text-[10px] flex items-center justify-center shrink-0">
                                    {idx + 1}
                                  </span>
                                  <UserAvatar
                                    src={u.avatar}
                                    name={u.name}
                                    fallback="U"
                                    className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-xs shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <div className="font-bold text-slate-900 dark:text-white truncate">
                                      {u.name}
                                    </div>
                                    <div className="text-slate-400 text-[11px] truncate">
                                      {u.email}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 dark:bg-blue-950 text-blue-700 dark:text-blue-300">
                                    {u.messageCount} msgs
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-100 dark:bg-purple-950 text-purple-700 dark:text-purple-300">
                                    {u.emailCount} mails
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs w-full">
                        <h3 className="text-base font-bold text-slate-900 dark:text-white mb-3">
                          Recently Registered Accounts
                        </h3>
                        <div className="space-y-2">
                          {activityData.recentUsers?.map((u) => (
                            <div
                              key={u._id}
                              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/80 dark:border-slate-700/60 flex items-center justify-between text-xs"
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <UserAvatar
                                  src={u.avatar}
                                  name={u.name}
                                  fallback="U"
                                  className="w-7 h-7 rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 text-xs shrink-0"
                                />
                                <div className="min-w-0">
                                  <span className="font-bold text-slate-900 dark:text-white">
                                    {u.name}
                                  </span>{" "}
                                  <span className="text-slate-400 font-normal">
                                    ({u.email})
                                  </span>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold capitalize bg-slate-200 dark:bg-slate-700">
                                  {u.role}
                                </span>
                                <span className="text-slate-400 text-[11px]">
                                  {u.createdAt
                                    ? formatDateDDMMYYYY(u.createdAt)
                                    : ""}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                ) : null}
              </div>
            );
          })()}

          {activeTab === "reports" && (
            <div className="space-y-6">
              <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white">
                    Reported User Accounts
                  </h2>
                  <p className="text-xs text-slate-500">
                    Review reported accounts for spam, harassment, or policy
                    violations
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                    Filter Status:
                  </span>
                  <select
                    value={reportFilter}
                    onChange={(e) => setReportFilter(e.target.value)}
                    className="px-3 py-1.5 text-xs font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="all">All Reports</option>
                    <option value="pending">Pending Only</option>
                    <option value="investigating">Investigating</option>
                    <option value="resolved">Resolved</option>
                    <option value="dismissed">Dismissed</option>
                  </select>
                </div>
              </div>

              {loadingReports ? (
                <div className="py-20 flex flex-col items-center justify-center text-slate-400">
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-600 mb-2" />
                  <span className="text-xs font-semibold">
                    Loading account reports...
                  </span>
                </div>
              ) : reports.length === 0 ? (
                <div className="p-12 text-center rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-400">
                  <CheckCircle className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-80" />
                  <div className="text-base font-bold text-slate-800 dark:text-slate-200">
                    No Reports Found
                  </div>
                  <p className="text-xs text-slate-400 mt-1">
                    Platform behavior reports filed by users will appear here
                    for admin review.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {reports.map((report) => {
                    const rId = report._id;
                    const reportedUser = report.reportedUser;
                    const reporter = report.reporter;
                    const isBanned = reportedUser?.status === "banned";

                    return (
                      <div
                        key={rId}
                        className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs space-y-3"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-0.5 rounded-full text-xs font-extrabold uppercase bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300">
                              {report.reason}
                            </span>
                            <span className="text-xs text-slate-400">
                              Filed on{" "}
                              {report.createdAt
                                ? new Date(report.createdAt).toLocaleString()
                                : ""}
                            </span>
                          </div>

                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold capitalize self-start sm:self-auto ${report.status === "resolved"
                              ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                              : report.status === "dismissed"
                                ? "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                                : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                              }`}
                          >
                            Status: {report.status}
                          </span>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                            <span className="text-slate-400 uppercase font-bold block mb-1">
                              Reported Account
                            </span>
                            <div className="font-bold text-slate-900 dark:text-white text-sm">
                              {reportedUser?.name || "Deleted User"}
                            </div>
                            <div className="text-slate-500">
                              {reportedUser?.email}
                            </div>
                            <div className="mt-1">
                              Status:{" "}
                              <span className="font-bold capitalize">
                                {isBanned ? "Suspended" : "Active"}
                              </span>
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                            <span className="text-slate-400 uppercase font-bold block mb-1">
                              Reported By
                            </span>
                            <div className="font-bold text-slate-900 dark:text-white text-sm">
                              {reporter?.name || "User"}
                            </div>
                            <div className="text-slate-500">
                              {reporter?.email}
                            </div>
                          </div>
                        </div>

                        {report.details && (
                          <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 text-xs text-slate-700 dark:text-slate-300">
                            <span className="font-bold text-slate-900 dark:text-white block mb-0.5">
                              Report Notes:
                            </span>
                            {report.details}
                          </div>
                        )}

                        {report.actionTaken &&
                          report.actionTaken !== "None" && (
                            <div className="text-xs text-emerald-600 font-semibold flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" />
                              <span>Action Taken: {report.actionTaken}</span>
                            </div>
                          )}

                        <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                          {report.status !== "resolved" && (
                            <>
                              <button
                                type="button"
                                disabled={processingReportId === rId}
                                onClick={() => handleBanReportedAccount(report)}
                                className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                              >
                                <UserX className="w-3.5 h-3.5" />
                                <span>Ban User</span>
                              </button>
                              <button
                                type="button"
                                disabled={processingReportId === rId}
                                onClick={() =>
                                  handleUpdateReport(
                                    rId,
                                    "resolved",
                                    "Admin reviewed and resolved",
                                  )
                                }
                                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center gap-1 cursor-pointer"
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Mark Resolved</span>
                              </button>
                            </>
                          )}
                          {report.status !== "dismissed" && (
                            <button
                              type="button"
                              disabled={processingReportId === rId}
                              onClick={() =>
                                handleUpdateReport(
                                  rId,
                                  "dismissed",
                                  "Report dismissed by admin",
                                )
                              }
                              className="px-3 py-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-bold text-xs hover:bg-slate-300 cursor-pointer"
                            >
                              Dismiss
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {(activeTab === "mails" || activeTab === "inbox") && (
            <MailModule
              user={user}
              showToast={showToast}
              onUnreadCountChange={setUnreadEmailCount}
            />
          )}

          {activeTab === "chats" && (
            <ChatModule
              user={user}
              showToast={showToast}
              onUnreadCountChange={setUnreadChatCount}
            />
          )}

          {activeTab === "meet" && (
            <MeetModule
              user={user}
              showToast={showToast}
            />
          )}

          {activeTab === "chatbot-queries" && (() => {
            // Group queries by userId
            const usersMap = new Map();
            chatbotQueries.forEach((q) => {
              const uid = q.userId || "unknown";
              if (!usersMap.has(uid)) {
                usersMap.set(uid, {
                  userId: uid,
                  userName: q.userName || "User",
                  userEmail: q.userEmail || "",
                  queries: [],
                  pendingCount: 0,
                  solvedCount: 0,
                  latestAt: q.createdAt,
                  latestQuery: q.query,
                });
              }
              const entry = usersMap.get(uid);
              entry.queries.push(q);
              if (q.status === "solved") entry.solvedCount += 1;
              else entry.pendingCount += 1;
              if (new Date(q.createdAt) > new Date(entry.latestAt)) {
                entry.latestAt = q.createdAt;
                entry.latestQuery = q.query;
              }
            });

            const term = chatbotSearch.trim().toLowerCase();
            const groupedUsers = Array.from(usersMap.values())
              .filter((u) => {
                if (!term) return true;
                return (
                  (u.userName || "").toLowerCase().includes(term) ||
                  (u.userEmail || "").toLowerCase().includes(term) ||
                  u.queries.some((q) => (q.query || "").toLowerCase().includes(term))
                );
              })
              .sort((a, b) => new Date(b.latestAt) - new Date(a.latestAt));

            const activeUserGroup =
              groupedUsers.find((u) => u.userId === selectedChatbotUserId) || null;

            const chatMessages = activeUserGroup
              ? [...activeUserGroup.queries].sort(
                  (a, b) => new Date(a.createdAt) - new Date(b.createdAt)
                )
              : [];

            return (
              <div className="flex-1 min-h-0 flex flex-col lg:flex-row rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs overflow-hidden">
                {/* Left Pane: Users List */}
                <div
                  className={`w-full lg:w-80 xl:w-96 border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800 flex flex-col min-h-0 shrink-0 ${activeUserGroup ? "hidden lg:flex" : "flex flex-1 lg:flex-initial"
                    }`}
                >
                  <div className="p-3 sm:p-4 border-b border-slate-200 dark:border-slate-800 space-y-2.5 bg-slate-50/70 dark:bg-slate-950/60">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 dark:text-white">
                          Users ({groupedUsers.length})
                        </span>
                        {chatbotStats.pending > 0 && (
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300">
                            {chatbotStats.pending} Pending
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <select
                          value={chatbotFilter}
                          onChange={(e) => setChatbotFilter(e.target.value)}
                          className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100"
                        >
                          <option value="all">All</option>
                          <option value="pending">Pending</option>
                          <option value="solved">Solved</option>
                        </select>
                        <button
                          onClick={fetchChatbotQueries}
                          title="Refresh"
                          className="p-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${loadingChatbotQueries ? "animate-spin" : ""}`} />
                        </button>
                      </div>
                    </div>

                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={chatbotSearch}
                        onChange={(e) => setChatbotSearch(e.target.value)}
                        placeholder="Search user..."
                        className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40"
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80">
                    {loadingChatbotQueries ? (
                      <div className="py-16 flex flex-col items-center justify-center text-slate-400">
                        <Loader2 className="w-6 h-6 animate-spin text-indigo-600 mb-2" />
                        <span className="text-xs font-semibold">Loading users...</span>
                      </div>
                    ) : groupedUsers.length === 0 ? (
                      <div className="p-8 text-center text-slate-400">
                        <Bot className="w-9 h-9 text-indigo-500 mx-auto mb-2 opacity-80" />
                        <div className="text-sm font-bold text-slate-700 dark:text-slate-200">
                          No Users Found
                        </div>
                        <p className="text-xs text-slate-400 mt-1">
                          Users who ask questions to MailChat AI will appear here.
                        </p>
                      </div>
                    ) : (
                      groupedUsers.map((u) => {
                        const isSelected = activeUserGroup?.userId === u.userId;
                        return (
                          <button
                            key={u.userId}
                            onClick={() => setSelectedChatbotUserId(u.userId)}
                            className={`w-full p-3.5 text-left flex items-center gap-3 transition-colors cursor-pointer ${isSelected
                              ? "bg-indigo-50 dark:bg-indigo-950/50 border-l-4 border-l-indigo-600"
                              : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                              }`}
                          >
                            <UserAvatar
                              name={u.userName}
                              fallback={(u.userName || "U").slice(0, 2).toUpperCase()}
                              size="sm"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                  {u.userName}
                                </span>
                                {u.pendingCount > 0 ? (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300 shrink-0">
                                    {u.pendingCount} Pending
                                  </span>
                                ) : (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 shrink-0">
                                    Solved
                                  </span>
                                )}
                              </div>
                              <div className="text-xs text-slate-500 truncate mt-0.5">
                                {u.userEmail || u.userId}
                              </div>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Right Pane: Chat Area */}
                <div
                  className={`flex-1 flex flex-col min-h-0 bg-slate-50/50 dark:bg-slate-950/40 ${activeUserGroup ? "flex" : "hidden lg:flex"
                    }`}
                >
                  {!activeUserGroup ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-400">
                      <div className="w-14 h-14 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3">
                        <Bot className="w-7 h-7" />
                      </div>
                      <div className="text-base font-bold text-slate-800 dark:text-slate-200">
                        Select a User
                      </div>
                      <p className="text-xs text-slate-500 max-w-sm mt-1">
                        Click a user on the left to view their MailChat AI queries and reply to any pending ones.
                      </p>
                    </div>
                  ) : (
                    <>
                      {/* Chat Header */}
                      <div className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            onClick={() => setSelectedChatbotUserId(null)}
                            className="lg:hidden p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 cursor-pointer"
                            title="Back to users"
                          >
                            <ArrowLeft className="w-4 h-4" />
                          </button>
                          <UserAvatar
                            name={activeUserGroup.userName}
                            fallback={(activeUserGroup.userName || "U").slice(0, 2).toUpperCase()}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-slate-900 dark:text-white truncate">
                              {activeUserGroup.userName}
                            </div>
                            <div className="text-xs text-slate-500 truncate">
                              {activeUserGroup.userEmail || activeUserGroup.userId}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl self-start sm:self-auto shrink-0">
                          {[
                            { key: "all", label: `All (${chatMessages.length})` },
                            { key: "solved", label: `Solved (${activeUserGroup.solvedCount})` },
                            { key: "pending", label: `Pending (${activeUserGroup.pendingCount})` },
                          ].map((opt) => (
                            <button
                              key={opt.key}
                              onClick={() => setChatbotChatFilter(opt.key)}
                              className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${chatbotChatFilter === opt.key
                                ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs"
                                : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                                }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Chat Conversation Area */}
                      <div className="flex-1 overflow-y-auto p-3 sm:p-5 space-y-6">
                        {(() => {
                          const visibleMessages = chatMessages.filter((q) => {
                            if (chatbotChatFilter === "all") return true;
                            return q.status === chatbotChatFilter;
                          });

                          if (visibleMessages.length === 0) {
                            return (
                              <div className="py-16 text-center text-xs text-slate-400">
                                No {chatbotChatFilter} queries in this conversation.
                              </div>
                            );
                          }

                          return visibleMessages.map((item) => {
                          const isSolved = item.status === "solved";
                          const draft = solutionInputs[item._id] ?? "";
                          const isSaving = solvingQueryId === item._id;

                          return (
                            <div key={item._id} className="space-y-2.5">
                              {/* User Query (Left Bubble) */}
                              <div className="flex flex-col items-start gap-1">
                                <div className="max-w-[92%] sm:max-w-[75%] px-4 py-2.5 rounded-2xl rounded-bl-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shadow-2xs">
                                  <div className="flex items-center justify-between gap-3 mb-1">
                                    <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
                                      {activeUserGroup.userName} •{" "}
                                      {item.createdAt
                                        ? new Date(item.createdAt).toLocaleTimeString([], {
                                            hour: "2-digit",
                                            minute: "2-digit",
                                          })
                                        : ""}
                                    </span>
                                    <span
                                      className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${isSolved
                                        ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300"
                                        : "bg-amber-100 dark:bg-amber-950 text-amber-700 dark:text-amber-300"
                                        }`}
                                    >
                                      {isSolved ? "Solved" : "Pending"}
                                    </span>
                                  </div>
                                  <p className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap break-words">
                                    {item.query}
                                  </p>
                                </div>
                              </div>

                              {/* Chatbot Response (Right Bubble) */}
                              <div className="flex flex-col items-end gap-1">
                                <div className="max-w-[92%] sm:max-w-[75%] px-4 py-2.5 rounded-2xl rounded-br-xs bg-indigo-600 text-white shadow-xs">
                                  <div className="text-[11px] font-bold text-indigo-100 flex items-center gap-1 mb-0.5">
                                    <Bot className="w-3 h-3" />
                                    <span>MailChat AI</span>
                                  </div>
                                  <p className="text-sm whitespace-pre-wrap break-words">
                                    {item.botResponse}
                                  </p>
                                </div>
                              </div>

                              {/* Admin Solution (Right Emerald Bubble) OR Inline Reply Box if Pending */}
                              {item.adminSolution ? (
                                <div className="flex flex-col items-end gap-1">
                                  <div className="max-w-[92%] sm:max-w-[75%] px-4 py-2.5 rounded-2xl rounded-br-xs bg-emerald-600 text-white shadow-xs">
                                    <div className="text-[11px] font-bold text-emerald-100 flex items-center gap-1 mb-0.5">
                                      <ShieldCheck className="w-3 h-3" />
                                      <span>Admin Solution</span>
                                    </div>
                                    <p className="text-sm whitespace-pre-wrap break-words">
                                      {item.adminSolution}
                                    </p>
                                  </div>
                                </div>
                              ) : !isSolved ? (
                                <div className="flex justify-end">
                                  <div className="w-full sm:w-[75%] flex items-center gap-2 p-2 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60">
                                    <input
                                      type="text"
                                      value={draft}
                                      onChange={(e) =>
                                        setSolutionInputs((prev) => ({
                                          ...prev,
                                          [item._id]: e.target.value,
                                        }))
                                      }
                                      onKeyDown={(e) => {
                                        if (e.key === "Enter" && !isSaving && draft.trim()) {
                                          handleSolveChatbotQuery(item._id);
                                        }
                                      }}
                                      placeholder="Write solution for this pending query..."
                                      className="flex-1 px-3 py-2 text-xs sm:text-sm rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-slate-700 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500/40"
                                    />
                                    <button
                                      onClick={() => handleSolveChatbotQuery(item._id)}
                                      disabled={isSaving || !draft.trim()}
                                      className="px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                                    >
                                      {isSaving ? (
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                      ) : (
                                        <Send className="w-3.5 h-3.5" />
                                      )}
                                      <span>Send</span>
                                    </button>
                                  </div>
                                </div>
                              ) : null}
                            </div>
                          );
                        });
                        })()}
                        <div ref={chatbotChatEndRef} />
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          {activeTab === "settings" && (
            <div className="w-full max-w-4xl mx-auto space-y-6">
              <div className="p-5 sm:p-6 lg:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs w-full">
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center">
                    <UserIcon className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                      Profile Management
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium">
                      Update your profile picture, administrator account name, and workspace
                      identity
                    </p>
                  </div>
                </div>

                <div className="w-full max-w-2xl mt-4">
                  <ProfileAvatarEditor
                    user={user}
                    onUserUpdate={onUserUpdate}
                    getToken={getFreshSessionToken}
                    showToast={showToast}
                    accent="indigo"
                  />
                </div>

                <form
                  onSubmit={handleSaveProfile}
                  className="space-y-4 w-full max-w-2xl mt-5"
                >
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                      Display Name
                    </label>
                    <input
                      type="text"
                      value={adminNameInput}
                      onChange={(e) => setAdminNameInput(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                      Email Address (Permanent)
                    </label>
                    <input
                      type="email"
                      value={user.email || ""}
                      disabled
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-slate-500 cursor-not-allowed"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                      Account Role
                    </label>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold capitalize bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                      <Shield className="w-3.5 h-3.5" />
                      Administrator
                    </span>
                  </div>

                  <button
                    type="submit"
                    disabled={updatingProfile || adminNameInput === user.name}
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs transition-colors"
                  >
                    {updatingProfile ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4" />
                    )}
                    <span>Save Changes</span>
                  </button>
                </form>
              </div>

              <div className="p-5 sm:p-6 lg:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs w-full flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${user.twoFactorEnabled
                      ? "bg-emerald-100 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400"
                      : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
                      }`}
                  >
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                    2 Factor Authentication
                  </h2>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(user.twoFactorEnabled)}
                  onClick={handleToggle2fa}
                  className={`relative inline-flex h-7 w-13 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${user.twoFactorEnabled
                    ? "bg-emerald-600"
                    : "bg-slate-300 dark:bg-slate-700"
                    }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${user.twoFactorEnabled ? "translate-x-6" : "translate-x-0"
                      }`}
                  />
                </button>
              </div>

              <div className="p-5 sm:p-6 lg:p-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-xs w-full">
                <div className="mb-2">
                  <h2 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white">
                    Push & Notification Preferences
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium mt-1">
                    Configure browser push notifications, sound cues, and
                    delivery alerts
                  </p>
                </div>

                <div className="mt-6 space-y-3.5 w-full">
                  <div
                    onClick={handleTogglePushNotifications}
                    className="flex items-center justify-between p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 w-full hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition-colors cursor-pointer select-none"
                  >
                    <div className="pr-4">
                      <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <BellRing className="w-4.5 h-4.5 text-indigo-600" />
                        <span>Instant Push Notifications</span>
                      </div>
                      <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                        Receive instant native desktop notifications for new
                        emails, chat messages, and reports
                      </div>
                      <div className="text-[11px] text-slate-400 mt-1">
                        Browser Permission:{" "}
                        <span className="font-semibold capitalize">
                          {pushPermission}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={
                        pushNotificationsEnabled && pushPermission === "granted"
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        handleTogglePushNotifications();
                      }}
                      className={`relative inline-flex h-6.5 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${pushNotificationsEnabled && pushPermission === "granted"
                        ? "bg-indigo-600"
                        : "bg-slate-300 dark:bg-slate-700"
                        }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-5.5 w-5.5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${pushNotificationsEnabled &&
                          pushPermission === "granted"
                          ? "translate-x-5.5"
                          : "translate-x-0"
                          }`}
                      />
                    </button>
                  </div>

                  <div
                    onClick={toggleDesktopAudioAlerts}
                    className="flex items-center justify-between p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 w-full hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition-colors cursor-pointer select-none"
                  >
                    <div className="pr-4">
                      <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Volume2 className="w-4.5 h-4.5 text-indigo-600" />
                        <span>Desktop Audio Alerts</span>
                      </div>
                      <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                        Play sound chime on incoming direct messages, reports,
                        and emails
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={desktopAudioAlerts}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleDesktopAudioAlerts();
                      }}
                      className={`relative inline-flex h-6.5 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${desktopAudioAlerts
                        ? "bg-indigo-600"
                        : "bg-slate-300 dark:bg-slate-700"
                        }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-5.5 w-5.5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${desktopAudioAlerts
                          ? "translate-x-5.5"
                          : "translate-x-0"
                          }`}
                      />
                    </button>
                  </div>

                  <div
                    onClick={toggleEmailNotifications}
                    className="flex items-center justify-between p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 w-full hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition-colors cursor-pointer select-none"
                  >
                    <div className="pr-4">
                      <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Mail className="w-4.5 h-4.5 text-indigo-600" />
                        <span>Email Summary Notifications</span>
                      </div>
                      <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                        Receive email summaries for system events and unread
                        messages
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={emailNotifications}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleEmailNotifications();
                      }}
                      className={`relative inline-flex h-6.5 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${emailNotifications
                        ? "bg-indigo-600"
                        : "bg-slate-300 dark:bg-slate-700"
                        }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-5.5 w-5.5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${emailNotifications
                          ? "translate-x-5.5"
                          : "translate-x-0"
                          }`}
                      />
                    </button>
                  </div>

                  <div
                    onClick={toggleAdminPriorityAlerts}
                    className="flex items-center justify-between p-4 sm:p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 w-full hover:bg-slate-100/70 dark:hover:bg-slate-900/60 transition-colors cursor-pointer select-none"
                  >
                    <div className="pr-4">
                      <div className="text-sm sm:text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                        <Shield className="w-4.5 h-4.5 text-indigo-600" />
                        <span>Admin Priority Security & Report Alerts</span>
                      </div>
                      <div className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-medium mt-0.5">
                        Immediate high-priority popups and alerts whenever a
                        user files an account violation report
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={adminPriorityAlerts}
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleAdminPriorityAlerts();
                      }}
                      className={`relative inline-flex h-6.5 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${adminPriorityAlerts
                        ? "bg-indigo-600"
                        : "bg-slate-300 dark:bg-slate-700"
                        }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-5.5 w-5.5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${adminPriorityAlerts
                          ? "translate-x-5.5"
                          : "translate-x-0"
                          }`}
                      />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {showProfileModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-slate-900 dark:text-white">
                Edit Profile
              </h3>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="mb-4">
              <ProfileAvatarEditor
                user={user}
                onUserUpdate={onUserUpdate}
                getToken={getFreshSessionToken}
                showToast={showToast}
                accent="indigo"
                compact
              />
            </div>
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1">
                  Administrator Name
                </label>
                <input
                  type="text"
                  value={adminNameInput}
                  onChange={(e) => setAdminNameInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                  required
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowProfileModal(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={updatingProfile}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs"
                >
                  {updatingProfile ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    "Save Name"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {show2faSetupModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-6 relative">
            <button
              type="button"
              onClick={() => setShow2faSetupModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Enable Two-Factor Authentication
                </h3>
                <p className="text-xs text-slate-500">
                  Protect your administrator account
                </p>
              </div>
            </div>

            {twoFactorStep === 1 ? (
              <div className="space-y-4 text-xs">
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  A 6-digit confirmation code will be sent to your administrator
                  email address{" "}
                  <strong className="text-slate-900 dark:text-white">
                    {user.email}
                  </strong>{" "}
                  to verify you can receive authentication passcodes.
                </p>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShow2faSetupModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={twoFactorLoading}
                    onClick={handleStart2faSetup}
                    className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs"
                  >
                    {twoFactorLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Mail className="w-3.5 h-3.5" />
                    )}
                    <span>Send Verification Code</span>
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={handleConfirmEnable2fa}
                className="space-y-4 text-xs"
              >
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                  Enter the 6-digit verification code sent to{" "}
                  <strong className="text-slate-900 dark:text-white">
                    {user.email}
                  </strong>
                  :
                </p>
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-slate-700 dark:text-slate-300 font-bold uppercase text-[11px]">
                      Verification Code
                    </label>
                    <button
                      type="button"
                      disabled={twoFactorCooldown > 0 || twoFactorLoading}
                      onClick={handleStart2faSetup}
                      className="text-indigo-600 dark:text-indigo-400 hover:underline text-[11px] disabled:opacity-50 cursor-pointer"
                    >
                      {twoFactorCooldown > 0
                        ? `Resend in ${twoFactorCooldown}s`
                        : "Resend Code"}
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={6}
                    required
                    autoFocus
                    value={twoFactorSetupOtp}
                    onChange={(e) =>
                      setTwoFactorSetupOtp(e.target.value.replace(/\D/g, ""))
                    }
                    placeholder="------"
                    className="w-full py-2.5 px-3 text-center tracking-[0.4em] font-mono text-xl font-bold rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-indigo-600"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShow2faSetupModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={twoFactorLoading || twoFactorSetupOtp.length < 6}
                    className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs"
                  >
                    {twoFactorLoading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Check className="w-3.5 h-3.5" />
                    )}
                    <span>Verify & Turn ON 2FA</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {show2faDisableModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md shadow-2xl p-6 relative">
            <button
              type="button"
              onClick={() => setShow2faDisableModal(false)}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 dark:bg-amber-950 text-amber-600 flex items-center justify-center shrink-0">
                <AlertCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  Disable Two-Factor Authentication?
                </h3>
                <p className="text-xs text-slate-500">Security Warning</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed mb-4">
              Disabling 2FA makes your administrator account significantly more
              vulnerable to unauthorized access. Sign-ins will only require your
              basic credentials without an email verification passcode.
            </p>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShow2faDisableModal(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Keep 2FA Enabled
              </button>
              <button
                type="button"
                disabled={twoFactorLoading}
                onClick={handleConfirmDisable2fa}
                className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-xs flex items-center gap-2 cursor-pointer shadow-xs"
              >
                {twoFactorLoading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LogOut className="w-3.5 h-3.5" />
                )}
                <span>Yes, Turn OFF 2FA</span>
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
