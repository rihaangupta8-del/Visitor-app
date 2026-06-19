import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import "./Dashboard.css";

import AddEmployee from "./AddEmployee";

import {
  API,
  getJson,
} from "./api";

import {
  FaBars,
  FaBell,
  FaCalendarAlt,
  FaChartBar,
  FaCheckCircle,
  FaClipboardCheck,
  FaClock,
  FaCog,
  FaExclamationTriangle,
  FaExpand,
  FaEye,
  FaFileAlt,
  FaIdBadge,
  FaLock,
  FaMoon,
  FaPaperPlane,
  FaQrcode,
  FaSearch,
  FaShieldAlt,
  FaSignOutAlt,
  FaSyncAlt,
  FaTimesCircle,
  FaTrash,
  FaUserCheck,
  FaUserTie,
  FaUsers,
  FaBolt,
  FaBrain,
  FaBuilding,
  FaDownload,
  FaHistory,
  FaTable,
} from "react-icons/fa";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const TOKEN_KEY = "smartVisitorAdminToken";
const WORKSPACE_TOKEN_KEY = "smartVisitorCompanyToken";
const ROLE_KEY = "smartVisitorDashboardRole";
const COMPANY_KEY = "smartVisitorCompanyProfile";
const SETTINGS_CACHE_KEY = "smartVisitorSystemSettings";
const DASHBOARD_RESET_KEY = "smartVisitorDashboardLastResetDecision";
const COLORS = ["#7c3aed", "#0ea5e9", "#16a34a", "#f59e0b", "#ef4444"];

const DEFAULT_SETTINGS = {
  visitor: {
    approvalRequired: true,
    qrCheckIn: true,
    qrCheckout: true,
    feedbackForm: true,
    repeatVisitorAutoFill: true,
  },
  notifications: {
    smsNotifications: true,
    approvalReminderSms: true,
    visitorApprovalSms: true,
    visitorRejectionSms: true,
    emailNotifications: true,
    approvalEmail: true,
  },
  dashboard: {
    aiInsights: true,
    liveActivityFeed: true,
    occupancyCounter: true,
    analyticsCharts: true,
    visitorHeatmaps: false,
  },
  dashboardConfig: {
    widgets: {
      totalVisitors: true,
      pendingApprovals: true,
      approvedVisitors: true,
      rejectedVisitors: true,
      activeVisitorsInside: true,
      todaysVisitors: true,
      overstayedVisitors: true,
      checkedOutVisitors: true,
      repeatVisitors: true,
      averageVisitDuration: true,
    },
    charts: {
      visitorTrends: true,
      approvalRate: true,
      visitDuration: true,
      visitorPurpose: true,
      feedbackRatings: true,
    },
    sections: {
      recentVisitors: false,
      pendingApprovals: false,
      liveActivityFeed: true,
      visitorFeedback: true,
      visitorHistory: true,
    },
    autoRefreshSeconds: 30,
    theme: "light",
    activePreset: "executive",
    analytics: {
      occupancyCounter: true,
      averageVisitDuration: true,
      repeatVisitorAnalytics: true,
      peakVisitorHours: true,
    },
    alerts: {
      pendingApproval: true,
      overstayVisitor: true,
      checkoutReminder: true,
      employeePendingApproval: true,
      employeeOverstayVisitor: true,
      employeeCheckoutReminder: true,
    },
    tableColumns: {
      name: true,
      phone: true,
      company: true,
      purpose: true,
      host: true,
      status: true,
      checkInTime: true,
      checkOutTime: true,
    },
    widgetOrder: ["visitors", "analytics", "approvals", "charts", "feedback"],
  },
  formFields: {
    purposeSelector: true,
    mobile: true,
    role: true,
    country: true,
    name: true,
    phone: true,
    email: true,
    company: true,
    purpose: true,
    meetPerson: true,
    entryTime: true,
    stayUntilTime: true,
    employeeStayUntilTime: true,
    guests: true,
    address: false,
    photo: false,
    signature: true,
    department: false,
    vehicleNumber: false,
    aadhaarCard: true,
    birthCertificate: false,
    governmentId: true,
    passport: false,
    resume: true,
    selfieCapture: true,
  },
  purposeForms: {
    meeting: {
      title: "Meeting Questions",
      questions: {
        name: "Name",
        mobile: "Phone Number",
        email: "Email",
        company: "Company",
        meetPerson: "Person to Meet",
        purpose: "Meeting Purpose",
        expectedDuration: "Expected Duration",
      },
      customQuestions: [],
    },
    delivery: {
      title: "Delivery Questions",
      questions: {
        company: "Delivery Company",
        name: "Delivery Person Name",
        mobile: "Phone Number",
        email: "Email",
      },
      customQuestions: [],
    },
    employee: {
      title: "Employee Questions",
      questions: {
        name: "Employee Name",
        email: "Employee Email",
        department: "Department",
      },
      customQuestions: [],
    },
    vendor: {
      title: "Vendor / Service Questions",
      questions: {
        company: "Vendor Company",
        name: "Worker Name",
        mobile: "Phone Number",
        serviceType: "Service Type",
      },
      customQuestions: [],
    },
  },
  branding: {
    companyLogo: "/logo192.png",
    companyName: "Visitor Management System",
    welcomeMessage: "Smart Visitor Registration",
    themeColor: "#2563eb",
    mode: "light",
    loginBackground: "",
  },
  statusMessages: {
    pending: "Your request has been sent to the host. This page will update automatically when the host approves or rejects it.",
    approved: "Welcome! Your visit request has been approved. Please proceed to the security desk. Your QR Pass and Checkout Link are now available.",
    rejected: "Your visit request could not be approved at this time. Please contact the host for further information.",
  },
  advanced: {
    preRegistration: true,
    qrPassDownload: true,
    checkoutCountdownTimer: true,
    autoCheckoutReminder: true,
    emergencyMode: false,
    employeeDirectory: true,
    receptionInformation: true,
    meetingDurationTracking: true,
    visitorSatisfactionRatings: true,
  },
  automations: {
    hostApprovalReminder30Min: true,
    overstayAlert: true,
    welcomeAfterApproval: true,
    thankYouAfterCheckout: true,
    autoGenerateVisitorPass: true,
    vipFastTrack: false,
    autoEmployeeAvailability: true,
    autoEntryTime: true,
    employeeAutoCheckout: true,
    employeeStayUntilAutoFill: true,
  },
  enterprise: {
    employeeDirectoryPage: true,
    visitorHistory: true,
    reportGenerator: true,
    visitorSearch: true,
    receptionKioskMode: true,
    employeeAvailabilityOverview: true,
    visitorTrends: true,
    repeatVisitorAnalytics: true,
    visitorSatisfactionAnalytics: true,
    showEmployeeStatusInForm: true,
    specialPurposePage: true,
  },
};

const navItems = [
  { id: "dashboard", label: "Dashboard", icon: FaChartBar },
  { id: "analytics", label: "Analytics", icon: FaChartBar },
  { id: "approvals", label: "Approvals", icon: FaClipboardCheck },
  { id: "special-visitors", label: "Special Visitors", icon: FaTable },
  { id: "early-access", label: "Early Access", icon: FaIdBadge },
  { id: "employees", label: "Employees", icon: FaUserTie },
  { id: "directory", label: "Directory", icon: FaUsers },
  { id: "reports", label: "Reports", icon: FaFileAlt },
  { id: "settings", label: "Settings", icon: FaCog },
];

