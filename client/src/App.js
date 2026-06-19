import { useCallback, useEffect, useState } from "react";

import { motion } from "framer-motion";

import { QRCodeSVG } from "qrcode.react";

import Dashboard from "./Dashboard";

import "./index.css";

import {
  API,
  getJson,
} from "./api";

import {
  FaUser,
  FaPhone,
  FaEnvelope,
  FaBuilding,
  FaUsers,
  FaClock,
  FaCheckCircle,
  FaTimesCircle,
  FaHourglassHalf,
  FaTruck,
  FaIdCard,
  FaCamera,
  FaFileAlt,
  FaLock,
} from "react-icons/fa";

const TOKEN_KEY = "smartVisitorAdminToken";
const WORKSPACE_TOKEN_KEY = "smartVisitorCompanyToken";
const ROLE_KEY = "smartVisitorDashboardRole";
const COMPANY_KEY = "smartVisitorCompanyProfile";

const getWorkspaceHeaders = () => {
  const publicCompanyId =
    new URLSearchParams(window.location.search).get("companyId") || "";
  const token =
    localStorage.getItem(WORKSPACE_TOKEN_KEY) ||
    localStorage.getItem(TOKEN_KEY) ||
    "";

  if (publicCompanyId) {
    return {
      "X-Company-Id": publicCompanyId,
    };
  }

  return token
    ? {
      Authorization: `Bearer ${token}`,
    }
    : {};
};

const DEFAULT_SETTINGS = {
  visitor: {
    approvalRequired: true,
    qrCheckout: true,
    feedbackForm: true,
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
  },
  statusMessages: {
    pending: "Your request has been sent to the host. This page will update automatically when the host approves or rejects it.",
    approved: "Welcome! Your visit request has been approved. Please proceed to the security desk. Your QR Pass and Checkout Link are now available.",
    rejected: "Your visit request could not be approved at this time. Please contact the host for further information.",
  },
  advanced: {
    qrPassDownload: true,
    checkoutCountdownTimer: true,
  },
  automations: {
    autoEntryTime: true,
    employeeAutoCheckout: true,
    employeeStayUntilAutoFill: true,
  },
  enterprise: {
    visitorHistory: true,
    receptionKioskMode: true,
    showEmployeeStatusInForm: true,
  },
};

const PURPOSE_OPTIONS = [
  {
    id: "meeting",
    label: "Meeting",
    icon: FaUsers,
    description: "Host approval, visitor badge, entry QR, and checkout.",
    passType: "Meeting Visitor",
    requiresApproval: true,
    checkout: true,
  },
  {
    id: "delivery",
    label: "Delivery",
    icon: FaTruck,
    description: "Immediate delivery pass with quick entry.",
    passType: "Delivery Visitor",
    requiresApproval: false,
    checkout: false,
  },
  {
    id: "employee",
    label: "I Work Here",
    icon: FaIdCard,
    description: "Employee check-in with instant employee pass.",
    passType: "Employee",
    requiresApproval: false,
    checkout: true,
  },
  {
    id: "vendor",
    label: "Vendor / Service Visit",
    icon: FaBuilding,
    description: "Instant service pass with QR entry only.",
    passType: "Vendor / Service",
    requiresApproval: false,
    checkout: false,
  },
];