function Dashboard({
  initialLoginMode = "admin",
  initialEmployeeName = "",
  workspaceCompanyId = "",
  onBackToForm,
  onWorkspaceLogout,
}) {
  const [adminToken, setAdminToken] = useState(
    () => {
      const savedRole =
        localStorage.getItem(ROLE_KEY) || "";

      if (
        initialLoginMode === "employee" ||
        savedRole !== "admin"
      ) {
        return "";
      }

      return localStorage.getItem(TOKEN_KEY) || "";
    }
  );
  const [authRole, setAuthRole] = useState(
    () => {
      const savedRole =
        localStorage.getItem(ROLE_KEY) || "";

      if (
        initialLoginMode === "employee" ||
        savedRole !== "admin"
      ) {
        return "";
      }

      return savedRole;
    }
  );
  const [loginMode, setLoginMode] = useState(initialLoginMode);
  const [loginData, setLoginData] = useState({
    email: (() => {
      try {
        return JSON.parse(localStorage.getItem(COMPANY_KEY) || "null")?.email || "";
      } catch (error) {
        return "";
      }
    })(),
    name: initialEmployeeName,
    password: "",
  });
  const [companyProfile, setCompanyProfile] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(COMPANY_KEY) || "null");
    } catch (error) {
      return null;
    }
  });
  const [securityForm, setSecurityForm] = useState({
    loginPassword: "",
    adminPassword: "",
    employeePassword: "",
  });
  const [loginError, setLoginError] = useState("");
  const [activePage, setActivePage] = useState("dashboard");
  const [visitors, setVisitors] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [earlyPasses, setEarlyPasses] = useState([]);
  const [employeeForm, setEmployeeForm] = useState({
    name: "",
    phone: "",
    email: "",
    department: "",
    designation: "",
    usualStayUntilTime: "",
    availability: "Available",
  });
  const [visitorHistory, setVisitorHistory] = useState([]);
  const [reportRange, setReportRange] = useState("daily");
  const [earlyAccessForm, setEarlyAccessForm] = useState({
    name: "",
    mobile: "",
    email: "",
    company: "",
    purpose: "",
    meetPerson: "",
    startDate: "",
    expiryDate: "",
    visitTime: "",
    instructions: "",
  });
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");
  const [theme, setTheme] = useState("light");
  const [liveStatus, setLiveStatus] = useState("connecting");
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [savingSettings, setSavingSettings] = useState(false);
  const [newPurposeQuestion, setNewPurposeQuestion] = useState({});
  const lockedToEmployeeLogin = initialLoginMode === "employee";

  useEffect(() => {
    if (
      initialLoginMode === "employee" &&
      initialEmployeeName
    ) {
      setLoginMode("employee");
      setLoginData((current) => ({
        ...current,
        name: initialEmployeeName,
        password: "",
      }));
    }
  }, [initialEmployeeName, initialLoginMode]);

  useEffect(() => {
    if (lockedToEmployeeLogin && authRole !== "employee") {
      localStorage.removeItem(ROLE_KEY);
      setAdminToken("");
      setAuthRole("");
      setLoginMode("employee");
      setActivePage("early-access");
      return;
    }

    if (!adminToken) {
      setLoginMode(initialLoginMode);
    }
  }, [adminToken, authRole, initialLoginMode, lockedToEmployeeLogin]);

  const isLoggedIn = Boolean(adminToken);
  const isEmployee = authRole === "employee";

  useEffect(() => {
    if (isEmployee && activePage !== "early-access") {
      setActivePage("early-access");
    }
  }, [activePage, isEmployee]);

  const authHeaders = useMemo(
    () => ({
      "Content-Type": "application/json",
      Authorization: `Bearer ${adminToken}`,
    }),
    [adminToken]
  );

  const mergeSettings = useCallback((base, updates) => {
    const output = { ...base };

    Object.entries(updates || {}).forEach(([key, value]) => {
      if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        base[key] &&
        typeof base[key] === "object" &&
        !Array.isArray(base[key])
      ) {
        output[key] = mergeSettings(base[key], value);
        return;
      }

      output[key] = value;
    });

    return output;
  }, []);

  const normalizeSettings = useCallback(
    (value) => mergeSettings(DEFAULT_SETTINGS, value || {}),
    [mergeSettings]
  );

  const getCachedSettings = useCallback(() => {
    try {
      const cached =
        JSON.parse(
          localStorage.getItem(SETTINGS_CACHE_KEY) || "null"
        );

      return cached
        ? normalizeSettings(cached)
        : null;
    } catch (error) {
      return null;
    }
  }, [normalizeSettings]);

  const fetchSettings = useCallback(async () => {
    try {
      const data = await getJson(`${API}/settings`, {
        headers:
          adminToken
            ? authHeaders
            : undefined,
      });
      const nextSettings =
        normalizeSettings(data.settings || {});
      setSettings(nextSettings);
      localStorage.setItem(
        SETTINGS_CACHE_KEY,
        JSON.stringify(nextSettings)
      );
      setTheme(nextSettings.dashboardConfig.theme || nextSettings.branding.mode || "light");
    } catch (error) {
      const cachedSettings =
        getCachedSettings();

      if (cachedSettings) {
        setSettings(cachedSettings);
        setTheme(cachedSettings.dashboardConfig.theme || cachedSettings.branding.mode || "light");
      }
      console.log(error);
    }
  }, [adminToken, authHeaders, getCachedSettings, normalizeSettings]);

  const updateSetting = (section, key, value) => {
    setSettings((current) => ({
      ...current,
      [section]: {
        ...current[section],
        [key]: value,
      },
    }));
  };

  const updateDashboardConfig = (group, key, value) => {
    setSettings((current) => ({
      ...current,
      dashboardConfig: {
        ...current.dashboardConfig,
        [group]: {
          ...current.dashboardConfig[group],
          [key]: value,
        },
      },
    }));
  };

  const updatePurposeQuestionLabel = (purpose, key, value) => {
    setSettings((current) => ({
      ...current,
      purposeForms: {
        ...current.purposeForms,
        [purpose]: {
          ...current.purposeForms[purpose],
          questions: {
            ...current.purposeForms[purpose].questions,
            [key]: value,
          },
        },
      },
    }));
  };

  const addPurposeQuestion = (purpose) => {
    const question =
      newPurposeQuestion[purpose]?.trim();

    if (!question) {
      return;
    }

    setSettings((current) => {
      const existing =
        current.purposeForms[purpose].customQuestions || [];

      if (existing.includes(question)) {
        return current;
      }

      return {
        ...current,
        purposeForms: {
          ...current.purposeForms,
          [purpose]: {
            ...current.purposeForms[purpose],
            customQuestions: [
              ...existing,
              question,
            ],
          },
        },
      };
    });

    setNewPurposeQuestion((current) => ({
      ...current,
      [purpose]: "",
    }));
  };

  const removePurposeQuestion = (purpose, question) => {
    setSettings((current) => ({
      ...current,
      purposeForms: {
        ...current.purposeForms,
        [purpose]: {
          ...current.purposeForms[purpose],
          customQuestions:
            (current.purposeForms[purpose].customQuestions || [])
              .filter((item) => item !== question),
        },
      },
    }));
  };

  const updateDashboardConfigValue = (key, value) => {
    setSettings((current) => ({
      ...current,
      dashboardConfig: {
        ...current.dashboardConfig,
        [key]: value,
      },
    }));
  };

  const saveSettings = async () => {
    try {
      setSavingSettings(true);
      const data = await getJson(`${API}/admin/settings`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify(settings),
      });

      const nextSettings = normalizeSettings(data.settings);
      localStorage.setItem(
        SETTINGS_CACHE_KEY,
        JSON.stringify(nextSettings)
      );
      setSettings(nextSettings);
      setTheme(nextSettings.dashboardConfig.theme || nextSettings.branding.mode || "light");
      alert("Settings saved and applied instantly.");
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      alert(error.message);
    } finally {
      setSavingSettings(false);
    }
  };

  const saveSecurityPasswords = async (event) => {
    event.preventDefault();

    try {
      const data = await getJson(`${API}/company/security`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify(securityForm),
      });

      if (data.company) {
        localStorage.setItem(
          COMPANY_KEY,
          JSON.stringify(data.company)
        );
        setCompanyProfile(data.company);
      }

      setSecurityForm({
        loginPassword: "",
        adminPassword: "",
        employeePassword: "",
      });
      alert("Company passwords updated. Use the new dashboard password on your next login.");
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      alert(error.message);
    }
  };

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    setAdminToken("");
    setAuthRole("");
    setVisitors([]);
    setActivePage("dashboard");
    if (onBackToForm) {
      onBackToForm();
    }
  }, [onBackToForm]);

  const handleLogin = async (event) => {
    event.preventDefault();
    setLoginError("");

    try {
      const endpoint =
        loginMode === "employee"
          ? `${API}/employee/login`
          : `${API}/admin/login`;

      const payload =
        loginMode === "employee"
          ? {
            name: loginData.name,
            password: loginData.password,
          }
          : {
            email: loginData.email,
            password: loginData.password,
          };

      const workspaceToken =
        localStorage.getItem(WORKSPACE_TOKEN_KEY) ||
        localStorage.getItem(TOKEN_KEY) ||
        "";

      const response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(loginMode === "employee" && workspaceToken
            ? {
              Authorization: `Bearer ${workspaceToken}`,
            }
            : {}),
          ...(loginMode === "employee" && workspaceCompanyId
            ? {
              "X-Company-Id": workspaceCompanyId,
            }
            : {}),
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            (loginMode === "employee"
              ? "Invalid employee login"
              : "Invalid admin login")
        );
      }

      localStorage.setItem(TOKEN_KEY, data.token);
      localStorage.setItem(
        ROLE_KEY,
        loginMode === "employee"
          ? "employee"
          : "admin"
      );
      if (data.company) {
        localStorage.setItem(
          COMPANY_KEY,
          JSON.stringify(data.company)
        );
        setCompanyProfile(data.company);
      }
      setAdminToken(data.token);
      setAuthRole(
        loginMode === "employee"
          ? "employee"
          : "admin"
      );
      setActivePage(
        loginMode === "employee"
          ? "early-access"
          : "dashboard"
      );
    } catch (error) {
      setLoginError(error.message);
    }
  };

  const fetchVisitors = useCallback(async (silent = false) => {
    if (!adminToken || !["admin", "employee"].includes(authRole)) {
      return;
    }

    try {
      if (!silent) {
        setLoading(true);
      }

      const data = await getJson(`${API}/${authRole === "employee" ? "dashboard-alerts" : "visitors"}`, {
        headers: authHeaders,
      });

      setVisitors(
        Array.isArray(data)
          ? data
          : Array.isArray(data.visitors)
            ? data.visitors
            : []
      );
      setLastUpdated(new Date().toLocaleTimeString());
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
    } finally {
      if (!silent) {
        setLoading(false);
      }
    }
  }, [adminToken, authHeaders, authRole, logout]);

  const fetchEmployees = useCallback(async () => {
    try {
      const data = await getJson(`${API}/employees`, {
        headers: adminToken ? authHeaders : undefined,
      });

      setEmployees(Array.isArray(data) ? data : []);
    } catch (error) {
      console.log(error);
    }
  }, [adminToken, authHeaders]);

  const fetchEarlyPasses = useCallback(async () => {
    if (!adminToken) {
      return;
    }

    try {
      const data = await getJson(`${API}/early-access`, {
        headers: authHeaders,
      });

      setEarlyPasses(Array.isArray(data) ? data : []);
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
    }
  }, [adminToken, authHeaders, logout]);

  const fetchVisitorHistory = useCallback(async () => {
    if (!adminToken || authRole !== "admin") {
      return;
    }

    try {
      const data = await getJson(`${API}/visitor-history`, {
        headers: authHeaders,
      });

      setVisitorHistory(data.history || []);
    } catch (error) {
      console.log(error);
    }
  }, [adminToken, authHeaders, authRole]);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  useEffect(() => {
    fetchVisitors();
    fetchEmployees();
    fetchEarlyPasses();
    if (settings.enterprise.visitorHistory) {
      fetchVisitorHistory();
    }

    const refreshMs =
      Math.max(
        30,
        Number(settings.dashboardConfig.autoRefreshSeconds) || 30
      ) * 1000;

    const interval =
      setInterval(
        () => fetchVisitors(true),
        refreshMs
      );

    return () => clearInterval(interval);
  }, [fetchEarlyPasses, fetchEmployees, fetchVisitorHistory, fetchVisitors, settings.dashboardConfig.autoRefreshSeconds, settings.enterprise.visitorHistory]);

  const employeeNameByKey = useMemo(() => {
    return employees.reduce((lookup, employee) => {
      lookup[employee.key] = employee.name;
      return lookup;
    }, {});
  }, [employees]);

  const employeePhoneByKey = useMemo(() => {
    return employees.reduce((lookup, employee) => {
      lookup[employee.key] = employee.phone;
      return lookup;
    }, {});
  }, [employees]);

  const refreshAll = useCallback(async () => {
    setLoading(true);
    if (isEmployee) {
      await Promise.all([
        fetchVisitors(),
        fetchEmployees(),
        fetchEarlyPasses(),
      ]);
    } else {
      await Promise.all([
        fetchVisitors(),
        fetchEmployees(),
        fetchEarlyPasses(),
        settings.enterprise.visitorHistory
          ? fetchVisitorHistory()
          : Promise.resolve(),
      ]);
    }
    setLoading(false);
  }, [fetchEarlyPasses, fetchEmployees, fetchVisitorHistory, fetchVisitors, isEmployee, settings.enterprise.visitorHistory]);

  useEffect(() => {
    if (!adminToken) {
      return undefined;
    }

    const events = new EventSource(
      `${API}/events?token=${encodeURIComponent(adminToken)}`
    );

    const handleVisitorsUpdated = () => {
      setLiveStatus("live");
      fetchVisitors(true);
    };

    const handleEmployeesUpdated = () => {
      setLiveStatus("live");
      fetchEmployees();
    };

    const handleEarlyAccessUpdated = () => {
      setLiveStatus("live");
      fetchEarlyPasses();
      fetchVisitors(true);
    };

    const handleSettingsUpdated = () => {
      setLiveStatus("live");
      fetchSettings();
    };

    events.onopen = () => {
      setLiveStatus("live");
    };

    events.onerror = () => {
      setLiveStatus("reconnecting");
    };

    events.addEventListener(
      "visitors-updated",
      handleVisitorsUpdated
    );
    events.addEventListener(
      "employees-updated",
      handleEmployeesUpdated
    );
    events.addEventListener(
      "early-access-updated",
      handleEarlyAccessUpdated
    );
    events.addEventListener(
      "settings-updated",
      handleSettingsUpdated
    );

    return () => {
      events.close();
    };
  }, [adminToken, fetchEarlyPasses, fetchEmployees, fetchSettings, fetchVisitors]);

  const updateStatus = async (id, status) => {
    try {
      await getJson(`${API}/visitor/${id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          status,
        }),
      });

      fetchVisitors();
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
    }
  };

  const addEmployee = async (event) => {
    event.preventDefault();

    try {
      await getJson(`${API}/employees`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify(employeeForm),
      });

      setEmployeeForm({
        name: "",
        phone: "",
        email: "",
        department: "",
        designation: "",
        usualStayUntilTime: "",
        availability: "Available",
      });

      fetchEmployees();
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
      alert(error.message);
    }
  };

  const updateEmployeeAvailability = async (employee, availability) => {
    try {
      await getJson(`${API}/employees/${employee._id}`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({
          ...employee,
          availability,
        }),
      });

      fetchEmployees();
    } catch (error) {
      alert(error.message);
    }
  };

  const exportReport = (type) => {
    const url =
      `${API}/reports/export/${type}?range=${encodeURIComponent(reportRange)}&token=${encodeURIComponent(adminToken)}`;

    window.open(url, "_blank", "noopener,noreferrer");
  };

  const removeEmployee = async (id) => {
    try {
      await getJson(`${API}/employees/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });

      fetchEmployees();
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
      alert(error.message);
    }
  };

  const createEarlyAccessPass = async (event) => {
    event.preventDefault();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const mobileDigits = earlyAccessForm.mobile.replace(/\D/g, "");

    if (!emailPattern.test(earlyAccessForm.email.trim())) {
      alert("Please enter a valid visitor email before sending the pass.");
      return;
    }

    if (mobileDigits.length < 10) {
      alert("Please enter a valid visitor mobile number before sending the pass.");
      return;
    }

    try {
      const data = await getJson(`${API}/early-access`, {
        method: "POST",
        headers: authHeaders,
        body: JSON.stringify({
          ...earlyAccessForm,
          email: earlyAccessForm.email.trim().toLowerCase(),
        }),
      });

      setEarlyAccessForm({
        name: "",
        mobile: "",
        email: "",
        company: "",
        purpose: "",
        meetPerson: "",
        startDate: "",
        expiryDate: "",
        visitTime: "",
        instructions: "",
      });

      fetchEarlyPasses();

      alert(
        `Pass created. SMS: ${
          data.sms?.sent
            ? "sent"
            : data.sms?.reason || "not sent"
        }. Email: ${
          data.email?.sent
            ? "sent"
            : data.email?.reason || "not sent"
        }.`
      );
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
      alert(error.message);
    }
  };

  const updateEarlyAccessStatus = async (id, status) => {
    try {
      await getJson(`${API}/early-access/${id}/status`, {
        method: "PUT",
        headers: authHeaders,
        body: JSON.stringify({ status }),
      });

      fetchEarlyPasses();
      fetchVisitors(true);
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
      alert(error.message);
    }
  };

  const resendEarlyAccessInvite = async (id) => {
    try {
      const data = await getJson(`${API}/early-access/${id}/resend`, {
        method: "POST",
        headers: authHeaders,
      });

      fetchEarlyPasses();

      alert(
        `Invite resent. SMS: ${
          data.sms?.sent
            ? "sent"
            : data.sms?.reason || "not sent"
        }. Email: ${
          data.email?.sent
            ? "sent"
            : data.email?.reason || "not sent"
        }.`
      );
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
      alert(error.message);
    }
  };

  const deleteEarlyAccessPass = async (id) => {
    if (!window.confirm("Delete this early access pass?")) {
      return;
    }

    try {
      await getJson(`${API}/early-access/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });

      fetchEarlyPasses();
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
      alert(error.message);
    }
  };

  const deleteVisitor = async (id) => {
    if (!window.confirm("Delete this visitor approval?")) {
      return;
    }

    try {
      await getJson(`${API}/visitor/${id}`, {
        method: "DELETE",
        headers: authHeaders,
      });

      fetchVisitors();
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
      alert(error.message);
    }
  };

  const clearAllApprovals = async () => {
    if (!window.confirm("Clear all meeting visitor approvals? Delivery, employee, and service visitors will stay saved.")) {
      return;
    }

    try {
      await getJson(`${API}/visitors?type=meeting`, {
        method: "DELETE",
        headers: authHeaders,
      });

      fetchVisitors();
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }
      console.log(error);
      alert(error.message);
    }
  };

  const resetWholeDashboard = useCallback(async () => {
    try {
      await getJson(`${API}/visitors`, {
        method: "DELETE",
        headers: authHeaders,
      });

      localStorage.setItem(
        DASHBOARD_RESET_KEY,
        new Date().toISOString()
      );

      await refreshAll();
      alert("Dashboard reset completed.");
    } catch (error) {
      if (error.message === "Admin login required") {
        logout();
        return;
      }

      console.log(error);
      alert(error.message || "Dashboard reset failed");
    }
  }, [authHeaders, logout, refreshAll]);

  useEffect(() => {
    if (!adminToken || isEmployee) {
      return;
    }

    const tenDaysMs =
      10 * 24 * 60 * 60 * 1000;
    const savedDecision =
      localStorage.getItem(DASHBOARD_RESET_KEY);
    const lastDecisionAt =
      savedDecision
        ? new Date(savedDecision)
        : null;
    const now =
      new Date();
    const shouldAsk =
      !lastDecisionAt ||
      Number.isNaN(lastDecisionAt.getTime()) ||
      now.getTime() - lastDecisionAt.getTime() >= tenDaysMs;

    if (!shouldAsk) {
      return;
    }

    const wantsReset =
      window.confirm(
        "It has been 10 days. Do you want to reset the whole dashboard now? Press OK to reset, or Cancel to keep all dashboard data."
      );

    if (wantsReset) {
      resetWholeDashboard();
      return;
    }

    localStorage.setItem(
      DASHBOARD_RESET_KEY,
      now.toISOString()
    );
  }, [adminToken, isEmployee, resetWholeDashboard]);

  const dashboardCycle = useMemo(() => {
    const tenDays = 10 * 24 * 60 * 60 * 1000;
    const cycleStartMs = Math.floor(Date.now() / tenDays) * tenDays;
    const cycleEndMs = cycleStartMs + tenDays;

    return {
      start: new Date(cycleStartMs),
      end: new Date(cycleEndMs),
    };
  }, []);

  const cycleVisitors = useMemo(() => {
    return visitors.filter((visitor) => {
      const createdAt = new Date(visitor.createdAt);
      return createdAt >= dashboardCycle.start && createdAt < dashboardCycle.end;
    });
  }, [dashboardCycle, visitors]);

  const filteredVisitors = useMemo(() => {
    if (!settings.enterprise.visitorSearch) {
      return cycleVisitors;
    }

    const query = search.toLowerCase();

    return cycleVisitors.filter((visitor) => {
      return [
        visitor.name,
        visitor.company,
        visitor.purpose,
        visitor.meetPerson,
        employeeNameByKey[visitor.meetPerson],
        employeePhoneByKey[visitor.meetPerson],
        visitor.mobile,
        visitor.email,
        visitor.createdAt
          ? new Date(visitor.createdAt).toLocaleDateString()
          : "",
        visitor.role,
        visitor.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(query);
    });
  }, [cycleVisitors, employeeNameByKey, employeePhoneByKey, search, settings.enterprise.visitorSearch]);

  const availabilityData = useMemo(() => {
    const counts = {
      Available: 0,
      Busy: 0,
      "In Meeting": 0,
      "Out of Office": 0,
    };

    employees.forEach((employee) => {
      counts[employee.availability || "Available"] =
        (counts[employee.availability || "Available"] || 0) + 1;
    });

    return Object.keys(counts).map((name) => ({
      name,
      value: counts[name],
    }));
  }, [employees]);

  const repeatVisitorData = useMemo(() => {
    const repeat =
      cycleVisitors.filter((visitor) => visitor.repeatVisitor).length;

    return [
      {
        name: "Repeat",
        value: repeat,
      },
      {
        name: "New",
        value: Math.max(0, cycleVisitors.length - repeat),
      },
    ];
  }, [cycleVisitors]);

  const getVisitorEntryDate = useCallback((visitor) => {
    const createdAt =
      visitor.createdAt
        ? new Date(visitor.createdAt)
        : new Date();

    if (!visitor.entryTime) {
      return createdAt;
    }

    const [hours, minutes] =
      visitor.entryTime
        .split(":")
        .map((value) => Number(value));

    if (
      Number.isFinite(hours) &&
      Number.isFinite(minutes)
    ) {
      createdAt.setHours(hours, minutes, 0, 0);
    }

    return createdAt;
  }, []);

  const getExpectedCheckoutDate = useCallback((visitor) => {
    if (!visitor.stayUntilTime) {
      return null;
    }

    const expectedDate =
      getVisitorEntryDate(visitor);

    const [hours, minutes] =
      visitor.stayUntilTime
        .split(":")
        .map((value) => Number(value));

    if (
      !Number.isFinite(hours) ||
      !Number.isFinite(minutes)
    ) {
      return null;
    }

    expectedDate.setHours(hours, minutes, 0, 0);

    const entryDate =
      getVisitorEntryDate(visitor);

    if (expectedDate < entryDate) {
      expectedDate.setDate(expectedDate.getDate() + 1);
    }

    return expectedDate;
  }, [getVisitorEntryDate]);

  const isVisitorOverstayed = useCallback((visitor) => {
    const expectedCheckoutDate =
      getExpectedCheckoutDate(visitor);

    return (
      !["Rejected", "Checked Out"].includes(visitor.status) &&
      expectedCheckoutDate &&
      Date.now() > expectedCheckoutDate.getTime()
    );
  }, [getExpectedCheckoutDate]);

  const overstayedVisitors = useMemo(() => {
    return cycleVisitors.filter(isVisitorOverstayed);
  }, [cycleVisitors, isVisitorOverstayed]);

  const stats = useMemo(() => {
    const approved = cycleVisitors.filter((v) => v.status === "Approved").length;
    const waiting = cycleVisitors.filter(
      (v) => ["Pending", "Waiting", "No Response Yet"].includes(v.status)
    ).length;
    const noResponse = cycleVisitors.filter((v) => v.status === "No Response Yet").length;
    const rejected = cycleVisitors.filter((v) => v.status === "Rejected").length;
    const checkedOut = cycleVisitors.filter((v) => v.status === "Checked Out").length;
    const repeatVisitors = cycleVisitors.filter((v) => v.repeatVisitor).length;
    const activeInside = cycleVisitors.filter(
      (v) => !["Rejected", "Checked Out"].includes(v.status)
    ).length;
    const completedDurations = cycleVisitors
      .map((v) => Number(v.visitDurationMinutes))
      .filter((value) => Number.isFinite(value) && value > 0);
    const averageDuration =
      completedDurations.length > 0
        ? Math.round(
          completedDurations.reduce((total, value) => total + value, 0) /
            completedDurations.length
        )
        : 0;

    return {
      total: cycleVisitors.length,
      today: cycleVisitors.filter((visitor) => {
        const createdAt = new Date(visitor.createdAt);
        const today = new Date();
        return createdAt.toDateString() === today.toDateString();
      }).length,
      approved,
      waiting,
      noResponse,
      rejected,
      checkedOut,
      repeatVisitors,
      activeInside,
      averageDuration,
      overstayed: overstayedVisitors.length,
    };
  }, [cycleVisitors, overstayedVisitors]);

  const purposeData = useMemo(() => {
    const counts = {};

    cycleVisitors.forEach((visitor) => {
      const key = visitor.purpose || "Other";
      counts[key] = (counts[key] || 0) + 1;
    });

    return Object.keys(counts).map((name) => ({
      name,
      value: counts[name],
    }));
  }, [cycleVisitors]);

  const trendData = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (6 - index));

      return {
        label: date.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
        }),
        visitors: 0,
        dateKey: date.toDateString(),
      };
    });

    cycleVisitors.forEach((visitor) => {
      const dateKey = new Date(visitor.createdAt).toDateString();
      const item = days.find((day) => day.dateKey === dateKey);

      if (item) {
        item.visitors += 1;
      }
    });

    return days;
  }, [cycleVisitors]);

  const employeeStats = useMemo(() => {
    return employees.map((employee) => ({
      ...employee,
      visitors: cycleVisitors.filter((visitor) => visitor.meetPerson === employee.key).length,
      approved: cycleVisitors.filter(
        (visitor) => visitor.meetPerson === employee.key && visitor.status === "Approved"
      ).length,
    }));
  }, [cycleVisitors, employees]);

  const roleAnalysisData = useMemo(() => {
    const roles = ["visitor", "vendor", "candidate", "employee"];

    return roles.map((role) => ({
      name: role.charAt(0).toUpperCase() + role.slice(1),
      visitors: cycleVisitors.filter((visitor) => visitor.role === role).length,
      approved: cycleVisitors.filter(
        (visitor) =>
          visitor.role === role &&
          visitor.status === "Approved"
      ).length,
      rejected: cycleVisitors.filter(
        (visitor) =>
          visitor.role === role &&
          visitor.status === "Rejected"
      ).length,
    }));
  }, [cycleVisitors]);

  const employeePerformanceData = useMemo(() => {
    return employeeStats.map((employee) => ({
      name: employee.name,
      total: employee.visitors,
      approved: employee.approved,
      pending: cycleVisitors.filter(
        (visitor) =>
          visitor.meetPerson === employee.key &&
          ["Pending", "Waiting", "No Response Yet"].includes(visitor.status)
      ).length,
      rejected: cycleVisitors.filter(
        (visitor) =>
          visitor.meetPerson === employee.key &&
          visitor.status === "Rejected"
      ).length,
    }));
  }, [cycleVisitors, employeeStats]);

  const earlyAccessStats = useMemo(() => {
    return {
      scheduled: earlyPasses.filter((pass) => pass.status === "Scheduled").length,
      checkedIn: earlyPasses.filter((pass) => pass.status === "Checked In").length,
      cancelled: earlyPasses.filter((pass) => pass.status === "Cancelled").length,
      expired: earlyPasses.filter((pass) => pass.status === "Expired").length,
    };
  }, [earlyPasses]);

  const feedbackStats = useMemo(() => {
    const feedbackVisitors =
      cycleVisitors.filter((visitor) => visitor.checkoutFeedback);

    const ratings =
      feedbackVisitors
        .map((visitor) => Number(visitor.checkoutFeedback?.experienceRating))
        .filter((rating) => Number.isFinite(rating) && rating > 0);

    const averageRating =
      ratings.length > 0
        ? (ratings.reduce((total, rating) => total + rating, 0) / ratings.length).toFixed(1)
        : "0.0";

    const successfulMeetings =
      feedbackVisitors.filter(
        (visitor) => visitor.checkoutFeedback?.meetingSuccessful === "Yes"
      ).length;

    return {
      total: feedbackVisitors.length,
      averageRating,
      successfulMeetings,
      successRate:
        feedbackVisitors.length > 0
          ? Math.round((successfulMeetings / feedbackVisitors.length) * 100)
          : 0,
    };
  }, [cycleVisitors]);

  const approvalRateData = useMemo(() => ([
    { name: "Approved", value: stats.approved },
    { name: "Pending", value: stats.waiting },
    { name: "Rejected", value: stats.rejected },
  ]), [stats.approved, stats.rejected, stats.waiting]);

  const visitDurationData = useMemo(() => {
    return cycleVisitors
      .filter((visitor) => Number(visitor.visitDurationMinutes) > 0)
      .slice(-8)
      .map((visitor) => ({
        name: visitor.name || "Visitor",
        minutes: Number(visitor.visitDurationMinutes),
      }));
  }, [cycleVisitors]);

  const feedbackRatingData = useMemo(() => {
    const counts = {
      "1 Star": 0,
      "2 Stars": 0,
      "3 Stars": 0,
      "4 Stars": 0,
      "5 Stars": 0,
    };

    cycleVisitors.forEach((visitor) => {
      const rating =
        Number(visitor.checkoutFeedback?.experienceRating);

      if (rating >= 1 && rating <= 5) {
        counts[`${rating} ${rating === 1 ? "Star" : "Stars"}`] += 1;
      }
    });

    return Object.keys(counts).map((name) => ({
      name,
      ratings: counts[name],
    }));
  }, [cycleVisitors]);

  const peakHourData = useMemo(() => {
    const counts = {};

    cycleVisitors.forEach((visitor) => {
      const date =
        getVisitorEntryDate(visitor);
      const hour =
        date.toLocaleTimeString("en-US", {
          hour: "numeric",
        });

      counts[hour] = (counts[hour] || 0) + 1;
    });

    return Object.keys(counts)
      .map((name) => ({
        name,
        visitors: counts[name],
      }))
      .slice(0, 8);
  }, [cycleVisitors, getVisitorEntryDate]);

  const liveActivity = useMemo(() => {
    return [...cycleVisitors]
      .sort(
        (a, b) =>
          new Date(b.checkedOutAt || b.updatedAt || b.createdAt).getTime() -
          new Date(a.checkedOutAt || a.updatedAt || a.createdAt).getTime()
      )
      .slice(0, 6)
      .map((visitor) => ({
        id: visitor._id,
        name: visitor.name || "Visitor",
        status: visitor.status || "Pending",
        helper:
          visitor.status === "Checked Out"
            ? `Checked out in ${visitor.visitDurationText || "0 min"}`
            : `${visitor.purpose || "Visit"} with ${
              employeeNameByKey[visitor.meetPerson] ||
              visitor.meetPerson ||
              "Not selected"
            }`,
      }));
  }, [cycleVisitors, employeeNameByKey]);

  const meetingVisitors =
    filteredVisitors.filter((visitor) =>
      (visitor.visitorType || visitor.role || "meeting") === "meeting"
    );
  const specialPurposeVisitors =
    filteredVisitors.filter((visitor) =>
      ["delivery", "employee", "vendor"].includes(
        visitor.visitorType || visitor.role
      )
    );
  const feedbackVisitors =
    cycleVisitors
      .filter((visitor) => visitor.checkoutFeedback)
      .slice(-6)
      .reverse();

  const getEmployeeName = (key) => {
    return employeeNameByKey[key] || key || "Not selected";
  };

  const getQrUrl = (payload) => {
    return `https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(payload || "")}`;
  };

  const cycleLabel =
    `${dashboardCycle.start.toLocaleDateString()} - ${dashboardCycle.end.toLocaleDateString()}`;

  const dashboardModeMap =
    {
      executive: {
        title: "Executive View",
        text: "Balanced leadership dashboard with totals, trends, approval rate, and visitor experience.",
        icon: FaChartBar,
        tone: "blue",
      },
      reception: {
        title: "Reception Mode",
        text: "Front-desk mode focused on today's arrivals, active visitors, and checkout reminders.",
        icon: FaIdBadge,
        tone: "green",
      },
      security: {
        title: "Security Command Active",
        text: "High-alert dashboard focused on active people inside, rejected entries, overstays, and pending approvals.",
        icon: FaShieldAlt,
        tone: "red",
      },
      analytics: {
        title: "Analytics Lab",
        text: "Insight-heavy dashboard focused on trends, durations, feedback, repeat visitors, and peak hours.",
        icon: FaBrain,
        tone: "purple",
      },
    };
  const dashboardMode =
    dashboardModeMap[settings.dashboardConfig.activePreset] ||
    {
      title: "Custom Dashboard",
      text: "Custom dashboard behavior is active. Cards, charts, alerts, and refresh timing follow your saved settings.",
      icon: FaCog,
      tone: "blue",
    };
  const DashboardModeIcon =
    dashboardMode?.icon || FaChartBar;

  const visibleNavItems = isEmployee
    ? navItems.filter((item) => item.id === "early-access")
    : navItems.filter((item) => {
      if (item.id === "directory") {
        return settings.enterprise.employeeDirectoryPage;
      }

      if (item.id === "reports") {
        return settings.enterprise.reportGenerator;
      }

      if (item.id === "special-visitors") {
        return settings.enterprise.specialPurposePage;
      }

      return true;
    });

  const activeNavItem =
    visibleNavItems.find((item) => item.id === activePage) ||
    visibleNavItems[0];
  const dashboardPasswordIsSet =
    loginMode === "employee"
      ? companyProfile?.hasEmployeeDashboardPassword !== false
      : companyProfile?.hasAdminDashboardPassword !== false;

  if (!isLoggedIn) {
    return (
      <div className="adminLoginScreen">
        <form className="adminLoginCard" onSubmit={handleLogin}>
          <div className="loginBadge">
            <img src="/logo192.png" alt="Visitor Management System logo" />
          </div>

          <h1>
            {loginMode === "employee"
              ? "Employee Panel"
              : "Admin Panel"}
          </h1>
          <p>
            {loginMode === "employee"
              ? "Login with your employee name to manage early access."
              : "Secure access for Smart Visitor dashboard."}
          </p>

          {!lockedToEmployeeLogin && (
            <div className="loginModeTabs">
              <button
                className={loginMode === "admin" ? "active" : ""}
                type="button"
                onClick={() => setLoginMode("admin")}
              >
                Admin
              </button>
              <button
                className={loginMode === "employee" ? "active" : ""}
                type="button"
                onClick={() => setLoginMode("employee")}
              >
                Employee
              </button>
            </div>
          )}

          {loginMode === "employee" ? (
            <>
              <label>Employee Name</label>
              <input
                type="text"
                placeholder="Employee name"
                value={loginData.name}
                readOnly={Boolean(initialEmployeeName)}
                onChange={(event) =>
                  setLoginData({
                    ...loginData,
                    name: event.target.value,
                  })
                }
              />
              {initialEmployeeName && (
                <div className="loginHint employeeNameHint">
                  Employee recognized from your check-in pass. Enter your employee dashboard password to continue.
                </div>
              )}
            </>
          ) : (
            <>
              <label>Email</label>
              <input
                type="email"
                placeholder="Admin email"
                value={loginData.email}
                onChange={(event) =>
                  setLoginData({
                    ...loginData,
                    email: event.target.value,
                  })
                }
              />
            </>
          )}

          {dashboardPasswordIsSet ? (
            <>
              <label>Password</label>
              <input
                type="password"
                placeholder={
                  loginMode === "employee"
                    ? "Employee password"
                    : "Admin password"
                }
                value={loginData.password}
                onChange={(event) =>
                  setLoginData({
                    ...loginData,
                    password: event.target.value,
                  })
                }
              />
            </>
          ) : (
            <div className="loginHint">
              No {loginMode === "employee" ? "employee" : "admin"} dashboard password is set yet. You can continue without a password.
            </div>
          )}

          {loginError && <div className="loginError">{loginError}</div>}

          <button type="submit">
            <FaLock />
            {loginMode === "employee"
              ? "Login as Employee"
              : "Login"}
          </button>
        </form>
      </div>
    );
  }

  const renderDashboardAlerts = (employeeView = false) => {
    const alertSettings =
      settings.dashboardConfig.alerts || {};
    const showPending =
      employeeView
        ? alertSettings.employeePendingApproval
        : alertSettings.pendingApproval;
    const showOverstay =
      employeeView
        ? alertSettings.employeeOverstayVisitor
        : alertSettings.overstayVisitor;
    const showCheckout =
      employeeView
        ? alertSettings.employeeCheckoutReminder
        : alertSettings.checkoutReminder;

    return (
      <>
        {showPending && stats.waiting > 0 && (
          <section className="overstayAlertPanel">
            <div className="overstayAlertIcon">
              <FaExclamationTriangle />
            </div>
            <div>
              <span>APPROVAL ALERT</span>
              <h2>Pending Approval</h2>
              <p>
                {stats.waiting} visitor approval request
                {stats.waiting > 1 ? "s are" : " is"} still waiting for host response.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                employeeView
                  ? refreshAll()
                  : setActivePage("approvals")
              }
            >
              {employeeView ? "Refresh Alerts" : "Review Approvals"}
            </button>
          </section>
        )}

        {showOverstay && settings.automations.overstayAlert && overstayedVisitors.length > 0 && (
          <section className="overstayAlertPanel">
            <div className="overstayAlertIcon">
              <FaExclamationTriangle />
            </div>
            <div>
              <span>SECURITY NOTIFICATION</span>
              <h2>Visitor Overstayed</h2>
              <p>
                {overstayedVisitors.length} visitor
                {overstayedVisitors.length > 1 ? "s have" : " has"} crossed their stay-until time and have not checked out.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                employeeView
                  ? refreshAll()
                  : setActivePage("approvals")
              }
            >
              {employeeView ? "Refresh Alerts" : "Review Visitors"}
            </button>
          </section>
        )}

        {showCheckout && stats.activeInside > 0 && (
          <section className="configAlert dashboardReminderAlert">
            <FaBell />
            Checkout reminders are active for {stats.activeInside} visitor
            {stats.activeInside > 1 ? "s" : ""} currently inside.
          </section>
        )}
      </>
    );
  };

  const renderVisitorTable = (rows, compact = false) => {
    const columns =
      settings.dashboardConfig.tableColumns;
    const visibleColumnCount =
      Object.values(columns).filter(Boolean).length + 1;

    return (
      <div className="tableShell">
        <table className="adminTable">
          <thead>
            <tr>
              {columns.name && <th>Name</th>}
              {columns.phone && <th>Phone</th>}
              {columns.company && <th>Company</th>}
              {columns.purpose && <th>Purpose</th>}
              {columns.host && <th>Host</th>}
              {columns.checkInTime && <th>Check-In Time</th>}
              {columns.checkOutTime && <th>Check-Out Time</th>}
              {columns.status && <th>Status</th>}
              <th>Action</th>
            </tr>
          </thead>

          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={visibleColumnCount} className="emptyState">
                  No visitors found
                </td>
              </tr>
            )}

            {rows.map((visitor) => (
              <tr
                key={visitor._id}
                className={isVisitorOverstayed(visitor) ? "overstayRow" : ""}
              >
                {columns.name && (
                  <td>
                    <div className="visitorCell">
                      <div className="avatar">
                        {(visitor.name || "V").charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <strong>{visitor.name || "Unknown visitor"}</strong>
                        {!compact && <span>{visitor.email || "No email"}</span>}
                        {visitor.repeatVisitor && Number(visitor.previousVisitCount || 0) > 0 && (
                          <span className="welcomeBackBadge">
                            Welcome Back · {visitor.previousVisitCount} visits
                          </span>
                        )}
                        {isVisitorOverstayed(visitor) && (
                          <span className="overstayMiniBadge">
                            Visitor Overstayed
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                )}

                {columns.phone && <td>{visitor.mobile || visitor.phone || "-"}</td>}
                {columns.company && <td>{visitor.company || "-"}</td>}
                {columns.purpose && <td>{visitor.purpose || "General visit"}</td>}
                {columns.host && <td>{getEmployeeName(visitor.meetPerson)}</td>}
                {columns.checkInTime && (
                  <td>
                    <div className="timeStack">
                      <span>{visitor.entryTime || new Date(visitor.createdAt).toLocaleTimeString()}</span>
                      {visitor.stayUntilTime && <small>Until {visitor.stayUntilTime}</small>}
                    </div>
                  </td>
                )}
                {columns.checkOutTime && (
                  <td>
                    <div className="timeStack">
                      <span>{visitor.exitTime || "-"}</span>
                      {visitor.visitDurationText && <small>{visitor.visitDurationText}</small>}
                    </div>
                  </td>
                )}
                {columns.status && (
                  <td>
                    <select
                      className={`statusSelect ${visitor.status}`}
                      value={visitor.status || "Pending"}
                      onChange={(event) =>
                        updateStatus(
                          visitor._id,
                          event.target.value
                        )
                      }
                    >
                      <option value="Pending">Pending</option>
                      <option value="No Response Yet">No Response Yet</option>
                      <option value="Approved">Approved</option>
                      <option value="Rejected">Rejected</option>
                      <option value="Checked Out">Checked Out</option>
                    </select>
                  </td>
                )}
                <td>
                  <div className="actionBtns">
                    <button
                      className="iconAction view"
                      title="View visitor"
                      type="button"
                    >
                      <FaEye />
                    </button>
                    <button
                      className="iconAction approve"
                      title="Approve visitor"
                      type="button"
                      onClick={() =>
                        updateStatus(
                          visitor._id,
                          "Approved"
                        )
                      }
                    >
                      <FaCheckCircle />
                    </button>
                    <button
                      className="iconAction reject"
                      title="Reject visitor"
                      type="button"
                      onClick={() => updateStatus(visitor._id, "Rejected")}
                    >
                      <FaTimesCircle />
                    </button>
                    <button
                      className="iconAction reject"
                      title="Delete visitor"
                      type="button"
                      onClick={() => deleteVisitor(visitor._id)}
                    >
                      <FaTrash />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const renderDashboard = () => (
    <>
      {dashboardMode && (
        <section className={`dashboardModeBanner ${dashboardMode.tone}`}>
          <div className="modeBannerIcon">
            <DashboardModeIcon />
          </div>
          <div>
            <span>Dashboard Behavior</span>
            <h2>{dashboardMode.title}</h2>
            <p>{dashboardMode.text}</p>
          </div>
          <button
            type="button"
            onClick={() => setActivePage("settings")}
          >
            Configure
          </button>
        </section>
      )}

      <section className="statsGrid">
        {settings.dashboardConfig.widgets.totalVisitors && <StatCard title="Total Visitors" value={stats.total} icon={FaUsers} tone="purple" helper={`10-day cycle: ${cycleLabel}`} />}
        {settings.dashboardConfig.widgets.activeVisitorsInside && settings.dashboardConfig.analytics.occupancyCounter && <StatCard title="Inside Building" value={stats.activeInside} icon={FaIdBadge} tone="blue" helper="Active visitors now" />}
        {settings.dashboardConfig.widgets.todaysVisitors && <StatCard title="Today's Visitors" value={stats.today} icon={FaUserCheck} tone="blue" helper="Current day" />}
        {settings.dashboardConfig.widgets.approvedVisitors && <StatCard title="Approved" value={stats.approved} icon={FaShieldAlt} tone="green" helper="Current cycle" />}
        {settings.dashboardConfig.widgets.pendingApprovals && <StatCard title="Pending" value={stats.waiting} icon={FaClock} tone="orange" helper="Current cycle" />}
        {settings.dashboardConfig.widgets.rejectedVisitors && <StatCard title="Rejected" value={stats.rejected} icon={FaTimesCircle} tone="red" helper="Current cycle" />}
        {settings.dashboardConfig.widgets.overstayedVisitors && <StatCard title="Overstayed" value={stats.overstayed} icon={FaExclamationTriangle} tone="red" helper="Past stay-until time" />}
        {settings.dashboardConfig.widgets.checkedOutVisitors && <StatCard title="Checked Out" value={stats.checkedOut} icon={FaSignOutAlt} tone="green" helper="Completed visits" />}
        {settings.dashboardConfig.widgets.repeatVisitors && settings.dashboardConfig.analytics.repeatVisitorAnalytics && <StatCard title="Repeat Visitors" value={stats.repeatVisitors} icon={FaHistory} tone="blue" helper="Recognized guests" />}
        {settings.dashboardConfig.widgets.averageVisitDuration && settings.dashboardConfig.analytics.averageVisitDuration && <StatCard title="Avg Visit Duration" value={`${stats.averageDuration}m`} icon={FaClock} tone="purple" helper="Completed visits" />}
      </section>

      {renderDashboardAlerts(false)}

      {settings.dashboard.analyticsCharts && (
      <section className="chartsGrid">
        {settings.dashboardConfig.charts.visitorTrends && <ChartCard title="Visitor Trend" meta="Last 7 days" className="wideChart">
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={trendData}>
              <CartesianGrid stroke="#1e293b" vertical={false} />
              <XAxis dataKey="label" stroke="#64748b" />
              <YAxis stroke="#64748b" allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Line
                type="monotone"
                dataKey="visitors"
                stroke="#8b5cf6"
                strokeWidth={3}
                dot={{ fill: "#8b5cf6", r: 4 }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>}

        {settings.dashboardConfig.charts.visitorPurpose && <ChartCard title="Visitors by Purpose">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={purposeData} dataKey="value" innerRadius={58} outerRadius={96}>
                {purposeData.map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>}

        {settings.dashboardConfig.charts.approvalRate && <ChartCard title="Approval Rate">
          <ResponsiveContainer width="100%" height={260}>
            <PieChart>
              <Pie data={approvalRateData} dataKey="value" innerRadius={52} outerRadius={92}>
                {approvalRateData.map((entry, index) => (
                  <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <Tooltip contentStyle={tooltipStyle} />
            </PieChart>
          </ResponsiveContainer>
        </ChartCard>}

        {settings.dashboardConfig.charts.visitDuration && <ChartCard title="Visit Duration">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={visitDurationData}>
              <CartesianGrid stroke="#1e293b" vertical={false} />
              <XAxis dataKey="name" stroke="#64748b" />
              <YAxis stroke="#64748b" allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="minutes" radius={[8, 8, 0, 0]} fill="#14b8a6" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>}

        {settings.dashboardConfig.charts.feedbackRatings && <ChartCard title="Feedback Ratings">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={feedbackRatingData}>
              <CartesianGrid stroke="#1e293b" vertical={false} />
              <XAxis dataKey="name" stroke="#64748b" />
              <YAxis stroke="#64748b" allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="ratings" radius={[8, 8, 0, 0]} fill="#f59e0b" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>}

        {settings.dashboardConfig.analytics.peakVisitorHours && <ChartCard title="Peak Visitor Hours">
          <ResponsiveContainer width="100%" height={260}>
            <BarChart data={peakHourData}>
              <CartesianGrid stroke="#1e293b" vertical={false} />
              <XAxis dataKey="name" stroke="#64748b" />
              <YAxis stroke="#64748b" allowDecimals={false} />
              <Tooltip contentStyle={tooltipStyle} />
              <Bar dataKey="visitors" radius={[8, 8, 0, 0]} fill="#2563eb" />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>}
      </section>
      )}

      <section className="bottomGrid">
        {settings.dashboard.liveActivityFeed && settings.dashboardConfig.sections.liveActivityFeed && <Panel title="Live Activity Feed" action="Open Reports" onAction={() => setActivePage("reports")}>
          <div className="activityFeed">
            {liveActivity.length === 0 && (
              <p className="activityEmpty">No live activity yet</p>
            )}

            {liveActivity.map((item) => (
              <div className="activityItem" key={item.id}>
                <span className={`activityDot ${item.status.replace(/\s/g, "")}`} />
                <div>
                  <strong>{item.name}</strong>
                  <p>{item.helper}</p>
                </div>
                <em>{item.status}</em>
              </div>
            ))}
          </div>
        </Panel>}

        {settings.dashboardConfig.sections.visitorFeedback && <Panel title="Visitor Feedback">
          <div className="activityFeed">
            {feedbackVisitors.length === 0 && (
              <p className="activityEmpty">No feedback submitted yet</p>
            )}
            {feedbackVisitors.map((visitor) => (
              <div className="activityItem" key={`feedback-${visitor._id}`}>
                <span className="activityDot Approved" />
                <div>
                  <strong>{visitor.name || "Visitor"} rated {visitor.checkoutFeedback?.experienceRating || "-"} / 5</strong>
                  <p>{visitor.checkoutFeedback?.suggestions || "No suggestion added"}</p>
                </div>
                <em>{visitor.checkoutFeedback?.meetingSuccessful || "Feedback"}</em>
              </div>
            ))}
          </div>
        </Panel>}

        {settings.dashboardConfig.sections.visitorHistory && settings.enterprise.visitorHistory && <Panel title="Visitor History">
          <div className="activityFeed">
            {visitorHistory.slice(0, 6).map((item) => (
              <div className="activityItem" key={item._id || item.mobile}>
                <span className="activityDot CheckedOut" />
                <div>
                  <strong>{item.name || item.mobile || "Visitor"}</strong>
                  <p>{item.totalVisits} total visits</p>
                </div>
                <em>{item.lastVisitDate ? new Date(item.lastVisitDate).toLocaleDateString() : "-"}</em>
              </div>
            ))}
          </div>
        </Panel>}
      </section>

      {settings.dashboard.aiInsights && (
      <section className="insightGrid">
        <Panel title="AI Insights" action="View All" onAction={() => setActivePage("analytics")}>
          <Insight icon={FaUsers} title="Visitor traffic" text={`${stats.total} visitors recorded. Peak monitoring is active.`} tone="purple" />
          <Insight icon={FaShieldAlt} title="Security alert" text={`${stats.rejected} rejected visitors today. Keep monitoring unusual activity.`} tone="green" />
          <Insight icon={FaChartBar} title="Business trend" text={`${stats.waiting} visitors are waiting for approval right now.`} tone="blue" />
        </Panel>

        <Panel title="Experience Signals">
          <Insight icon={FaBrain} title="Feedback rating" text={`${feedbackStats.averageRating}/5 average visitor experience from ${feedbackStats.total} responses.`} tone="blue" />
          <Insight icon={FaBolt} title="Meeting success" text={`${feedbackStats.successRate}% successful meetings recorded through checkout feedback.`} tone="green" />
          <Insight icon={FaBuilding} title="Occupancy" text={`${stats.activeInside} people are currently inside the building.`} tone="purple" />
        </Panel>
      </section>
      )}
    </>
  );

  const settingGroups = [
    {
      title: "Visitor Settings",
      section: "visitor",
      items: [
        ["approvalRequired", "Visitor Approval Required"],
        ["qrCheckIn", "QR Check-In"],
        ["qrCheckout", "QR Checkout"],
        ["feedbackForm", "Visitor Feedback Form"],
        ["repeatVisitorAutoFill", "Repeat Visitor Auto-Fill"],
      ],
    },
    {
      title: "Notification Settings",
      section: "notifications",
      items: [
        ["smsNotifications", "SMS Notifications"],
        ["approvalReminderSms", "Approval Reminder SMS"],
        ["visitorApprovalSms", "Visitor Approval SMS"],
        ["visitorRejectionSms", "Visitor Rejection SMS"],
        ["emailNotifications", "Email Notifications"],
        ["approvalEmail", "Approval Email"],
      ],
    },
    {
      title: "Dashboard Settings",
      section: "dashboard",
      items: [
        ["aiInsights", "AI Insights"],
        ["liveActivityFeed", "Live Activity Feed"],
        ["occupancyCounter", "Occupancy Counter"],
        ["analyticsCharts", "Analytics Charts"],
        ["visitorHeatmaps", "Visitor Heatmaps"],
      ],
    },
    {
      title: "Identity Uploads",
      section: "formFields",
      items: [
        ["selfieCapture", "Selfie Capture"],
        ["entryTime", "Entry Time Field"],
        ["stayUntilTime", "Meeting Stay Until Field"],
        ["employeeStayUntilTime", "Employee Stay Until Field"],
        ["aadhaarCard", "Aadhaar Card Upload"],
        ["birthCertificate", "Birth Certificate Upload"],
        ["governmentId", "Government ID Upload"],
        ["passport", "Passport Upload"],
      ],
    },
    {
      title: "Advanced Features",
      section: "advanced",
      items: [
        ["preRegistration", "Visitor Pre-Registration"],
        ["qrPassDownload", "QR Pass Download"],
        ["checkoutCountdownTimer", "Checkout Countdown Timer"],
        ["autoCheckoutReminder", "Auto Checkout Reminder"],
        ["emergencyMode", "Emergency Mode"],
        ["employeeDirectory", "Employee Directory"],
        ["receptionInformation", "Reception Information"],
        ["meetingDurationTracking", "Meeting Duration Tracking"],
        ["visitorSatisfactionRatings", "Visitor Satisfaction Ratings"],
      ],
    },
    {
      title: "Cool Automations",
      section: "automations",
      items: [
        ["hostApprovalReminder30Min", "Auto Reminder After 30 Minutes"],
        ["overstayAlert", "Auto Alert For Long Stays"],
        ["welcomeAfterApproval", "Welcome Message After Approval"],
        ["thankYouAfterCheckout", "Thank You After Checkout"],
        ["autoGenerateVisitorPass", "Auto Generate Visitor Pass"],
        ["vipFastTrack", "VIP Fast-Track Mode"],
        ["autoEmployeeAvailability", "Auto Employee Availability"],
        ["autoEntryTime", "Auto-Fill Entry Time"],
        ["employeeAutoCheckout", "Employee Auto Checkout At Stay Until"],
        ["employeeStayUntilAutoFill", "Remember Employee Stay Until Time"],
      ],
    },
    {
      title: "Enterprise Features",
      section: "enterprise",
      items: [
        ["employeeDirectoryPage", "Employee Directory Page"],
        ["visitorHistory", "Visitor History"],
        ["reportGenerator", "Report Generator"],
        ["visitorSearch", "Visitor Search"],
        ["receptionKioskMode", "Reception Kiosk Mode"],
        ["employeeAvailabilityOverview", "Employee Availability Overview"],
        ["visitorTrends", "Visitor Trends"],
        ["repeatVisitorAnalytics", "Repeat Visitor Analytics"],
        ["visitorSatisfactionAnalytics", "Visitor Satisfaction Analytics"],
        ["showEmployeeStatusInForm", "Show Employee Status In Form"],
        ["specialPurposePage", "Special Visitors Page"],
      ],
    },
  ];

  const dashboardConfigGroups = [
    {
      title: "Widgets",
      group: "widgets",
      items: [
        ["totalVisitors", "Total Visitors Card"],
        ["pendingApprovals", "Pending Approvals Card"],
        ["approvedVisitors", "Approved Visitors Card"],
        ["rejectedVisitors", "Rejected Visitors Card"],
        ["activeVisitorsInside", "Active Visitors Inside Card"],
        ["todaysVisitors", "Today's Visitors Card"],
        ["averageVisitDuration", "Average Visit Duration Card"],
      ],
    },
    {
      title: "Charts",
      group: "charts",
      items: [
        ["visitorTrends", "Visitor Trends Chart"],
        ["approvalRate", "Approval Rate Chart"],
        ["visitDuration", "Visit Duration Chart"],
        ["visitorPurpose", "Visitor Purpose Chart"],
        ["feedbackRatings", "Feedback Ratings Chart"],
      ],
    },
    {
      title: "Analytics Settings",
      group: "analytics",
      items: [
        ["occupancyCounter", "Occupancy Counter"],
        ["averageVisitDuration", "Average Visit Duration"],
        ["repeatVisitorAnalytics", "Repeat Visitor Analytics"],
        ["peakVisitorHours", "Peak Visitor Hours"],
      ],
    },
    {
      title: "Alerts",
      group: "alerts",
      items: [
        ["pendingApproval", "Pending Approval Alert"],
        ["overstayVisitor", "Overstay Visitor Alert"],
        ["checkoutReminder", "Checkout Reminder Alert"],
        ["employeePendingApproval", "Employee Dashboard Pending Alert"],
        ["employeeOverstayVisitor", "Employee Dashboard Overstay Alert"],
        ["employeeCheckoutReminder", "Employee Dashboard Checkout Alert"],
      ],
    },
  ];

  const dashboardPresets = [
    {
      id: "executive",
      title: "Executive View",
      description: "Clean leadership summary with totals, approval rate, trends, and visitor experience.",
      icon: FaChartBar,
      theme: "blue",
      autoRefreshSeconds: 60,
      widgets: {
        totalVisitors: true,
        pendingApprovals: true,
        approvedVisitors: true,
        rejectedVisitors: true,
        activeVisitorsInside: true,
        todaysVisitors: true,
        averageVisitDuration: true,
      },
      charts: {
        visitorTrends: true,
        approvalRate: true,
        visitDuration: false,
        visitorPurpose: true,
        feedbackRatings: true,
      },
      analytics: {
        occupancyCounter: true,
        averageVisitDuration: true,
        repeatVisitorAnalytics: true,
        peakVisitorHours: true,
      },
      alerts: {
        pendingApproval: true,
        overstayVisitor: true,
        checkoutReminder: false,
      },
    },
    {
      id: "reception",
      title: "Reception Mode",
      description: "Fast front-desk view focused on today's visitors, inside count, pending approvals, and checkout reminders.",
      icon: FaIdBadge,
      theme: "light",
      autoRefreshSeconds: 30,
      widgets: {
        totalVisitors: false,
        pendingApprovals: true,
        approvedVisitors: true,
        rejectedVisitors: false,
        activeVisitorsInside: true,
        todaysVisitors: true,
        averageVisitDuration: false,
      },
      charts: {
        visitorTrends: true,
        approvalRate: true,
        visitDuration: false,
        visitorPurpose: true,
        feedbackRatings: false,
      },
      analytics: {
        occupancyCounter: true,
        averageVisitDuration: false,
        repeatVisitorAnalytics: false,
        peakVisitorHours: true,
      },
      alerts: {
        pendingApproval: true,
        overstayVisitor: true,
        checkoutReminder: true,
      },
    },
    {
      id: "security",
      title: "Security Command",
      description: "High-alert layout for active visitors, overstays, rejected entries, and urgent approval response.",
      icon: FaShieldAlt,
      theme: "light",
      autoRefreshSeconds: 30,
      widgets: {
        totalVisitors: false,
        pendingApprovals: true,
        approvedVisitors: false,
        rejectedVisitors: true,
        activeVisitorsInside: true,
        todaysVisitors: true,
        overstayedVisitors: true,
        checkedOutVisitors: true,
        repeatVisitors: false,
        averageVisitDuration: false,
      },
      charts: {
        visitorTrends: false,
        approvalRate: true,
        visitDuration: true,
        visitorPurpose: false,
        feedbackRatings: false,
      },
      analytics: {
        occupancyCounter: true,
        averageVisitDuration: false,
        repeatVisitorAnalytics: false,
        peakVisitorHours: true,
      },
      alerts: {
        pendingApproval: true,
        overstayVisitor: true,
        checkoutReminder: true,
      },
    },
    {
      id: "analytics",
      title: "Analytics Lab",
      description: "Insight-heavy setup for trends, visit duration, feedback, repeat visitors, and peak hours.",
      icon: FaBrain,
      theme: "green",
      autoRefreshSeconds: 300,
      widgets: {
        totalVisitors: true,
        pendingApprovals: true,
        approvedVisitors: true,
        rejectedVisitors: true,
        activeVisitorsInside: true,
        todaysVisitors: true,
        averageVisitDuration: true,
      },
      charts: {
        visitorTrends: true,
        approvalRate: true,
        visitDuration: true,
        visitorPurpose: true,
        feedbackRatings: true,
      },
      analytics: {
        occupancyCounter: true,
        averageVisitDuration: true,
        repeatVisitorAnalytics: true,
        peakVisitorHours: true,
      },
      alerts: {
        pendingApproval: false,
        overstayVisitor: true,
        checkoutReminder: false,
      },
    },
  ];

  const purposeFormSections = [
    ["meeting", "Meeting"],
    ["delivery", "Delivery"],
    ["employee", "I Work Here"],
    ["vendor", "Vendor / Service"],
  ];

  const applyDashboardPreset = (preset) => {
    setSettings((current) => ({
      ...current,
      branding: {
        ...current.branding,
        mode: "light",
      },
      dashboardConfig: {
        ...current.dashboardConfig,
        autoRefreshSeconds: preset.autoRefreshSeconds,
        theme: preset.theme,
        activePreset: preset.id,
        widgets: {
          ...current.dashboardConfig.widgets,
          ...preset.widgets,
        },
        charts: {
          ...current.dashboardConfig.charts,
          ...preset.charts,
        },
        analytics: {
          ...current.dashboardConfig.analytics,
          ...preset.analytics,
        },
        alerts: {
          ...current.dashboardConfig.alerts,
          ...preset.alerts,
        },
      },
    }));
    setTheme(preset.theme);
  };

  const renderDashboardConfigPanel = () => (
    <Panel title="Dashboard Configuration">
      <div className="dashboardConfigBoard">
        <div className="dashboardConfigHeader">
          <div>
            <span>LIVE DASHBOARD BUILDER</span>
            <h3>Control the cards, charts, alerts, theme, and refresh timing.</h3>
          </div>
          <div className="configMiniMetric">
            <strong>{settings.dashboardConfig.autoRefreshSeconds}s</strong>
            <small>Auto refresh</small>
          </div>
        </div>

        <div className="configControlGrid">
          <label className="configSelectTile">
            Refresh Every
            <select
              value={settings.dashboardConfig.autoRefreshSeconds}
              onChange={(event) =>
                updateDashboardConfigValue(
                  "autoRefreshSeconds",
                  Number(event.target.value)
                )
              }
            >
              <option value={30}>30 sec</option>
              <option value={60}>1 min</option>
              <option value={300}>5 min</option>
              <option value={600}>10 min</option>
            </select>
          </label>

          <div className="configSelectTile">
            <span>Dashboard Theme</span>
            <div className="themeSegment">
              {["light", "dark", "blue", "green"].map((item) => (
                <button
                  key={item}
                  className={settings.dashboardConfig.theme === item ? "active" : ""}
                  type="button"
                  onClick={() => {
                    updateDashboardConfigValue("theme", item);
                    updateDashboardConfigValue("activePreset", "custom");
                    updateSetting("branding", "mode", item === "dark" ? "dark" : "light");
                    setTheme(item);
                  }}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="dashboardConfigSections">
          {dashboardConfigGroups.map((group) => (
            <div className="configCluster" key={group.title}>
              <h4>{group.title}</h4>
              <div className="toggleList compactToggleList">
                {group.items.map(([key, label]) => (
                  <label className="configToggle" key={`${group.group}-${key}`}>
                    <span>{label}</span>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.dashboardConfig[group.group]?.[key])}
                      onChange={(event) =>
                        updateDashboardConfig(group.group, key, event.target.checked)
                      }
                    />
                    <i />
                  </label>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="configCluster dashboardPresetCluster">
          <div className="presetIntro">
            <div>
              <span>SMART LAYOUT PRESETS</span>
              <h4>Choose how the dashboard should behave</h4>
            </div>
            <small>Click a mode, review the preview, then save settings.</small>
          </div>

          <div className="dashboardPresetGrid">
            {dashboardPresets.map((preset) => {
              const Icon = preset.icon;
              const isActive =
                settings.dashboardConfig.activePreset === preset.id;

              return (
                <button
                  className={`dashboardPresetCard ${isActive ? "active" : ""}`}
                  key={preset.id}
                  type="button"
                  onClick={() => applyDashboardPreset(preset)}
                >
                  <span className="presetIcon">
                    <Icon />
                  </span>
                  <strong>{preset.title}</strong>
                  <p>{preset.description}</p>
                  <div className="presetBars" aria-hidden="true">
                    <i style={{ height: preset.id === "security" ? "86%" : "64%" }} />
                    <i style={{ height: preset.id === "analytics" ? "92%" : "54%" }} />
                    <i style={{ height: preset.id === "reception" ? "78%" : "46%" }} />
                    <i style={{ height: preset.id === "executive" ? "88%" : "58%" }} />
                  </div>
                  <em>{preset.autoRefreshSeconds < 60 ? `${preset.autoRefreshSeconds}s refresh` : `${preset.autoRefreshSeconds / 60}m refresh`}</em>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </Panel>
  );

  const renderPurposeFormCustomization = () => (
    <Panel title="Purpose Form Customization">
      <div className="purposeConfigGrid">
        {purposeFormSections.map(([purpose, label]) => {
          const formConfig =
            settings.purposeForms[purpose];

          return (
            <div className="purposeConfigCard" key={purpose}>
              <div>
                <span>{label}</span>
                <h4>{formConfig.title}</h4>
              </div>

              <div className="configForm">
                {Object.entries(formConfig.questions).map(([key, value]) => (
                  <label key={`${purpose}-${key}`}>
                    {key}
                    <input
                      type="text"
                      value={value}
                      onChange={(event) =>
                        updatePurposeQuestionLabel(
                          purpose,
                          key,
                          event.target.value
                        )
                      }
                    />
                  </label>
                ))}

                {(formConfig.customQuestions || []).map((question) => (
                  <div className="customQuestionPill" key={question}>
                    <span>{question}</span>
                    <button
                      type="button"
                      onClick={() =>
                        removePurposeQuestion(purpose, question)
                      }
                    >
                      Remove
                    </button>
                  </div>
                ))}

                <label>
                  Add this question
                  <div className="addQuestionRow">
                    <input
                      type="text"
                      placeholder={`Add question for ${label}`}
                      value={newPurposeQuestion[purpose] || ""}
                      onChange={(event) =>
                        setNewPurposeQuestion((current) => ({
                          ...current,
                          [purpose]: event.target.value,
                        }))
                      }
                    />
                    <button
                      type="button"
                      onClick={() => addPurposeQuestion(purpose)}
                    >
                      Add
                    </button>
                  </div>
                </label>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );

  const renderSettingsPage = () => (
    <div className="configPage">
      <section className="configHero">
        <div>
          <span>CONTROL CENTER</span>
          <h2>System Configuration</h2>
          <p>
            Customize approvals, QR, forms, notifications, branding, dashboard intelligence,
            and automations without touching code.
          </p>
          <small>Last dashboard sync: {lastUpdated || "waiting for live data"}</small>
        </div>
        <button
          type="button"
          onClick={saveSettings}
          disabled={savingSettings}
        >
          <FaSyncAlt className={savingSettings ? "spinning" : ""} />
          {savingSettings ? "Saving..." : "Save Settings"}
        </button>
      </section>

      {settings.advanced.emergencyMode && (
        <section className="configAlert">
          <FaExclamationTriangle />
          Emergency Mode is ON. New visitor flows should be handled by reception/security.
        </section>
      )}

      <section className="configGrid">
        {renderDashboardConfigPanel()}

        {renderPurposeFormCustomization()}

        {settingGroups.map((group) => (
          <Panel key={group.title} title={group.title}>
            <div className="toggleList">
              {group.items.map(([key, label]) => (
                <label className="configToggle" key={key}>
                  <span>{label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(settings[group.section]?.[key])}
                    onChange={(event) =>
                      updateSetting(group.section, key, event.target.checked)
                    }
                  />
                  <i />
                </label>
              ))}
            </div>
          </Panel>
        ))}

        <Panel title="Branding & Appearance">
          <div className="configForm">
            <label>
              Upload Company Logo / Logo URL
              <input
                type="text"
                value={settings.branding.companyLogo}
                onChange={(event) =>
                  updateSetting("branding", "companyLogo", event.target.value)
                }
              />
            </label>
            <label>
              Company Name
              <input
                type="text"
                value={settings.branding.companyName}
                onChange={(event) =>
                  updateSetting("branding", "companyName", event.target.value)
                }
              />
            </label>
            <label>
              Welcome Message
              <input
                type="text"
                value={settings.branding.welcomeMessage}
                onChange={(event) =>
                  updateSetting("branding", "welcomeMessage", event.target.value)
                }
              />
            </label>
            <label>
              Theme Color
              <input
                type="color"
                value={settings.branding.themeColor}
                onChange={(event) =>
                  updateSetting("branding", "themeColor", event.target.value)
                }
              />
            </label>
            <label>
              Light/Dark Mode
              <select
                value={settings.branding.mode}
                onChange={(event) =>
                  updateSetting("branding", "mode", event.target.value)
                }
              >
                <option value="light">Light</option>
                <option value="dark">Dark</option>
              </select>
            </label>
            <label>
              Custom Login Background
              <input
                type="text"
                value={settings.branding.loginBackground}
                onChange={(event) =>
                  updateSetting("branding", "loginBackground", event.target.value)
                }
                placeholder="Image URL or CSS color"
              />
            </label>
          </div>
        </Panel>

        <Panel title="Company Workspace Security">
          <form className="configForm" onSubmit={saveSecurityPasswords}>
            <label>
              Workspace
              <input
                type="text"
                value={
                  companyProfile?.companyName ||
                  settings.branding.companyName ||
                  "DG Pass Workspace"
                }
                readOnly
              />
            </label>
            <label>
              Workspace ID
              <input
                type="text"
                value={companyProfile?.companyId || "legacy"}
                readOnly
              />
            </label>
            <label>
              Company Login Password
              <span className="fieldHint">Present login password is saved securely and hidden.</span>
              <input
                type="password"
                placeholder="New company login password"
                value={securityForm.loginPassword}
                onChange={(event) =>
                  setSecurityForm({
                    ...securityForm,
                    loginPassword: event.target.value,
                  })
                }
              />
            </label>
            <label>
              Admin Dashboard Password
              <span className="fieldHint">
                {companyProfile?.hasAdminDashboardPassword
                  ? "Admin dashboard password is set."
                  : "Not set yet. Leave dashboard password blank until you create one."}
              </span>
              <input
                type="password"
                placeholder="New admin dashboard password"
                value={securityForm.adminPassword}
                onChange={(event) =>
                  setSecurityForm({
                    ...securityForm,
                    adminPassword: event.target.value,
                  })
                }
              />
            </label>
            <label>
              Employee Dashboard Password
              <span className="fieldHint">
                {companyProfile?.hasEmployeeDashboardPassword
                  ? "Employee dashboard password is set."
                  : "Not set yet. Employees can login with a blank password until you create one."}
              </span>
              <input
                type="password"
                placeholder="New employee dashboard password"
                value={securityForm.employeePassword}
                onChange={(event) =>
                  setSecurityForm({
                    ...securityForm,
                    employeePassword: event.target.value,
                  })
                }
              />
            </label>
            <button type="submit" className="primaryActionButton">
              <FaLock />
              Update Passwords
            </button>
          </form>
        </Panel>

        <Panel title="Status Message Customization">
          <div className="configForm">
            {[
              ["pending", "Pending Message"],
              ["approved", "Approved Message"],
              ["rejected", "Rejected Message"],
            ].map(([key, label]) => (
              <label key={key}>
                {label}
                <textarea
                  value={settings.statusMessages[key]}
                  onChange={(event) =>
                    updateSetting("statusMessages", key, event.target.value)
                  }
                />
              </label>
            ))}
          </div>
        </Panel>

        <Panel title="Smart Preview">
          <div className="configPreview" style={{ borderColor: settings.branding.themeColor }}>
            <img src={settings.branding.companyLogo || "/logo192.png"} alt="Company logo preview" />
            <h3>{settings.branding.companyName}</h3>
            <p>{settings.branding.welcomeMessage}</p>
            <span>{settings.automations.vipFastTrack ? "VIP Fast-Track enabled" : "Standard visitor flow"}</span>
          </div>
        </Panel>
      </section>
    </div>
  );

  const renderPage = () => {
    if (isEmployee && activePage !== "early-access") {
      return null;
    }

    if (activePage === "dashboard") {
      return renderDashboard();
    }

    if (activePage === "analytics") {
      return (
        <>
          <section className="analyticsSummaryGrid">
            <ReportCard title="Visitor Approval Rate" value={`${stats.total ? Math.round((stats.approved / stats.total) * 100) : 0}%`} />
            <ReportCard title="Employee Coverage" value={employees.length} />
            <ReportCard title="Pending Load" value={stats.waiting} />
            <ReportCard title="Rejected Ratio" value={`${stats.total ? Math.round((stats.rejected / stats.total) * 100) : 0}%`} />
          </section>

          <section className="analyticsGrid">
            <ChartCard title="Visitor Type Analysis" className="wideChart">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={roleAnalysisData}>
                  <CartesianGrid stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" />
                  <YAxis stroke="#64748b" allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="visitors" fill="#7c3aed" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="approved" fill="#22c55e" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="rejected" fill="#ef4444" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            <ChartCard title="Employee Performance Analysis" className="wideChart">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={employeePerformanceData}>
                  <CartesianGrid stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" />
                  <YAxis stroke="#64748b" allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="total" fill="#0ea5e9" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="approved" fill="#22c55e" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="pending" fill="#f59e0b" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="rejected" fill="#ef4444" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {settings.enterprise.employeeAvailabilityOverview && (
            <ChartCard title="Employee Availability Overview">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={availabilityData} dataKey="value" innerRadius={64} outerRadius={104}>
                    {availabilityData.map((entry, index) => (
                      <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
            )}

            {settings.enterprise.repeatVisitorAnalytics && (
            <ChartCard title="Repeat Visitor Analytics">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={repeatVisitorData} dataKey="value" innerRadius={70} outerRadius={112}>
                    {repeatVisitorData.map((entry, index) => (
                      <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
            )}

            {settings.enterprise.visitorTrends && (
            <ChartCard title="Seven Day Visitor Trend">
              <ResponsiveContainer width="100%" height={300}>
                <LineChart data={trendData}>
                  <CartesianGrid stroke="#1e293b" vertical={false} />
                  <XAxis dataKey="label" stroke="#64748b" />
                  <YAxis stroke="#64748b" allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="visitors" stroke="#8b5cf6" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
            )}

            <ChartCard title="Purpose Mix">
              <ResponsiveContainer width="100%" height={300}>
                <PieChart>
                  <Pie data={purposeData} dataKey="value" innerRadius={70} outerRadius={112}>
                    {purposeData.map((entry, index) => (
                      <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={tooltipStyle} />
                </PieChart>
              </ResponsiveContainer>
            </ChartCard>
          </section>
        </>
      );
    }

    if (activePage === "approvals") {
      return (
        <div className="approvalPage">
          <Panel title="Meeting Visitor Approvals" action={`${meetingVisitors.length} records`}>
            <div className="approvalToolbar">
              <button type="button" onClick={clearAllApprovals}>
                <FaTrash />
                Clear All Approvals
              </button>
            </div>
            {renderVisitorTable(meetingVisitors)}
          </Panel>
        </div>
      );
    }

    if (activePage === "special-visitors" && settings.enterprise.specialPurposePage) {
      const deliveryVisitors =
        specialPurposeVisitors.filter((visitor) => visitor.visitorType === "delivery");
      const employeeVisitors =
        specialPurposeVisitors.filter((visitor) => visitor.visitorType === "employee");
      const serviceVisitors =
        specialPurposeVisitors.filter((visitor) => visitor.visitorType === "vendor");

      return (
        <div className="approvalPage">
          <section className="analyticsSummaryGrid">
            <ReportCard title="Delivery Visitors" value={deliveryVisitors.length} />
            <ReportCard title="Employee Entries" value={employeeVisitors.length} />
            <ReportCard title="Service Visits" value={serviceVisitors.length} />
            <ReportCard title="Special Total" value={specialPurposeVisitors.length} />
          </section>

          <Panel title="Delivery Visitors" action={`${deliveryVisitors.length} records`}>
            {renderVisitorTable(deliveryVisitors)}
          </Panel>

          <Panel title="I Work Here Entries" action={`${employeeVisitors.length} records`}>
            {renderVisitorTable(employeeVisitors)}
          </Panel>

          <Panel title="Vendor / Service Visitors" action={`${serviceVisitors.length} records`}>
            {renderVisitorTable(serviceVisitors)}
          </Panel>
        </div>
      );
    }


    if (activePage === "early-access") {
      return (
        <div className="earlyAccessPage">
          {isEmployee && (
            <>
              <section className="statsGrid employeeAlertStats">
                <StatCard title="Pending Approval" value={stats.waiting} icon={FaClock} tone="orange" helper="Waiting for host response" />
                <StatCard title="Overstayed" value={stats.overstayed} icon={FaExclamationTriangle} tone="red" helper="Past stay-until time" />
                <StatCard title="Need Checkout" value={stats.activeInside} icon={FaSignOutAlt} tone="blue" helper="Currently inside" />
              </section>
              {renderDashboardAlerts(true)}
            </>
          )}

          <section className="analyticsSummaryGrid">
            <ReportCard title="Scheduled Passes" value={earlyAccessStats.scheduled} />
            <ReportCard title="Checked In" value={earlyAccessStats.checkedIn} />
            <ReportCard title="Cancelled" value={earlyAccessStats.cancelled} />
            <ReportCard title="Expired" value={earlyAccessStats.expired} />
          </section>

          <Panel title="Create Early Access Pass" action="SMS invite + QR">
            <form className="earlyAccessForm" onSubmit={createEarlyAccessPass}>
              <input
                type="text"
                placeholder="Visitor name"
                required
                value={earlyAccessForm.name}
                onChange={(event) =>
                  setEarlyAccessForm({
                    ...earlyAccessForm,
                    name: event.target.value,
                  })
                }
              />
              <input
                type="tel"
                placeholder="Visitor mobile"
                required
                value={earlyAccessForm.mobile}
                onChange={(event) =>
                  setEarlyAccessForm({
                    ...earlyAccessForm,
                    mobile: event.target.value,
                  })
                }
              />
              <input
                type="email"
                placeholder="Visitor email"
                required
                value={earlyAccessForm.email}
                onChange={(event) =>
                  setEarlyAccessForm({
                    ...earlyAccessForm,
                    email: event.target.value,
                  })
                }
              />
              <input
                type="text"
                placeholder="Company"
                value={earlyAccessForm.company}
                onChange={(event) =>
                  setEarlyAccessForm({
                    ...earlyAccessForm,
                    company: event.target.value,
                  })
                }
              />
              <input
                type="text"
                placeholder="Purpose"
                required
                value={earlyAccessForm.purpose}
                onChange={(event) =>
                  setEarlyAccessForm({
                    ...earlyAccessForm,
                    purpose: event.target.value,
                  })
                }
              />
              <select
                required
                value={earlyAccessForm.meetPerson}
                onChange={(event) =>
                  setEarlyAccessForm({
                    ...earlyAccessForm,
                    meetPerson: event.target.value,
                  })
                }
              >
                <option value="">Select host</option>
                {employees.map((employee) => (
                  <option key={employee._id || employee.key} value={employee.key}>
                    {employee.name}
                  </option>
                ))}
              </select>
              <label className="earlyDateField">
                <span>Starting date</span>
                <input
                  type="date"
                  required
                  value={earlyAccessForm.startDate}
                  onChange={(event) =>
                    setEarlyAccessForm({
                      ...earlyAccessForm,
                      startDate: event.target.value,
                    })
                  }
                />
              </label>
              <label className="earlyDateField">
                <span>Expiring date</span>
                <input
                  type="date"
                  required
                  value={earlyAccessForm.expiryDate}
                  onChange={(event) =>
                    setEarlyAccessForm({
                      ...earlyAccessForm,
                      expiryDate: event.target.value,
                    })
                  }
                />
              </label>
              <input
                type="time"
                required
                value={earlyAccessForm.visitTime}
                onChange={(event) =>
                  setEarlyAccessForm({
                    ...earlyAccessForm,
                    visitTime: event.target.value,
                  })
                }
              />
              <input
                className="wideInput"
                type="text"
                placeholder="Arrival instructions"
                value={earlyAccessForm.instructions}
                onChange={(event) =>
                  setEarlyAccessForm({
                    ...earlyAccessForm,
                    instructions: event.target.value,
                  })
                }
              />
              <button type="submit">
                <FaPaperPlane />
                Send Pass
              </button>
            </form>
          </Panel>

          <div className="earlyPassGrid">
            {earlyPasses.length === 0 && (
              <div className="emptyPassState">
                <FaQrcode />
                <p>No early access passes yet</p>
              </div>
            )}

            {earlyPasses.map((pass) => (
              <div className="earlyPassCard" key={pass._id}>
                <div className="earlyPassTop">
                  <div>
                    <span className={`earlyStatus ${pass.status.replace(/\s/g, "")}`}>
                      {pass.status}
                    </span>
                    <h3>{pass.name}</h3>
                    <p>{pass.company || "No company"}</p>
                  </div>
                  <img
                    src={getQrUrl(pass.qrPayload || pass.passUrl)}
                    alt={`${pass.name} QR code`}
                  />
                </div>

                <div className="passMetaGrid">
                  <span>Pass</span>
                  <strong>{pass.passCode}</strong>
                  <span>Host</span>
                  <strong>{pass.hostName || getEmployeeName(pass.meetPerson)}</strong>
                  <span>Start</span>
                  <strong>{pass.startDate || pass.visitDate} {pass.visitTime}</strong>
                  <span>Expires</span>
                  <strong>{pass.expiryDate || "Not set"}</strong>
                  <span>Status</span>
                  <strong>{pass.status}</strong>
                  <span>SMS</span>
                  <strong>{pass.smsStatus?.sent ? "Sent" : pass.smsStatus?.reason || "Not sent"}</strong>
                  <span>Email</span>
                  <strong>
                    {pass.emailStatus?.sent
                      ? "Sent"
                      : pass.emailStatus?.reason ||
                        (pass.email
                          ? "Not sent"
                          : "No email saved")}
                  </strong>
                </div>

                <p className="passInstructions">
                  {pass.instructions || "No extra instructions"}
                </p>

                <div className="passActions">
                  <select
                    value={pass.status}
                    onChange={(event) =>
                      updateEarlyAccessStatus(
                        pass._id,
                        event.target.value
                      )
                    }
                  >
                    <option value="Scheduled">Scheduled</option>
                    <option value="Checked In">Checked In</option>
                    <option value="Cancelled">Cancelled</option>
                    <option value="Expired">Expired</option>
                  </select>
                  <a href={pass.passUrl} target="_blank" rel="noreferrer">
                    Open Pass
                  </a>
                  <button
                    type="button"
                    onClick={() => resendEarlyAccessInvite(pass._id)}
                  >
                    Resend Invite
                  </button>
                  <button
                    className="dangerPassBtn"
                    type="button"
                    onClick={() => deleteEarlyAccessPass(pass._id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (activePage === "employees") {
      return (
        <div className="employeeManager">
          <Panel title="Add Employee">
            <AddEmployee
              value={employeeForm}
              onChange={setEmployeeForm}
              onSubmit={addEmployee}
            />
          </Panel>

          <div className="employeeGrid">
            {employeeStats.map((employee) => (
              <div className="employeeCard" key={employee._id || employee.key}>
                <div className="employeeCardTop">
                  <div className="employeeIcon">
                    <FaUserTie />
                  </div>
                  <button
                    className="deleteEmployeeBtn"
                    type="button"
                    title="Remove employee"
                    onClick={() => removeEmployee(employee._id)}
                  >
                    <FaTrash />
                  </button>
                </div>
                <h3>{employee.name}</h3>
                <p>{employee.phone || "Phone not configured"}</p>
                <p>{employee.email || "Email not configured"}</p>
                <p>{employee.department || "No department"} · {employee.designation || "No designation"}</p>
                <p>Usual stay until: {employee.usualStayUntilTime || "Not learned yet"}</p>
                <select
                  className="availabilitySelect"
                  value={employee.availability || "Available"}
                  onChange={(event) =>
                    updateEmployeeAvailability(employee, event.target.value)
                  }
                >
                  <option value="Available">Available</option>
                  <option value="Busy">Busy</option>
                  <option value="In Meeting">In Meeting</option>
                  <option value="Out of Office">Out of Office</option>
                </select>
                <p>{employee.visitors} total visits</p>
                <span>{employee.approved} approved</span>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (activePage === "directory" && settings.enterprise.employeeDirectoryPage) {
      return (
        <div className="directoryPage">
          <section className="analyticsSummaryGrid">
            <ReportCard title="Employees" value={employees.length} />
            <ReportCard title="Available" value={availabilityData.find((item) => item.name === "Available")?.value || 0} />
            <ReportCard title="Busy / Meeting" value={(availabilityData.find((item) => item.name === "Busy")?.value || 0) + (availabilityData.find((item) => item.name === "In Meeting")?.value || 0)} />
            <ReportCard title="Out of Office" value={availabilityData.find((item) => item.name === "Out of Office")?.value || 0} />
          </section>

          <div className="directoryGrid">
            {employees.map((employee) => (
              <div className="directoryCard" key={employee._id || employee.key}>
                <div className="employeeIcon">
                  <FaUserTie />
                </div>
                <div>
                  <h3>{employee.name}</h3>
                  <p>{employee.designation || "Team member"}</p>
                  <span>{employee.department || "General"}</span>
                </div>
                <strong className={`availabilityBadge ${employee.availability?.replace(/\s/g, "")}`}>
                  {employee.availability || "Available"}
                </strong>
                <small>{employee.phone || "No phone"}</small>
                <small>{employee.email || "No email"}</small>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (activePage === "reports") {
      return (
        <div className="reportsPage">
          <section className="reportHero">
            <div>
              <span>EXECUTIVE REPORT</span>
              <h2>Visitor Operations Summary</h2>
              <p>
                Real-time overview of arrivals, approvals, checkout performance,
                feedback quality, and security attention points.
              </p>
            </div>
            <button type="button" onClick={refreshAll}>
              <FaSyncAlt />
              Sync Report
            </button>
          </section>

          <section className="reportActions">
            <select
              value={reportRange}
              onChange={(event) => setReportRange(event.target.value)}
            >
              <option value="daily">Daily Report</option>
              <option value="weekly">Weekly Report</option>
              <option value="monthly">Monthly Report</option>
            </select>
            <button type="button" onClick={() => exportReport("pdf")}>
              <FaDownload />
              Export PDF
            </button>
            <button type="button" onClick={() => exportReport("excel")}>
              <FaTable />
              Export Excel
            </button>
          </section>

          <section className="reportGrid">
            <ReportCard title="Total Visitors" value={stats.total} />
            <ReportCard title="Inside Now" value={stats.activeInside} />
            <ReportCard title="Checked Out" value={stats.checkedOut} />
            <ReportCard title="Average Duration" value={`${stats.averageDuration} min`} />
            <ReportCard title="Feedback Rating" value={`${feedbackStats.averageRating}/5`} />
            <ReportCard title="Meeting Success" value={`${feedbackStats.successRate}%`} />
            <ReportCard title="Overstay Alerts" value={stats.overstayed} />
            <ReportCard title="Approval Rate" value={`${stats.total ? Math.round((stats.approved / stats.total) * 100) : 0}%`} />
            <ReportCard title="Repeat Visitors" value={stats.repeatVisitors} />
          </section>

          <section className="analyticsGrid">
            {settings.enterprise.visitorTrends && (
            <ChartCard title="Visitor Trend" className="wideChart">
              <ResponsiveContainer width="100%" height={320}>
                <LineChart data={trendData}>
                  <CartesianGrid stroke="#dbeafe" vertical={false} />
                  <XAxis dataKey="label" stroke="#64748b" />
                  <YAxis stroke="#64748b" allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Line type="monotone" dataKey="visitors" stroke="#2563eb" strokeWidth={3} />
                </LineChart>
              </ResponsiveContainer>
            </ChartCard>
            )}

            <ChartCard title="Host Coverage">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={employeePerformanceData}>
                  <CartesianGrid stroke="#dbeafe" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" />
                  <YAxis stroke="#64748b" allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="total" fill="#2563eb" radius={[8, 8, 0, 0]} />
                  <Bar dataKey="approved" fill="#14b8a6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>

            {settings.enterprise.visitorSatisfactionAnalytics && (
            <ChartCard title="Visitor Satisfaction Analytics">
              <ResponsiveContainer width="100%" height={320}>
                <BarChart data={[
                  { name: "Rating", value: Number(feedbackStats.averageRating) || 0 },
                  { name: "Success %", value: feedbackStats.successRate || 0 },
                ]}>
                  <CartesianGrid stroke="#dbeafe" vertical={false} />
                  <XAxis dataKey="name" stroke="#64748b" />
                  <YAxis stroke="#64748b" allowDecimals={false} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" fill="#14b8a6" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </ChartCard>
            )}
          </section>

          {settings.enterprise.visitorHistory && (
          <Panel title="Visitor History" action={`${visitorHistory.length} unique visitors`}>
            <div className="historyGrid">
              {visitorHistory.slice(0, 12).map((item) => (
                <div className="historyCard" key={item.key}>
                  <strong>{item.name}</strong>
                  <span>{item.company || item.phone || "No company"}</span>
                  <small>{item.totalVisits} visits · Last {item.lastVisitDate ? new Date(item.lastVisitDate).toLocaleDateString() : "-"}</small>
                </div>
              ))}
            </div>
          </Panel>
          )}
        </div>
      );
    }

    return renderSettingsPage();
  };

  const dashboardTheme =
    settings.dashboardConfig.theme || theme || "light";
  const isLightShell =
    dashboardTheme !== "dark";

  return (
    <div className={`adminShell ${isLightShell ? "lightMode" : ""} dashboardTheme-${dashboardTheme}`}>
      <aside className="sidebar">
        <div className="brandBlock">
          <div className="brandIcon">
            <img src="/logo192.png" alt="Visitor Management System logo" />
          </div>
          <div>
            <h2>Visitor Management</h2>
            <p>Enterprise System</p>
          </div>
        </div>

        <nav className="sideNav">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={activePage === item.id ? "active" : ""}
                type="button"
                onClick={() => setActivePage(item.id)}
              >
                <Icon />
                {item.label}
              </button>
            );
          })}

          <button type="button" onClick={logout}>
            <FaSignOutAlt />
            Logout
          </button>

          {onBackToForm && (
            <button type="button" onClick={onBackToForm}>
              <FaUserCheck />
              Visitor Form
            </button>
          )}
        </nav>
      </aside>

      <main className="adminMain">
        <header className="topbar">
          <button className="menuBtn" type="button">
            <FaBars />
          </button>

          {settings.enterprise.visitorSearch && (
          <div className="globalSearch">
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search visitors, employees..."
            />
            <FaSearch />
          </div>
          )}

          <div className="topActions">
            <button
              type="button"
              title="Theme"
              onClick={() => {
                const nextTheme =
                  dashboardTheme === "dark"
                    ? "light"
                    : "dark";

                setTheme(nextTheme);
                updateDashboardConfigValue("theme", nextTheme);
                updateSetting("branding", "mode", nextTheme);
              }}
            >
              <FaMoon />
            </button>
            <button type="button" title="Notifications">
              <FaBell />
              {(stats.overstayed || stats.waiting) > 0 && (
                <span>{stats.overstayed || stats.waiting}</span>
              )}
            </button>
            <button type="button" title="Fullscreen">
              <FaExpand />
            </button>
          </div>
        </header>

        <div className="pageHeader">
          <div>
            <h1>{activeNavItem?.label || "Early Access"}</h1>
            <p>
              {isEmployee
                ? "Create and manage visitor early access passes."
                : "Welcome back. Here is what is happening today."}
            </p>
          </div>

          <div className="datePill">
            <FaCalendarAlt />
            {new Date().toLocaleDateString("en-GB", {
              day: "2-digit",
              month: "short",
              year: "numeric",
            })}
          </div>

          <div className={`livePill ${liveStatus}`}>
            <span />
            {liveStatus === "live"
              ? "Live"
              : liveStatus === "reconnecting"
                ? "Reconnecting"
                : "Connecting"}
          </div>

          <button className="refreshBtn" type="button" onClick={refreshAll}>
            <FaSyncAlt className={loading ? "spinning" : ""} />
            Refresh
          </button>
        </div>

        {renderPage()}
      </main>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, tone, helper }) {
  return (
    <div className={`metricCard ${tone}`}>
      <div className="metricIcon">
        <Icon />
      </div>
      <div>
        <p>{title}</p>
        <h2>{value}</h2>
        <span>{helper}</span>
      </div>
    </div>
  );
}

function ChartCard({ title, meta, className = "", children }) {
  return (
    <div className={`chartPanel ${className}`}>
      <div className="panelHeader">
        <h3>{title}</h3>
        {meta && <span>{meta}</span>}
      </div>
      {children}
    </div>
  );
}

function Panel({ title, action, onAction, children }) {
  return (
    <section className="contentPanel">
      <div className="panelHeader">
        <h3>{title}</h3>
        {action && (
          <button type="button" onClick={onAction}>
            {action}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Insight({ icon: Icon, title, text, tone }) {
  return (
    <div className={`insightCard ${tone}`}>
      <div className="insightIcon">
        <Icon />
      </div>
      <div>
        <h4>{title}</h4>
        <p>{text}</p>
      </div>
    </div>
  );
}

function ReportCard({ title, value }) {
  return (
    <div className="reportCard">
      <p>{title}</p>
      <h2>{value}</h2>
    </div>
  );
}

const tooltipStyle = {
  background: "#0f172a",
  border: "1px solid rgba(148, 163, 184, 0.25)",
  borderRadius: "10px",
  color: "#fff",
};

export default Dashboard;