function App() {
  const publicCompanyId =
    new URLSearchParams(window.location.search).get("companyId") || "";
  const isPublicVisitorLink =
    Boolean(publicCompanyId);
  const [workspaceToken, setWorkspaceToken] =
    useState("");
  const [workspaceCompany, setWorkspaceCompany] =
    useState(() => {
      try {
        return JSON.parse(localStorage.getItem(COMPANY_KEY) || "null");
      } catch (error) {
        return null;
      }
    });
  const [workspaceMode, setWorkspaceMode] =
    useState("login");
  const [workspaceLogin, setWorkspaceLogin] =
    useState({
      email: "",
      password: "",
    });
  const [workspaceSignup, setWorkspaceSignup] =
    useState({
      companyName: "",
      adminName: "",
      email: "",
      password: "",
    });
  const [workspaceError, setWorkspaceError] =
    useState("");
  const [workspaceFailedAttempts, setWorkspaceFailedAttempts] =
    useState(0);
  const [forgotPasswordData, setForgotPasswordData] =
    useState({
      email: "",
      newPassword: "",
    });
  const [workspaceLoading, setWorkspaceLoading] =
    useState(false);
  const [companyQrUrl, setCompanyQrUrl] =
    useState("");

  useEffect(() => {
    if (isPublicVisitorLink) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(WORKSPACE_TOKEN_KEY);
      localStorage.removeItem(ROLE_KEY);
      localStorage.removeItem(COMPANY_KEY);
      setWorkspaceCompany(null);
      return;
    }

    if (!isPublicVisitorLink) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(WORKSPACE_TOKEN_KEY);
      localStorage.removeItem(ROLE_KEY);
      localStorage.removeItem(COMPANY_KEY);
      setWorkspaceCompany(null);
    }
  }, [isPublicVisitorLink]);

  // =========================
  // DASHBOARD STATE
  // =========================

  const [showDashboard,
    setShowDashboard] =
    useState(false);
  const [dashboardLoginMode,
    setDashboardLoginMode] =
    useState("admin");
  const [employeeDashboardName,
    setEmployeeDashboardName] =
    useState("");

  // =========================
  // FORM STEP
  // =========================

  const [step, setStep] =
    useState(1);
  const [currentTime, setCurrentTime] =
    useState(new Date());

  useEffect(() => {
    const clock =
      setInterval(
        () => setCurrentTime(new Date()),
        1000
      );

    return () => clearInterval(clock);
  }, []);

  // =========================
  // FORM DATA
  // =========================

  const [formData, setFormData] =
    useState({

      mobile: "",

      role: "visitor",

      visitorType: "",

      country: "",

      name: "",

      email: "",

      company: "",

      purpose: "",

      meetPerson: "",

      entryTime: "",

      stayUntilTime: "",

      guests: "",

      address: "",

      department: "",

      vehicleNumber: "",

      photo: "",

      packageType: "",

      expectedDuration: "",

      positionAppliedFor: "",

      serviceType: "",

      aadhaarCard: "",

      birthCertificate: "",

      governmentId: "",

      passport: "",

      resume: "",

      customAnswers: {},
    });

  const [settings, setSettings] =
    useState(DEFAULT_SETTINGS);

  const displayCompanyName =
    (
      isPublicVisitorLink
        ? settings.branding.companyName
        : workspaceCompany?.companyName || settings.branding.companyName
    ) ||
    "Visitor Management System";

  const [employees, setEmployees] =
    useState([]);
  const [employeesLoading, setEmployeesLoading] =
    useState(false);
  const [employeesError, setEmployeesError] =
    useState("");

  const [submitting, setSubmitting] =
    useState(false);

  const [registeredVisitor, setRegisteredVisitor] =
    useState(null);

  const [visitorHistoryMessage, setVisitorHistoryMessage] =
    useState("");

  const [trackingVisitorId, setTrackingVisitorId] =
    useState("");

  const [statusData, setStatusData] =
    useState(null);

  const [statusLoading, setStatusLoading] =
    useState(false);

  const activeVisitor =
    statusData?.visitor ||
    registeredVisitor;

  const selectedPurpose =
    PURPOSE_OPTIONS.find((item) => item.id === formData.visitorType) ||
    PURPOSE_OPTIONS.find((item) => item.id === activeVisitor?.visitorType) ||
    null;

  const activePurpose =
    PURPOSE_OPTIONS.find((item) => item.id === activeVisitor?.visitorType) ||
    selectedPurpose;

  const passAllowsCheckout =
    Boolean(activePurpose?.checkout);

  const getCurrentTimeValue = () =>
    new Date().toTimeString().slice(0, 5);

  const getQuestionLabel = (key, fallback) => {
    return settings.purposeForms?.[formData.visitorType]?.questions?.[key] || fallback;
  };

  const getCustomQuestions = () => {
    return settings.purposeForms?.[formData.visitorType]?.customQuestions || [];
  };

  const findEmployeeByName = (name) => {
    const cleanName =
      name?.toString().trim().toLowerCase();

    if (!cleanName) {
      return null;
    }

    return employees.find((employee) =>
      employee.name?.toLowerCase() === cleanName ||
      employee.key?.toLowerCase() === cleanName.replace(/[^a-z0-9]+/g, "")
    ) || null;
  };

  const matchedEmployee =
    formData.visitorType === "employee"
      ? findEmployeeByName(formData.name)
      : null;

  useEffect(() => {
    if (
      formData.visitorType !== "employee" ||
      !matchedEmployee
    ) {
      return;
    }

    setFormData((current) => {
      const rememberedStayUntil =
        settings.automations.employeeStayUntilAutoFill
          ? matchedEmployee.usualStayUntilTime || current.stayUntilTime
          : current.stayUntilTime;
      const nextValues = {
        email:
          matchedEmployee.email || "",
        mobile:
          matchedEmployee.phone || "",
        department:
          matchedEmployee.department || "",
        meetPerson:
          matchedEmployee.key || "",
        stayUntilTime:
          rememberedStayUntil,
      };

      if (
        current.email === nextValues.email &&
        current.mobile === nextValues.mobile &&
        current.department === nextValues.department &&
        current.meetPerson === nextValues.meetPerson &&
        current.stayUntilTime === nextValues.stayUntilTime
      ) {
        return current;
      }

      return {
        ...current,
        ...nextValues,
      };
    });
  }, [
    formData.visitorType,
    matchedEmployee,
    settings.automations.employeeStayUntilAutoFill,
  ]);

  const isKioskMode =
    settings.enterprise.receptionKioskMode &&
    (
      window.location.search.includes("kiosk=1") ||
      window.location.pathname.includes("kiosk")
    );

  const isApprovedVisitor =
    ["Approved", "Checked Out"].includes(
      activeVisitor?.status
    );

  const saveWorkspaceSession = (data) => {
    localStorage.setItem(TOKEN_KEY, data.token);
    localStorage.setItem(WORKSPACE_TOKEN_KEY, data.token);
    localStorage.setItem(ROLE_KEY, "admin");
    setRegisteredVisitor(null);
    setStatusData(null);
    setVisitorHistoryMessage("");
    setTrackingVisitorId("");

    if (data.company) {
      localStorage.setItem(
        COMPANY_KEY,
        JSON.stringify(data.company)
      );
      setWorkspaceCompany(data.company);
      setSettings(() => ({
        ...DEFAULT_SETTINGS,
        branding: {
          ...DEFAULT_SETTINGS.branding,
          companyName:
            data.company.companyName ||
            DEFAULT_SETTINGS.branding.companyName,
          companyLogo:
            data.company.logo ||
            DEFAULT_SETTINGS.branding.companyLogo,
          themeColor:
            data.company.themeColor ||
            DEFAULT_SETTINGS.branding.themeColor,
        },
      }));
    }

    setWorkspaceToken(data.token);
    setWorkspaceError("");

    if (data.company?.companyId) {
      setCompanyQrUrl(
        data.company.visitorUrl ||
        `${window.location.origin}${window.location.pathname}?companyId=${encodeURIComponent(data.company.companyId)}`
      );
    }
  };

  const clearWorkspaceSession = () => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(WORKSPACE_TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);
    localStorage.removeItem(COMPANY_KEY);
    setWorkspaceToken("");
    setWorkspaceCompany(null);
    setShowDashboard(false);
    setDashboardLoginMode("admin");
  };

  const handleWorkspaceAuth = async (event) => {
    event.preventDefault();
    setWorkspaceError("");
    setWorkspaceLoading(true);

    try {
      const isSignup =
        workspaceMode === "signup";
      const response =
        await fetch(
          isSignup
            ? `${API}/company/signup`
            : `${API}/company/login`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify(
              isSignup
                ? workspaceSignup
                : workspaceLogin
            ),
          }
        );

      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(
          data.message ||
            (isSignup
              ? "Company signup failed"
              : "Company login failed")
        );
      }

      saveWorkspaceSession(data);
      setWorkspaceFailedAttempts(0);
      setWorkspaceSignup({
        companyName: "",
        adminName: "",
        email: "",
        password: "",
      });
      setWorkspaceLogin({
        email: "",
        password: "",
      });
    } catch (error) {
      setWorkspaceError(error.message);
      if (workspaceMode === "login") {
        setWorkspaceFailedAttempts((current) => current + 1);
      }
    } finally {
      setWorkspaceLoading(false);
    }
  };

  const handleForgotPassword = async (event) => {
    event.preventDefault();
    setWorkspaceError("");
    setWorkspaceLoading(true);

    try {
      const response =
        await fetch(`${API}/company/forgot-password`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            email:
              forgotPasswordData.email || workspaceLogin.email,
            newPassword:
              forgotPasswordData.newPassword,
          }),
        });
      const data =
        await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Password reset failed");
      }

      setWorkspaceError(data.message);
      setWorkspaceFailedAttempts(0);
      setWorkspaceLogin((current) => ({
        ...current,
        email:
          forgotPasswordData.email || current.email,
        password: "",
      }));
      setForgotPasswordData({
        email: "",
        newPassword: "",
      });
    } catch (error) {
      setWorkspaceError(error.message);
    } finally {
      setWorkspaceLoading(false);
    }
  };

  const renderWorkspaceGate = () => (
    <div className="adminLoginScreen">
      <form className="adminLoginCard workspaceLoginCard" onSubmit={handleWorkspaceAuth}>
        <div className="loginBadge">
          <img src="/logo192.png" alt="DG Pass logo" />
        </div>

        <h1>
          {workspaceMode === "signup"
            ? "Create Company Workspace"
            : "Company Login"}
        </h1>
        <p>
          {workspaceMode === "signup"
            ? "New company gets a fresh private DG Pass dashboard."
            : "Old company login restores the same saved visitors, settings, reports, and employees."}
        </p>

        <div className="loginModeTabs twoTabs">
          <button
            className={workspaceMode === "login" ? "active" : ""}
            type="button"
            onClick={() => setWorkspaceMode("login")}
          >
            Login
          </button>
          <button
            className={workspaceMode === "signup" ? "active" : ""}
            type="button"
            onClick={() => setWorkspaceMode("signup")}
          >
            Signup
          </button>
        </div>

        {workspaceMode === "signup" && (
          <>
            <label>Company Name</label>
            <input
              type="text"
              placeholder="Company name"
              value={workspaceSignup.companyName}
              onChange={(event) =>
                setWorkspaceSignup({
                  ...workspaceSignup,
                  companyName: event.target.value,
                })
              }
            />

            <label>Admin Name</label>
            <input
              type="text"
              placeholder="Admin name"
              value={workspaceSignup.adminName}
              onChange={(event) =>
                setWorkspaceSignup({
                  ...workspaceSignup,
                  adminName: event.target.value,
                })
              }
            />
          </>
        )}

        <label>Email</label>
        <input
          type="email"
          placeholder="company admin email"
          value={
            workspaceMode === "signup"
              ? workspaceSignup.email
              : workspaceLogin.email
          }
          onChange={(event) =>
            workspaceMode === "signup"
              ? setWorkspaceSignup({
                ...workspaceSignup,
                email: event.target.value,
              })
              : setWorkspaceLogin({
                ...workspaceLogin,
                email: event.target.value,
              })
          }
        />

        <label>Password</label>
        <input
          type="password"
          placeholder={
            workspaceMode === "signup"
              ? "Create password"
              : "Company password"
          }
          value={
            workspaceMode === "signup"
              ? workspaceSignup.password
              : workspaceLogin.password
          }
          onChange={(event) =>
            workspaceMode === "signup"
              ? setWorkspaceSignup({
                ...workspaceSignup,
                password: event.target.value,
              })
              : setWorkspaceLogin({
                ...workspaceLogin,
                password: event.target.value,
              })
          }
        />

        {workspaceError && (
          <div className="loginError">
            {workspaceError}
          </div>
        )}

        {workspaceMode === "login" && workspaceFailedAttempts >= 2 && (
          <div className="forgotPasswordBox">
            <strong>Forgot password?</strong>
            <p>Set a new company login password for your registered email.</p>
            <input
              type="email"
              placeholder="Company email"
              value={forgotPasswordData.email || workspaceLogin.email}
              onChange={(event) =>
                setForgotPasswordData({
                  ...forgotPasswordData,
                  email: event.target.value,
                })
              }
            />
            <input
              type="password"
              placeholder="New company login password"
              value={forgotPasswordData.newPassword}
              onChange={(event) =>
                setForgotPasswordData({
                  ...forgotPasswordData,
                  newPassword: event.target.value,
                })
              }
            />
            <button type="button" onClick={handleForgotPassword}>
              Reset Login Password
            </button>
          </div>
        )}

        <button type="submit" disabled={workspaceLoading}>
          <FaLock />
          {workspaceLoading
            ? "Please wait..."
            : workspaceMode === "signup"
              ? "Create Workspace"
              : "Open Workspace"}
        </button>
      </form>
    </div>
  );

  const checkoutQrValue =
    activeVisitor &&
    isApprovedVisitor &&
    passAllowsCheckout
      ? activeVisitor.checkoutQrPayload ||
        (
          activeVisitor._id &&
          activeVisitor.checkoutToken
            ? `${API}/visitor/checkout/${activeVisitor._id}?token=${activeVisitor.checkoutToken}`
            : ""
        )
      : "";

  const checkoutFeedbackLink =
    activeVisitor?._id &&
    activeVisitor?.checkoutToken &&
    isApprovedVisitor &&
    passAllowsCheckout
      ? `${API}/visitor/checkout/${activeVisitor._id}?token=${activeVisitor.checkoutToken}`
      : checkoutQrValue;

  const fetchVisitorStatus = useCallback(
    async (visitorId) => {

      if (!visitorId) {
        return;
      }

      try {

        setStatusLoading(true);

        const data =
          await getJson(
            `${API}/visitor/status/${visitorId}`
          );

        setStatusData(data);

      } catch (error) {

        console.log(error);
      } finally {

        setStatusLoading(false);
      }
    },
    []
  );

  useEffect(() => {

    if (!trackingVisitorId) {
      return undefined;
    }

    fetchVisitorStatus(trackingVisitorId);

    const interval =
      setInterval(
        () => fetchVisitorStatus(trackingVisitorId),
        4000
      );

    return () => clearInterval(interval);

  }, [fetchVisitorStatus, trackingVisitorId]);

  const fetchEmployees = useCallback(
    async () => {
      if (!localStorage.getItem(WORKSPACE_TOKEN_KEY) && !publicCompanyId) {
        setEmployees([]);
        setEmployeesError("");
        return;
      }

      try {
        setEmployeesLoading(true);
        setEmployeesError("");

        const data =
          await getJson(
            isPublicVisitorLink
              ? `${API}/public/company/${encodeURIComponent(publicCompanyId)}/employees?version=${encodeURIComponent(
                new URLSearchParams(window.location.search).get("version") ||
                Date.now().toString()
              )}`
              : `${API}/employees`,
            {
              headers:
                isPublicVisitorLink
                  ? undefined
                  : getWorkspaceHeaders(),
              cache:
                "no-store",
            }
          );

        setEmployees(
          Array.isArray(data)
            ? data
            : Array.isArray(data.employees)
              ? data.employees
              : []
        );

      } catch (error) {

        console.log(error);
        setEmployees([]);
        setEmployeesError(
          error.message ||
          "Unable to load registered employees"
        );
      } finally {
        setEmployeesLoading(false);
      }
    },
    [isPublicVisitorLink, publicCompanyId]
  );

  const fetchSettings = useCallback(
    async () => {
      if (!localStorage.getItem(WORKSPACE_TOKEN_KEY) && !publicCompanyId) {
        setSettings(DEFAULT_SETTINGS);
        return;
      }

      try {
        const data =
          await getJson(
            `${API}/settings`,
            {
              headers:
                getWorkspaceHeaders(),
              cache:
                "no-store",
            }
          );

        if (data.company && !isPublicVisitorLink) {
          localStorage.setItem(
            COMPANY_KEY,
            JSON.stringify(data.company)
          );
          setWorkspaceCompany(data.company);
        }

        setSettings({
          ...DEFAULT_SETTINGS,
          ...(data.settings || {}),
          visitor: {
            ...DEFAULT_SETTINGS.visitor,
            ...(data.settings?.visitor || {}),
          },
          formFields: {
            ...DEFAULT_SETTINGS.formFields,
            ...(data.settings?.formFields || {}),
          },
          branding: {
            ...DEFAULT_SETTINGS.branding,
            ...(data.settings?.branding || {}),
          },
          statusMessages: {
            ...DEFAULT_SETTINGS.statusMessages,
            ...(data.settings?.statusMessages || {}),
          },
          advanced: {
            ...DEFAULT_SETTINGS.advanced,
            ...(data.settings?.advanced || {}),
          },
          automations: {
            ...DEFAULT_SETTINGS.automations,
            ...(data.settings?.automations || {}),
          },
          enterprise: {
            ...DEFAULT_SETTINGS.enterprise,
            ...(data.settings?.enterprise || {}),
          },
        });
      } catch (error) {
        console.log(error);
      }
    },
    [isPublicVisitorLink, publicCompanyId]
  );

  useEffect(() => {

    fetchEmployees();
    fetchSettings();

    const interval =
      setInterval(
        () => {
          fetchEmployees();
          fetchSettings();
        },
        5000
      );

    window.addEventListener(
      "focus",
      fetchEmployees
    );

    return () => {

      clearInterval(interval);

      window.removeEventListener(
        "focus",
        fetchEmployees
      );
    };

  }, [fetchEmployees, fetchSettings]);

  // =========================
  // HANDLE INPUT
  // =========================

  const handleChange = (e) => {

    setFormData({

      ...formData,

      [e.target.name]:
        e.target.value,
    });
  };

  const handleFileChange = (event) => {
    const file =
      event.target.files?.[0];

    if (!file) {
      return;
    }

    const reader =
      new FileReader();

    reader.onload = () => {
      setFormData((current) => ({
        ...current,
        [event.target.name]: reader.result,
      }));
    };

    reader.readAsDataURL(file);
  };

  const handleCustomAnswerChange = (question, value) => {
    setFormData((current) => ({
      ...current,
      customAnswers: {
        ...current.customAnswers,
        [question]: value,
      },
    }));
  };

  const handleEmployeeNameChange = (event) => {
    const name =
      event.target.value;
    const employee =
      findEmployeeByName(name);

    setFormData((current) => ({
      ...current,
      name,
      email:
        employee?.email ||
        (current.meetPerson ? "" : current.email),
      mobile:
        employee?.phone ||
        (current.meetPerson ? "" : current.mobile),
      department:
        employee?.department ||
        (current.meetPerson ? "" : current.department),
      meetPerson:
        employee?.key || "",
      stayUntilTime:
        settings.automations.employeeStayUntilAutoFill &&
        employee?.usualStayUntilTime
          ? employee.usualStayUntilTime
          : current.meetPerson
            ? ""
            : current.stayUntilTime,
    }));
  };

  const handleRegisteredEmployeeSelect = (event) => {
    const employeeKey =
      event.target.value;
    const employee =
      employees.find((item) => item.key === employeeKey);

    if (!employee) {
      setFormData((current) => ({
        ...current,
        name: "",
        email: "",
        mobile: "",
        department: "",
        meetPerson: "",
        stayUntilTime: "",
      }));
      return;
    }

    setFormData((current) => ({
      ...current,
      name: employee.name || "",
      email: employee.email || "",
      mobile: employee.phone || "",
      department: employee.department || "",
      meetPerson: employee.key || "",
      stayUntilTime:
        settings.automations.employeeStayUntilAutoFill
          ? employee.usualStayUntilTime || ""
          : current.stayUntilTime,
    }));
  };

  const selectPurpose = (purpose) => {
    setFormData((current) => ({
      ...current,
      visitorType: purpose.id,
      role: purpose.id === "employee" ? "employee" : "visitor",
      purpose: purpose.label,
      meetPerson: purpose.id === "employee" ? "" : current.meetPerson,
      entryTime:
        settings.automations.autoEntryTime
          ? getCurrentTimeValue()
          : current.entryTime,
    }));
    setStep(2);

    if (
      purpose.id === "employee" &&
      isPublicVisitorLink
    ) {
      fetchEmployees();
    }
  };

  const validateRegistration = () => {
    const requiredByPurpose = {
      meeting: [
        ["name", "Name"],
        ["mobile", "Phone Number"],
        ["email", "Email"],
        ["company", "Company"],
        ["meetPerson", "Person to Meet"],
        ["purpose", "Meeting Purpose"],
        ["expectedDuration", "Expected Duration"],
      ],
      delivery: [
        ["company", "Delivery Company"],
        ["name", "Delivery Person Name"],
        ["mobile", "Phone Number"],
        ["email", "Email"],
      ],
      employee: [
        ["name", "Employee Name"],
        ["email", "Employee Email"],
        ["department", "Department"],
      ],
      vendor: [
        ["company", "Vendor Company"],
        ["name", "Worker Name"],
        ["mobile", "Phone Number"],
        ["serviceType", "Service Type"],
      ],
    };

    if (!formData.visitorType) {
      alert("Please select your visit purpose first.");
      return false;
    }

    const requiredFields =
      requiredByPurpose[formData.visitorType] || [];

    const missingFields =
      requiredFields.filter(([key]) => !formData[key]?.toString().trim());

    if (missingFields.length > 0) {
      alert(
        `Please complete: ${missingFields.map(([, label]) => label).join(", ")}.`
      );
      return false;
    }

    return true;
  };

  const openStatusTracking = () => {

    const visitorId =
      activeVisitor?._id;

    if (!visitorId) {
      return;
    }

    setTrackingVisitorId(visitorId);
    fetchVisitorStatus(visitorId);
  };

  const formatCountdown = () => {

    const deadline =
      activeVisitor?.approvalDeadlineAt
        ? new Date(activeVisitor.approvalDeadlineAt)
        : null;

    if (!deadline || Number.isNaN(deadline.getTime())) {
      return "30:00";
    }

    const remainingSeconds =
      Math.max(
        0,
        Math.floor(
          (deadline.getTime() - currentTime.getTime()) /
            1000
        )
      );

    const minutes =
      Math.floor(remainingSeconds / 60)
        .toString()
        .padStart(2, "0");

    const seconds =
      (remainingSeconds % 60)
        .toString()
        .padStart(2, "0");

    return `${minutes}:${seconds}`;
  };

  const getStatusMeta = (status) => {

    if (status === "Checked Out") {
      return {
        icon: <FaCheckCircle />,
        label: "Checked Out",
        tone: "approved",
        title: "Checked Out",
        message: "Your visit is complete. Checkout details are shown below.",
      };
    }

    if (status === "Approved") {
      return {
        icon: <FaCheckCircle />,
        label: "Approved",
        tone: "approved",
        title: "Approved",
        message: settings.statusMessages.approved,
      };
    }

    if (status === "Rejected") {
      return {
        icon: <FaTimesCircle />,
        label: "Rejected",
        tone: "rejected",
        title: "Rejected",
        message: settings.statusMessages.rejected,
      };
    }

    if (status === "No Response Yet") {
      return {
        icon: <FaHourglassHalf />,
        label: "Awaiting Host Response",
        tone: "waiting",
        title: "Awaiting Host Response",
        message:
          "The host has not responded yet. Please wait or contact the host.",
      };
    }

    return {
      icon: <FaHourglassHalf />,
      label: "Pending Approval",
      tone: "pending",
      title: "Pending Approval",
      message: settings.statusMessages.pending,
    };
  };

  const getHostName = (key) => {
    const employee =
      employees.find((item) => item.key === key);

    return employee?.name || key || "Not assigned";
  };

  const getPassTitle = (visitor) => {
    const purpose =
      PURPOSE_OPTIONS.find((item) => item.id === visitor?.visitorType);

    return purpose?.passType || "Visitor Pass";
  };

  const getEntryQrValue = (visitor) => {
    if (!visitor) {
      return "";
    }

    return JSON.stringify({
      type: "entry",
      visitorId: visitor._id,
      passId: visitor.passId || visitor.visitorId,
      visitorType: visitor.visitorType,
      status: visitor.status,
    });
  };

  const downloadPassPdf = () => {
    window.print();
  };

  const openEmployeeDashboardFromPass = (visitor) => {
    const employeeName =
      visitor?.name?.toString().trim() || "";

    setEmployeeDashboardName(employeeName);
    setTrackingVisitorId("");
    setDashboardLoginMode("employee");
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(ROLE_KEY);

    if (workspaceToken) {
      localStorage.setItem(
        WORKSPACE_TOKEN_KEY,
        workspaceToken
      );
    }

    setShowDashboard(true);
  };

  const renderDigitalPass = (visitor) => {
    if (!visitor) {
      return null;
    }

    const purpose =
      PURPOSE_OPTIONS.find((item) => item.id === visitor.visitorType) ||
      activePurpose;
    const canCheckout =
      Boolean(purpose?.checkout);

    return (
      <div className="digitalPass">
        <div className="passTop">
          <div className="passCompany">
            <img src={settings.branding.companyLogo || "/logo192.png"} alt="Company logo" />
            <div>
              <span>{displayCompanyName}</span>
              <strong>{getPassTitle(visitor)}</strong>
            </div>
          </div>
          <em>Approved</em>
        </div>

        <div className="passIdentity">
          <img
            src={visitor.photo || "/logo192.png"}
            alt="Visitor"
          />
          <div>
            <h3>{visitor.name || "Visitor"}</h3>
            <p>{visitor.company || visitor.department || visitor.positionAppliedFor || "Smart Visitor System"}</p>
            <small>{visitor.passId || visitor.visitorId || visitor._id}</small>
          </div>
        </div>

        <div className="passGrid">
          <span>Type<strong>{getPassTitle(visitor)}</strong></span>
          <span>Host<strong>{getHostName(visitor.meetPerson)}</strong></span>
          <span>Date & Time<strong>{new Date(visitor.createdAt || Date.now()).toLocaleString()}</strong></span>
          <span>Purpose<strong>{visitor.purpose || visitor.serviceType || visitor.packageType || "-"}</strong></span>
        </div>

        <div className="passQrGrid">
          <div>
            <QRCodeSVG
              value={getEntryQrValue(visitor)}
              size={122}
              bgColor="#ffffff"
              fgColor="#020617"
              level="M"
            />
            <strong>Entry QR</strong>
          </div>
          {canCheckout && settings.visitor.qrCheckout && checkoutQrValue && (
            <div>
              <QRCodeSVG
                id="visitor-checkout-qr"
                value={checkoutQrValue}
                size={122}
                bgColor="#ffffff"
                fgColor="#020617"
                level="M"
              />
              <strong>Checkout QR</strong>
            </div>
          )}
        </div>

        {canCheckout && checkoutFeedbackLink && (
          <a
            className="checkoutFeedbackLink"
            href={checkoutFeedbackLink}
            target="_blank"
            rel="noreferrer"
          >
            Open Checkout Link
          </a>
        )}

        {settings.advanced.qrPassDownload && (
          <button
            type="button"
            className="secondaryBtn qrDownloadBtn"
            onClick={downloadPassPdf}
          >
            Download Pass PDF
          </button>
        )}

        {visitor.visitorType === "employee" && (
          <button
            type="button"
            className="primaryBtn employeePassDashboardAction"
            onClick={() =>
              openEmployeeDashboardFromPass(visitor)
            }
          >
            Open Employee Dashboard
          </button>
        )}
      </div>
    );
  };

  const renderCheckoutResult = (visitor) => (
    <div className="digitalPass checkoutResultCard">
      <div className="passTop">
        <div className="passCompany">
          <img src={settings.branding.companyLogo || "/logo192.png"} alt="Company logo" />
          <div>
            <span>{displayCompanyName}</span>
            <strong>Checkout Complete</strong>
          </div>
        </div>
        <em>Checked Out</em>
      </div>

      <div className="passIdentity">
        <img
          src={visitor.photo || "/logo192.png"}
          alt="Visitor"
        />
        <div>
          <h3>{visitor.name || "Visitor"}</h3>
          <p>{visitor.department || visitor.company || "Smart Visitor System"}</p>
          <small>{visitor.passId || visitor.visitorId || visitor._id}</small>
        </div>
      </div>

      <div className="passGrid">
        <span>Entry Time<strong>{visitor.entryTime || "-"}</strong></span>
        <span>Stay Until<strong>{visitor.stayUntilTime || "-"}</strong></span>
        <span>Exit Time<strong>{visitor.exitTime || (visitor.checkedOutAt ? new Date(visitor.checkedOutAt).toLocaleTimeString() : "-")}</strong></span>
        <span>Duration<strong>{visitor.visitDurationText || `${visitor.visitDurationMinutes || 0} min`}</strong></span>
      </div>

      <div className="lockedPassNotice checkedOutNotice">
        Your visit has been checked out successfully. Employee status is now available again.
      </div>
    </div>
  );

  const renderStatusPage = () => {

    const visitor =
      activeVisitor || {};

    const status =
      visitor.status || "Pending";

    const meta =
      getStatusMeta(status);

    const progressSteps = [
      {
        label: "Form Submitted",
        done: true,
      },
      {
        label: "Sent to Host",
        done: true,
      },
      {
        label:
          status === "Rejected"
            ? "Rejected"
            : status === "Approved" ||
              status === "Checked Out"
              ? "Approved"
              : "Awaiting Approval",
        done:
          ["Approved", "Rejected", "Checked Out"].includes(status),
        active:
          ["Pending", "No Response Yet"].includes(status),
      },
      {
        label: "QR Pass Ready",
        done:
          ["Approved", "Checked Out"].includes(status),
      },
      {
        label: "Checked In",
        done: false,
      },
      {
        label: "Checked Out",
        done: status === "Checked Out",
      },
    ];

    return (
      <div className="appContainer statusTrackingScreen">
        <motion.div
          initial={{
            opacity: 0,
            y: 30,
          }}
          animate={{
            opacity: 1,
            y: 0,
          }}
          className="statusCard"
        >
          <div className="formBrand statusBrand">
            <img src="/logo192.png" alt="Visitor Management System logo" />
            <div>
              <span>Visitor ID</span>
              <strong>{visitor.visitorId || visitor._id}</strong>
            </div>
          </div>

          <div className={`approvalStatusHero ${meta.tone}`}>
            <div className="approvalStatusIcon">
              {meta.icon}
            </div>
            <span>{meta.label}</span>
            <h1>{meta.title}</h1>
            <p>{meta.message}</p>
          </div>

          {settings.advanced.checkoutCountdownTimer && status !== "Checked Out" && (
          <div className="countdownPanel">
            <span>Host Response Time Remaining</span>
            <strong>{formatCountdown()}</strong>
            {statusLoading && <small>Refreshing status...</small>}
          </div>
          )}

          <div className="statusProgress">
            {progressSteps.map((item) => (
              <div
                key={item.label}
                className={`statusStep ${
                  item.done ? "done" : ""
                } ${item.active ? "active" : ""}`}
              >
                <span>{item.done ? "✓" : item.active ? "●" : "□"}</span>
                <p>{item.label}</p>
              </div>
            ))}
          </div>

          {status === "Checked Out"
            ? renderCheckoutResult(visitor)
            : isApprovedVisitor && renderDigitalPass(visitor)}

          {!isApprovedVisitor && status !== "Rejected" && status !== "Checked Out" && (
            <div className="lockedPassNotice">
              QR Pass and Checkout Link are locked until the host approves.
            </div>
          )}

          <div className="buttonRow">
            <button
              type="button"
              className="secondaryBtn"
              onClick={() => setTrackingVisitorId("")}
            >
              Back to Form
            </button>
            <button
              type="button"
              className="primaryBtn"
              onClick={() => fetchVisitorStatus(visitor._id)}
            >
              Refresh Now
            </button>
          </div>
        </motion.div>
      </div>
    );
  };

  // =========================
  // SUBMIT FORM
  // =========================

  const handleSubmit =
    async () => {

      try {

        if (!validateRegistration()) {
          return;
        }

        setSubmitting(true);

        const finalData = {

          ...formData,

          signature: "",

          entryTime:
            (
              settings.automations.autoEntryTime
                ? getCurrentTimeValue()
                : formData.entryTime
            ) ||
            currentTime.toTimeString().slice(0, 5),
        };

        const data =
          await getJson(
            `${API}/visitor`,
            {

              method: "POST",

              headers: {

                "Content-Type":
                  "application/json",
                ...getWorkspaceHeaders(),
              },

              body:
                JSON.stringify(
                  finalData
                ),
            }
          );

        console.log(data);

        setRegisteredVisitor(data.visitor || null);
        setVisitorHistoryMessage(
          settings.enterprise.visitorHistory &&
          data.history?.welcomeBack &&
          Number(data.history?.previousVisitCount || 0) > 0
            ? `Welcome Back, ${data.visitor?.name || "visitor"}! You have visited ${data.history.previousVisitCount} time${data.history.previousVisitCount === 1 ? "" : "s"} before. Last visit: ${
              data.history.lastVisitAt
                ? new Date(data.history.lastVisitAt).toLocaleDateString()
                : "recently"
            }.`
            : ""
        );
        setStatusData(
          data.visitor
            ? {
              success: true,
              visitor: data.visitor,
              approvalWindowMinutes: 30,
              now: new Date().toISOString(),
            }
            : null
        );

        if (data.visitor?.visitorType === "employee") {
          setTrackingVisitorId(data.visitor._id);
        }

        alert(
          [
            "Visitor request submitted.",
            data.history?.welcomeBack &&
            Number(data.history?.previousVisitCount || 0) > 0
              ? "Welcome Back repeat visitor recognized."
              : "",
            data.sms?.sent
              ? "SMS sent to host."
              : `SMS not sent: ${
                data.sms?.reason ||
                "Twilio is not configured"
              }`,
            data.email?.sent
              ? "Email sent to host."
              : `Email not sent: ${
                data.email?.reason ||
                "Email is not configured"
              }`,
          ].join(" ")
        );

        // RESET FORM

        setFormData({

          mobile: "",

          role: "visitor",

          visitorType: "",

          country: "",

          name: "",

          email: "",

          company: "",

          purpose: "",

          meetPerson: "",

          entryTime: "",

          stayUntilTime: "",

          guests: "",

          address: "",

          department: "",

          vehicleNumber: "",

          photo: "",

          packageType: "",

          expectedDuration: "",

          positionAppliedFor: "",

          serviceType: "",

          aadhaarCard: "",

          birthCertificate: "",

          governmentId: "",

          passport: "",

          resume: "",

          customAnswers: {},
        });

        setStep(1);

      } catch (error) {

        console.log(error);

        alert(
          error.message ||
            "Server Error"
        );
      } finally {

        setSubmitting(false);
      }
    };

  // =========================
  // OPEN DASHBOARD
  // =========================

  if (trackingVisitorId) {

    return renderStatusPage();
  }

  if (!workspaceToken && !isPublicVisitorLink) {
    return renderWorkspaceGate();
  }

  if (showDashboard) {

    return (
      <Dashboard
        initialLoginMode={dashboardLoginMode}
        initialEmployeeName={employeeDashboardName}
        workspaceCompanyId={
          publicCompanyId ||
          workspaceCompany?.companyId ||
          ""
        }
        onWorkspaceLogout={clearWorkspaceSession}
        onBackToForm={() => {
          localStorage.removeItem(TOKEN_KEY);
          localStorage.removeItem(ROLE_KEY);

          setShowDashboard(false);
          setEmployeeDashboardName("");
          try {
            setWorkspaceCompany(
              JSON.parse(localStorage.getItem(COMPANY_KEY) || "null")
            );
          } catch (error) {
            setWorkspaceCompany(null);
          }

          fetchEmployees();
        }}
      />
    );
  }

  // =========================
  // UI
  // =========================

  return (

    <div className={`appContainer ${isKioskMode ? "kioskMode" : ""}`}>

      {/* DASHBOARD BUTTON */}

      {!isKioskMode && !isPublicVisitorLink && (
      <button
        className="dashboardBtn"
        onClick={() => {
          localStorage.setItem(WORKSPACE_TOKEN_KEY, workspaceToken);
          if (workspaceCompany?.hasAdminDashboardPassword) {
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(ROLE_KEY);
          } else {
            localStorage.setItem(TOKEN_KEY, workspaceToken);
            localStorage.setItem(ROLE_KEY, "admin");
          }

          setDashboardLoginMode("admin");
          setShowDashboard(true)
        }}
      >
        Open Dashboard →
      </button>
      )}

      {formData.role === "employee" && !isPublicVisitorLink && (
        <button
          className="employeeDashboardBtn"
          type="button"
          onClick={() => {
            localStorage.setItem(TOKEN_KEY, workspaceToken);
            localStorage.setItem(WORKSPACE_TOKEN_KEY, workspaceToken);
            localStorage.setItem(ROLE_KEY, "admin");
            setDashboardLoginMode("employee");
            setShowDashboard(true);
          }}
        >
          Login to Dashboard
        </button>
      )}

      {!isKioskMode && workspaceCompany && !isPublicVisitorLink && (
        <button
          className="workspaceSwitchBtn"
          type="button"
          onClick={clearWorkspaceSession}
        >
          {displayCompanyName || "Company"} · Logout
        </button>
      )}

      {/* MAIN CARD */}

      <motion.div

        initial={{
          opacity: 0,
          y: 50,
        }}

        animate={{
          opacity: 1,
          y: 0,
        }}

        transition={{
          duration: 0.5,
        }}

        className="formCard"
      >

        <div className="formBrand">
          <img src={settings.branding.companyLogo || "/logo192.png"} alt="Visitor Management System logo" />
          <div>
            <span>Enterprise Check-in</span>
            <strong>{displayCompanyName}</strong>
          </div>
        </div>

        <div className="realTimeBadge">
          <FaClock />
          <div>
            <span>Real time</span>
            <strong>
              {currentTime.toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
            </strong>
          </div>
        </div>

        <h1 className="title">
          {displayCompanyName}
        </h1>

        <p className="subtitle">
          {settings.branding.welcomeMessage}
        </p>

        {companyQrUrl && !isPublicVisitorLink && (
          <div className="companyQrPanel">
            <div>
              <span>Company Visitor QR</span>
              <h3>{displayCompanyName}</h3>
              <p>
                Visitors scan this QR to open this company visitor form directly.
              </p>
            </div>
            <QRCodeSVG
              value={companyQrUrl}
              size={132}
              bgColor="#ffffff"
              fgColor="#0f172a"
              level="H"
            />
            <a href={companyQrUrl} target="_blank" rel="noreferrer">
              Open visitor link
            </a>
          </div>
        )}

        {registeredVisitor && (
          <div className="visitorQrPanel">
            <div>
              <span>REQUEST SUBMITTED</span>
              <h3>{activeVisitor?.name}</h3>
              <p>
                {activePurpose?.requiresApproval === false
                  ? "Your employee pass is ready."
                  : "Your request has been sent to the host for approval."}
              </p>
              {visitorHistoryMessage && (
                <p className="welcomeBackMessage">
                  {visitorHistoryMessage}
                </p>
              )}
            </div>

            <button
              type="button"
              className="primaryBtn"
              onClick={openStatusTracking}
            >
              Review Status
            </button>

            {isApprovedVisitor ? (
              renderDigitalPass(activeVisitor)
            ) : (
              <p className="qrErrorText">
                Pass and QR codes will appear after approval.
              </p>
            )}

            <button
              type="button"
              className="primaryBtn"
              onClick={() => {
                setRegisteredVisitor(null);
                setStatusData(null);
                setVisitorHistoryMessage("");
              }}
            >
              New Registration
            </button>
          </div>
        )}

        {/* PROGRESS */}

        <div className="progressBar">

          <div
            className="progressFill"
            style={{
              width: `${(step / 2) * 100}%`,
            }}
          />

        </div>

        <p className="stepText">
          Step {step} of 2
        </p>

        {step === 1 && (
          <div className="purposeGrid">
            {PURPOSE_OPTIONS.map((purpose) => {
              const Icon = purpose.icon;

              return (
                <button
                  className={`purposeCard ${formData.visitorType === purpose.id ? "active" : ""}`}
                  key={purpose.id}
                  type="button"
                  onClick={() => selectPurpose(purpose)}
                >
                  <Icon />
                  <strong>{purpose.label}</strong>
                  <span>{purpose.description}</span>
                </button>
              );
            })}
          </div>
        )}

        {step === 2 && (
          <div className="form purposeForm">
            <div className="selectedPurposeBanner">
              <span>{selectedPurpose?.passType}</span>
              <strong>{selectedPurpose?.label}</strong>
              <p>
                {selectedPurpose?.requiresApproval
                  ? "Host approval is required before the digital pass unlocks."
                  : "Employee pass is generated after submission."}
              </p>
            </div>

            {formData.visitorType === "employee" && (
              <div className="registeredEmployeePicker">
                <div className="registeredEmployeePickerHeader">
                  <div>
                    <span>Registered Employee</span>
                    <strong>
                      {employeesLoading
                        ? "Loading directory..."
                        : `${employees.length} employee${employees.length === 1 ? "" : "s"} available`}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={fetchEmployees}
                    disabled={employeesLoading}
                  >
                    {employeesLoading ? "Loading..." : "Refresh"}
                  </button>
                </div>

                <select
                  className="registeredEmployeeSelect"
                  value={matchedEmployee?.key || ""}
                  onChange={handleRegisteredEmployeeSelect}
                  disabled={employeesLoading}
                >
                  <option value="">
                    {employeesLoading
                      ? "Loading registered employees..."
                      : employees.length > 0
                        ? "Select employee or enter a new name"
                        : "No registered employee found - enter a new name"}
                  </option>
                  {employees.map((employee) => (
                    <option
                      key={employee._id || employee.key}
                      value={employee.key}
                    >
                      {employee.name}
                      {employee.department
                        ? ` - ${employee.department}`
                        : ""}
                    </option>
                  ))}
                </select>

                {employeesError && (
                  <p className="employeeDirectoryError">
                    {employeesError}
                  </p>
                )}
              </div>
            )}

            {["meeting", "employee"].includes(formData.visitorType) && (
            <div className="inputWrapper">
              <FaUser />
              <input
                type="text"
                name="name"
                placeholder={formData.visitorType === "employee" ? getQuestionLabel("name", "Employee Name") : getQuestionLabel("name", "Name")}
                value={formData.name}
                onChange={
                  formData.visitorType === "employee"
                    ? handleEmployeeNameChange
                    : handleChange
                }
              />
            </div>
            )}

            {formData.visitorType === "employee" && (
              <div className={`employeeRecognition ${matchedEmployee ? "known" : "new"}`}>
                {matchedEmployee
                  ? "Registered employee recognized. Details were auto-filled."
                  : "New employee. Submitting will add this employee to the admin dashboard."}
              </div>
            )}

            {["delivery", "vendor"].includes(formData.visitorType) && (
            <div className="inputWrapper">
              <FaUser />
              <input
                type="text"
                name="name"
                placeholder={formData.visitorType === "delivery" ? "Delivery Person Name" : "Worker Name"}
                value={formData.name}
                onChange={handleChange}
              />
            </div>
            )}

            {["meeting", "delivery", "employee"].includes(formData.visitorType) && (
            <div className="inputWrapper">
              <FaEnvelope />
              <input
                type="email"
                name="email"
                placeholder={getQuestionLabel("email", "Email")}
                value={formData.email}
                onChange={handleChange}
              />
            </div>
            )}

            {formData.visitorType !== "employee" && (
            <div className="inputWrapper">
              <FaPhone />
              <input
                type="tel"
                name="mobile"
                placeholder={getQuestionLabel("mobile", "Phone Number")}
                value={formData.mobile}
                onChange={handleChange}
              />
            </div>
            )}

            {["meeting", "delivery", "vendor"].includes(formData.visitorType) && (
            <div className="inputWrapper">
              <FaBuilding />
              <input
                type="text"
                name="company"
                placeholder={formData.visitorType === "delivery" ? getQuestionLabel("company", "Delivery Company") : formData.visitorType === "vendor" ? getQuestionLabel("company", "Vendor Company") : getQuestionLabel("company", "Company")}
                value={formData.company}
                onChange={handleChange}
              />
            </div>
            )}

            {formData.visitorType === "meeting" && (
              <input
                type="text"
                name="purpose"
                placeholder={getQuestionLabel("purpose", "Meeting Purpose")}
                value={formData.purpose}
                onChange={handleChange}
              />
            )}

            {formData.visitorType === "vendor" && (
              <input
                type="text"
                name="serviceType"
                placeholder={getQuestionLabel("serviceType", "Service Type")}
                value={formData.serviceType}
                onChange={handleChange}
                list="service-type-options"
              />
            )}
            {formData.visitorType === "vendor" && (
              <datalist id="service-type-options">
                <option value="Electrician" />
                <option value="Plumber" />
                <option value="Internet Technician" />
                <option value="AC Repair" />
                <option value="Maintenance" />
              </datalist>
            )}

            {formData.visitorType === "employee" && (
              <input
                type="text"
                name="department"
                placeholder={getQuestionLabel("department", "Department")}
                value={formData.department}
                onChange={handleChange}
              />
            )}

            {formData.visitorType === "meeting" && (
              <input
                type="text"
                name="expectedDuration"
                placeholder={getQuestionLabel("expectedDuration", "Expected Duration")}
                value={formData.expectedDuration}
                onChange={handleChange}
              />
            )}

            {formData.visitorType === "meeting" && (
            <select
              name="meetPerson"
              value={formData.meetPerson}
              onChange={handleChange}
            >
              <option value="">
                {getQuestionLabel("meetPerson", "Person to Meet")}
              </option>
              {employees.map((employee) => (
                <option key={employee._id} value={employee.key}>
                  {employee.name}
                  {settings.enterprise.showEmployeeStatusInForm
                    ? ` - ${employee.availability || "Available"}`
                    : ""}
                </option>
              ))}
            </select>
            )}

            {settings.formFields.entryTime && (
            <input
              type="time"
              name="entryTime"
              title="Entry time"
              value={formData.entryTime}
              onChange={handleChange}
            />
            )}

            {["meeting", "employee"].includes(formData.visitorType) &&
              (
                formData.visitorType === "meeting"
                  ? settings.formFields.stayUntilTime
                  : settings.formFields.employeeStayUntilTime
              ) && (
            <label className="timeField">
              <span>Stay until</span>
              <input
                type="time"
                name="stayUntilTime"
                value={formData.stayUntilTime}
                onChange={handleChange}
              />
            </label>
            )}

            {settings.formFields.selfieCapture && (
            <label className="fileCaptureTile">
              <FaCamera />
              <span>Selfie Capture</span>
              <input
                type="file"
                name="photo"
                accept="image/*"
                capture="user"
                onChange={handleFileChange}
              />
              {formData.photo && <small>Selfie added</small>}
            </label>
            )}

            <div className="identityGrid">
              {settings.formFields.aadhaarCard && (
                <label className="fileCaptureTile">
                  <FaIdCard />
                  <span>Aadhaar Card</span>
                  <input type="file" name="aadhaarCard" accept="image/*,.pdf" onChange={handleFileChange} />
                  {formData.aadhaarCard && <small>Added</small>}
                </label>
              )}
              {settings.formFields.birthCertificate && (
                <label className="fileCaptureTile">
                  <FaFileAlt />
                  <span>Birth Certificate</span>
                  <input type="file" name="birthCertificate" accept="image/*,.pdf" onChange={handleFileChange} />
                  {formData.birthCertificate && <small>Added</small>}
                </label>
              )}
              {settings.formFields.governmentId && (
                <label className="fileCaptureTile">
                  <FaIdCard />
                  <span>Government ID</span>
                  <input type="file" name="governmentId" accept="image/*,.pdf" onChange={handleFileChange} />
                  {formData.governmentId && <small>Added</small>}
                </label>
              )}
              {settings.formFields.passport && (
                <label className="fileCaptureTile">
                  <FaFileAlt />
                  <span>Passport</span>
                  <input type="file" name="passport" accept="image/*,.pdf" onChange={handleFileChange} />
                  {formData.passport && <small>Added</small>}
                </label>
              )}
            </div>

            {getCustomQuestions().map((question) => (
              <input
                key={question}
                type="text"
                placeholder={question}
                value={formData.customAnswers?.[question] || ""}
                onChange={(event) =>
                  handleCustomAnswerChange(question, event.target.value)
                }
              />
            ))}

            <div className="buttonRow">
              <button
                className="secondaryBtn"
                type="button"
                onClick={() => setStep(1)}
              >
                ← Back
              </button>
              <button
                className="primaryBtn"
                type="button"
                onClick={handleSubmit}
                disabled={submitting}
              >
                {submitting ? "Submitting..." : "Submit Request"}
              </button>
            </div>
          </div>
        )}

      </motion.div>

    </div>
  );
}

export default App;
