const express = require("express");

const mongoose = require("mongoose");

const cors = require("cors");

const twilio = require("twilio");

const nodemailer = require("nodemailer");

const crypto = require("crypto");

const fs = require("fs");

const path = require("path");

const os = require("os");

const { jsPDF } = require("jspdf");

const { autoTable } = require("jspdf-autotable");

const XLSX = require("xlsx");

require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 8000;
const CLIENT_BUILD_DIR =
  path.resolve(__dirname, "../client/build");
const EMPLOYEE_BACKUP_FILE =
  path.join(__dirname, "employee-backup.json");
const COMPANY_BACKUP_FILE =
  path.join(__dirname, "company-backup.json");
const EARLY_ACCESS_BACKUP_FILE =
  path.join(__dirname, "early-access-backup.json");
const VISITOR_BACKUP_FILE =
  path.join(__dirname, "visitor-backup.json");
const SETTINGS_BACKUP_FILE =
  path.join(__dirname, "settings-backup.json");
const ROOM_BACKUP_FILE =
  path.join(__dirname, "room-backup.json");
const ANNOUNCEMENT_BACKUP_FILE =
  path.join(__dirname, "announcement-backup.json");
const AUDIT_BACKUP_FILE =
  path.join(__dirname, "audit-backup.json");
const DEFAULT_CLIENT_ORIGINS = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:3002",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001",
  "http://127.0.0.1:3002",
  "http://192.168.29.102:3000",
];
const configuredClientOrigins =
  process.env.CLIENT_ORIGINS
    ?.split(",")
    .map((origin) => origin.trim())
    .filter(Boolean) || [];
const CLIENT_ORIGINS =
  configuredClientOrigins.length > 0
    ? configuredClientOrigins
    : DEFAULT_CLIENT_ORIGINS;
const isAllowedOrigin = (origin) => {
  if (!origin) {
    return true;
  }

  return (
    CLIENT_ORIGINS.includes(origin) ||
    /^http:\/\/localhost:\d+$/.test(origin) ||
    /^http:\/\/127\.0\.0\.1:\d+$/.test(origin) ||
    /^http:\/\/192\.168\.\d+\.\d+:\d+$/.test(origin) ||
    /^http:\/\/10\.\d+\.\d+\.\d+:\d+$/.test(origin) ||
    /^http:\/\/172\.(1[6-9]|2\d|3[01])\.\d+\.\d+:\d+$/.test(origin)
  );
};
const isSameRequestOrigin = (req, origin) => {
  if (!origin) {
    return true;
  }

  try {
    const originUrl =
      new URL(origin);
    const forwardedHost =
      req.headers["x-forwarded-host"]
        ?.toString()
        .split(",")[0]
        .trim();
    const requestHost =
      forwardedHost ||
      req.get("host");

    return originUrl.host === requestHost;
  } catch (error) {
    return false;
  }
};
const ADMIN_EMAIL =
  process.env.ADMIN_EMAIL ||
  "admin@smartvisitor.com";
const ADMIN_PASSWORD =
  process.env.ADMIN_PASSWORD ||
  "admin123";
const ADMIN_TOKEN_SECRET =
  process.env.ADMIN_TOKEN_SECRET ||
  "smart-visitor-admin-secret";
const DEFAULT_COMPANY_ID =
  process.env.DEFAULT_COMPANY_ID ||
  "legacy";
const EMPLOYEE_PASSWORD =
  process.env.EMPLOYEE_PASSWORD ||
  "employ123";
const TWILIO_ACCOUNT_SID =
  process.env.TWILIO_ACCOUNT_SID;
const TWILIO_AUTH_TOKEN =
  process.env.TWILIO_AUTH_TOKEN;
const TWILIO_FROM_NUMBER =
  process.env.TWILIO_FROM_NUMBER;
const TWILIO_DEFAULT_EMPLOYEE_PHONE =
  process.env.TWILIO_DEFAULT_EMPLOYEE_PHONE ||
  process.env.TWILIO_VERIFIED_PHONE_NUMBER ||
  "9717085544";
const APPROVAL_WINDOW_MINUTES =
  Number(process.env.APPROVAL_WINDOW_MINUTES) ||
  30;
const EMAIL_USER =
  process.env.EMAIL_USER;
const EMAIL_PASS =
  process.env.EMAIL_PASS;
const PUBLIC_BASE_URL =
  process.env.PUBLIC_BASE_URL;
const twilioClient =
  TWILIO_ACCOUNT_SID &&
  TWILIO_AUTH_TOKEN
    ? twilio(
      TWILIO_ACCOUNT_SID,
      TWILIO_AUTH_TOKEN
    )
    : null;
const emailTransporter =
  EMAIL_USER &&
  EMAIL_PASS
    ? nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: EMAIL_USER,
        pass: EMAIL_PASS,
      },
    })
    : null;

// ==========================================
// CORS
// ==========================================

app.set("trust proxy", 1);

app.use(
  cors((req, callback) => {
    const origin =
      req.headers.origin;
    const allowed =
      isAllowedOrigin(origin) ||
      isSameRequestOrigin(req, origin);

    callback(
      allowed
        ? null
        : new Error("Not allowed by CORS"),
      {
        origin:
          allowed,
        methods:
          ["GET", "POST", "PUT", "DELETE"],
        allowedHeaders:
          ["Content-Type", "Authorization", "X-Company-Id"],
      }
    );
  })
);

app.use(express.json({
  limit: "50mb",
}));

app.use(express.urlencoded({
  extended: true,
}));

// ==========================================
// EXTRA CORS FIX
// ==========================================

app.use((req, res, next) => {

  const origin = req.headers.origin;

  if (
    isAllowedOrigin(origin) ||
    isSameRequestOrigin(req, origin)
  ) {

    res.header(
      "Access-Control-Allow-Origin",
      origin
    );
  }

  res.header(
    "Access-Control-Allow-Headers",
    "*"
  );

  res.header(
    "Access-Control-Allow-Methods",
    "*"
  );

  next();
});

// ==========================================
// MONGODB
// ==========================================

mongoose.set("bufferCommands", false);

mongoose.connect(
  process.env.MONGO_URI,
  {
    serverSelectionTimeoutMS: 5000,
  }
)

.then(() => {

  console.log(
    "MongoDB Connected"
  );

  ensureMongoIndexes();
})

.catch((error) => {

  console.log(
    "Mongo Error:",
    error
  );

});

// ==========================================
// SCHEMA
// ==========================================

const createCompanyId = () =>
  `co_${Date.now().toString(36)}_${crypto.randomBytes(4).toString("hex")}`;

const hashPassword = (password, salt = crypto.randomBytes(16).toString("hex")) => {
  const hash =
    crypto
      .pbkdf2Sync(password, salt, 120000, 64, "sha512")
      .toString("hex");

  return `${salt}:${hash}`;
};

const verifyPassword = (password, stored = "") => {
  const [salt, hash] =
    stored.split(":");

  if (!salt || !hash) {
    return false;
  }

  const candidate =
    hashPassword(password, salt).split(":")[1];

  return crypto.timingSafeEqual(
    Buffer.from(candidate),
    Buffer.from(hash)
  );
};

const companySchema =
  new mongoose.Schema(
    {
      companyId: {
        type: String,
        required: true,
        unique: true,
        index: true,
      },
      companyName: {
        type: String,
        required: true,
      },
      adminName: {
        type: String,
        required: true,
      },
      email: {
        type: String,
        required: true,
        unique: true,
        lowercase: true,
        index: true,
      },
      passwordHash: {
        type: String,
        required: true,
      },
      adminDashboardPasswordHash: {
        type: String,
        default: "",
      },
      employeePasswordHash: {
        type: String,
        default: "",
      },
      logo: {
        type: String,
        default: "/logo192.png",
      },
      themeColor: {
        type: String,
        default: "#2563eb",
      },
    },
    {
      timestamps: true,
    }
  );

const Company =
  mongoose.model(
    "Company",
    companySchema
  );

const visitorSchema =
  new mongoose.Schema({

    companyId: {
      type: String,
      default: DEFAULT_COMPANY_ID,
      index: true,
    },

    mobile: String,

    role: String,

    visitorType: String,

    country: String,

    name: String,

    email: String,

    company: String,

    purpose: String,

    address: String,

    department: String,

    vehicleNumber: String,

    photo: String,

    packageType: String,

    expectedDuration: String,

    positionAppliedFor: String,

    serviceType: String,

    passId: String,

    aadhaarCard: String,

    birthCertificate: String,

    governmentId: String,

    passport: String,

    resume: String,

    customAnswers: Object,

    meetPerson: String,

    assignedRoom: String,

    assignedRoomName: String,

    assignedRoomNumber: String,

    assignedRoomFloor: String,

    repeatVisitor: {
      type: Boolean,
      default: false,
    },

    previousVisitCount: {
      type: Number,
      default: 0,
    },

    lastVisitAt: Date,

    entryTime: String,

    stayUntilTime: String,

    checkoutToken: String,

    checkoutQrPayload: String,

    visitorId: String,

    approvalRequestedAt: Date,

    approvalDeadlineAt: Date,

    approvalReminderSentAt: Date,

    approvalReminderStatus: {
      sent: Boolean,
      sid: String,
      reason: String,
    },

    checkedOutAt: Date,

    exitTime: String,

    visitDurationMinutes: Number,

    visitDurationText: String,

    checkoutSmsStatus: {
      sent: Boolean,
      sid: String,
      reason: String,
    },

    checkoutFeedback: {
      experienceRating: String,
      meetingSuccessful: String,
      staffHelpful: String,
      waitingTime: String,
      suggestions: String,
      submittedAt: Date,
    },

    guests: String,

    signature: String,

    status: {

      type: String,

      default: "Pending",
    },

    createdAt: {

      type: Date,

      default: Date.now,
    },
  });

const Visitor =
  mongoose.model(
    "Visitor",
    visitorSchema
  );

const liveClients = new Set();

const sendLiveEvent = (eventName, payload = {}) => {

  const data = JSON.stringify({
    event: eventName,
    payload,
    timestamp: new Date().toISOString(),
  });

  liveClients.forEach((client) => {
    client.write(`event: ${eventName}\n`);
    client.write(`data: ${data}\n\n`);
  });
};

const readJsonBackup = (filePath, fallback = []) => {
  try {
    if (!fs.existsSync(filePath)) {
      return fallback;
    }

    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (error) {
    return fallback;
  }
};

const writeJsonBackup = (filePath, data) => {
  fs.writeFileSync(
    filePath,
    JSON.stringify(data, null, 2)
  );

  return data;
};

const makeBackupRecord = (data) => ({
  _id:
    data._id?.toString?.() ||
    crypto.randomBytes(12).toString("hex"),
  ...data,
  createdAt:
    data.createdAt ||
    new Date().toISOString(),
  updatedAt:
    new Date().toISOString(),
});

const readCompanyBackup = () =>
  readJsonBackup(COMPANY_BACKUP_FILE, []);

const writeCompanyBackup = (companies) =>
  writeJsonBackup(
    COMPANY_BACKUP_FILE,
    Array.from(
      new Map(
        (companies || [])
          .filter((company) => company.email && company.companyId)
          .map((company) => [
            company.email.toLowerCase(),
            company,
          ])
      ).values()
    )
  );

const findBackupCompanyByEmail = (email) =>
  readCompanyBackup().find(
    (company) => company.email?.toLowerCase() === email?.toLowerCase()
  ) || null;

const saveBackupCompany = (company) => {
  const companies =
    readCompanyBackup();
  const nextCompanies =
    companies.filter(
      (item) => item.email?.toLowerCase() !== company.email?.toLowerCase()
    );

  return writeCompanyBackup([
    ...nextCompanies,
    {
      ...company,
      updatedAt: new Date().toISOString(),
    },
  ]);
};

const removeCompanyFromBackupFile = (filePath, companyId) => {
  const records =
    readJsonBackup(filePath, []);

  if (!Array.isArray(records)) {
    return;
  }

  writeJsonBackup(
    filePath,
    records.filter(
      (record) => (record.companyId || DEFAULT_COMPANY_ID) !== companyId
    )
  );
};

const resetCompanyWorkspaceData = async (companyId, companyName) => {
  if (!companyId) {
    return;
  }

  removeCompanyFromBackupFile(VISITOR_BACKUP_FILE, companyId);
  removeCompanyFromBackupFile(EMPLOYEE_BACKUP_FILE, companyId);
  removeCompanyFromBackupFile(EARLY_ACCESS_BACKUP_FILE, companyId);
  removeCompanyFromBackupFile(ROOM_BACKUP_FILE, companyId);
  removeCompanyFromBackupFile(ANNOUNCEMENT_BACKUP_FILE, companyId);

  const settingsBackup =
    readSettingsBackupFile();

  if (isMultiCompanySettingsBackup(settingsBackup)) {
    delete settingsBackup.companies[companyId];
    writeJsonBackup(SETTINGS_BACKUP_FILE, settingsBackup);
  }

  if (mongoose.connection.readyState === 1) {
    await Promise.allSettled([
      Visitor.deleteMany({ companyId }),
      Employee.deleteMany({ companyId }),
      EarlyAccessPass.deleteMany({ companyId }),
      MeetingRoom.deleteMany({ companyId }),
      Announcement.deleteMany({ companyId }),
      SystemSettings.deleteMany({ companyId }),
    ]);
  }

  await saveSystemSettings(
    {
      branding: {
        ...DEFAULT_SYSTEM_SETTINGS.branding,
        companyName,
      },
    },
    companyId
  );
};

const writeAuditLog = async ({
  companyId = DEFAULT_COMPANY_ID,
  action,
  actor = "System",
  entityType = "",
  entityId = "",
  message = "",
  metadata = {},
}) => {
  try {
    if (mongoose.connection.readyState !== 1) {
      const logs =
        readJsonBackup(AUDIT_BACKUP_FILE, []);
      const log =
        makeBackupRecord({
          action,
          companyId,
          actor,
          entityType,
          entityId:
            entityId?.toString?.() ||
            entityId ||
            "",
          message,
          metadata,
        });

      writeJsonBackup(
        AUDIT_BACKUP_FILE,
        [log, ...logs].slice(0, 500)
      );

      return log;
    }

    const log =
      await AuditLog.create({
        companyId,
        action,
        actor,
        entityType,
        entityId:
          entityId?.toString?.() ||
          entityId ||
          "",
        message,
        metadata,
      });

    sendLiveEvent(
      "audit-updated",
      {
        action,
        entityId:
          entityId?.toString?.() ||
          entityId ||
          "",
      }
    );

    return log;
  } catch (error) {
    console.log("AUDIT LOG ERROR:", error.message);
    return null;
  }
};

const employeeSchema =
  new mongoose.Schema(
    {
      companyId: {
        type: String,
        default: DEFAULT_COMPANY_ID,
        index: true,
      },
      name: {
        type: String,
        required: true,
      },

      key: {
        type: String,
        required: true,
      },

      phone: {
        type: String,
        required: true,
      },

      email: {
        type: String,
        default: "",
      },

      department: {
        type: String,
        default: "",
      },

      designation: {
        type: String,
        default: "",
      },

      usualStayUntilTime: {
        type: String,
        default: "",
      },

      availability: {
        type: String,
        enum: [
          "Available",
          "Busy",
          "In Meeting",
          "Out of Office",
        ],
        default: "Available",
      },
    },
    {
      timestamps: true,
    }
  );

employeeSchema.index(
  {
    companyId: 1,
    key: 1,
  },
  {
    unique: true,
  }
);

const Employee =
  mongoose.model(
    "Employee",
    employeeSchema
  );

const ensureMongoIndexes = async () => {
  try {
    const indexes =
      await Employee.collection.indexes();
    const oldEmployeeKeyIndex =
      indexes.find((index) => index.name === "key_1");

    if (oldEmployeeKeyIndex) {
      await Employee.collection.dropIndex("key_1");
      console.log("Removed old employee key index");
    }

    await Employee.collection.createIndex(
      {
        companyId: 1,
        key: 1,
      },
      {
        unique: true,
        name: "company_employee_key",
      }
    );

    const settingsIndexes =
      await mongoose.connection
        .collection("systemsettings")
        .indexes()
        .catch(() => []);
    const oldSettingsSingletonIndex =
      settingsIndexes.find((index) => index.name === "singleton_1");

    if (oldSettingsSingletonIndex) {
      await mongoose.connection
        .collection("systemsettings")
        .dropIndex("singleton_1");
      console.log("Removed old settings singleton index");
    }
  } catch (error) {
    console.log("INDEX SETUP WARNING:", error.message);
  }
};

const meetingRoomSchema =
  new mongoose.Schema(
    {
      companyId: {
        type: String,
        default: DEFAULT_COMPANY_ID,
        index: true,
      },
      name: {
        type: String,
        required: true,
      },
      roomNumber: {
        type: String,
        required: true,
      },
      floor: {
        type: String,
        default: "",
      },
      capacity: {
        type: Number,
        default: 4,
      },
      status: {
        type: String,
        enum: ["Available", "Occupied", "Maintenance"],
        default: "Available",
      },
      notes: String,
    },
    {
      timestamps: true,
    }
  );

const MeetingRoom =
  mongoose.model(
    "MeetingRoom",
    meetingRoomSchema
  );

const announcementSchema =
  new mongoose.Schema(
    {
      companyId: {
        type: String,
        default: DEFAULT_COMPANY_ID,
        index: true,
      },
      title: {
        type: String,
        required: true,
      },
      message: {
        type: String,
        required: true,
      },
      priority: {
        type: String,
        enum: ["Info", "Important", "Urgent"],
        default: "Info",
      },
      active: {
        type: Boolean,
        default: true,
      },
      expiresAt: Date,
    },
    {
      timestamps: true,
    }
  );

const Announcement =
  mongoose.model(
    "Announcement",
    announcementSchema
  );

const auditLogSchema =
  new mongoose.Schema(
    {
      companyId: {
        type: String,
        default: DEFAULT_COMPANY_ID,
        index: true,
      },
      action: {
        type: String,
        required: true,
      },
      actor: {
        type: String,
        default: "System",
      },
      entityType: String,
      entityId: String,
      message: String,
      metadata: Object,
    },
    {
      timestamps: true,
    }
  );

const AuditLog =
  mongoose.model(
    "AuditLog",
    auditLogSchema
  );

const DEFAULT_SYSTEM_SETTINGS = {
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
    roomUtilizationAnalytics: true,
    repeatVisitorAnalytics: true,
    visitorSatisfactionAnalytics: true,
    showEmployeeStatusInForm: true,
    specialPurposePage: true,
  },
};

const mergeSettings = (base, updates) => {
  const output = {
    ...base,
  };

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
};

const settingsSchema =
  new mongoose.Schema(
    {
      singleton: {
        type: String,
        default: "system",
      },
      companyId: {
        type: String,
        default: DEFAULT_COMPANY_ID,
        index: true,
      },
      config: {
        type: Object,
        default: DEFAULT_SYSTEM_SETTINGS,
      },
    },
    {
      timestamps: true,
    }
  );

settingsSchema.index(
  {
    companyId: 1,
    singleton: 1,
  },
  {
    unique: true,
  }
);

const SystemSettings =
  mongoose.model(
    "SystemSettings",
    settingsSchema
  );

const earlyAccessSchema =
  new mongoose.Schema(
    {
      companyId: {
        type: String,
        default: DEFAULT_COMPANY_ID,
        index: true,
      },
      name: {
        type: String,
        required: true,
      },

      mobile: {
        type: String,
        required: true,
      },

      email: String,

      company: String,

      purpose: {
        type: String,
        required: true,
      },

      meetPerson: {
        type: String,
        required: true,
      },

      hostName: String,

      startDate: String,

      expiryDate: String,

      visitDate: {
        type: String,
        required: true,
      },

      visitTime: {
        type: String,
        required: true,
      },

      instructions: String,

      passCode: {
        type: String,
        required: true,
        unique: true,
      },

      passUrl: String,

      qrPayload: String,

      status: {
        type: String,
        default: "Scheduled",
      },

      smsStatus: {
        sent: Boolean,
        sid: String,
        reason: String,
      },

      emailStatus: {
        sent: Boolean,
        messageId: String,
        reason: String,
      },

      checkedInAt: Date,

      expiresAt: Date,
    },
    {
      timestamps: true,
    }
  );

const EarlyAccessPass =
  mongoose.model(
    "EarlyAccessPass",
    earlyAccessSchema
  );

// ==========================================
// TWILIO SMS
// ==========================================

if (!twilioClient || !TWILIO_FROM_NUMBER) {

  console.log(
    "TWILIO SMS NOT READY: set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM_NUMBER"
  );

} else {

  console.log(
    "TWILIO SMS READY"
  );
}

if (!emailTransporter) {

  console.log(
    "EMAIL INVITES NOT READY: set EMAIL_USER and EMAIL_PASS"
  );

} else {

  console.log(
    "EMAIL INVITES READY"
  );
}

// ==========================================
// DEFAULT EMPLOYEES
// ==========================================

const defaultEmployees = [
  {
    name: "Rihaan",
    key: "rihaan",
    phone: TWILIO_DEFAULT_EMPLOYEE_PHONE,
    email: "rihaangupta8@gmail.com",
    department: "Administration",
    designation: "Host",
    availability: "Available",
  },
  {
    name: "Rihaan Gupta",
    key: "rihaangupta",
    phone: TWILIO_DEFAULT_EMPLOYEE_PHONE,
    email: "rihaanguptax@gmail.com",
    department: "Operations",
    designation: "Manager",
    availability: "Available",
  },
  {
    name: "Rihaan Gupta SNS",
    key: "rihaanguptasns",
    phone: TWILIO_DEFAULT_EMPLOYEE_PHONE,
    email: "rihaangupta8@gmail.com",
    department: "Security",
    designation: "Coordinator",
    availability: "Available",
  },
  {
    name: "Vihaan",
    key: "vihaan",
    phone: TWILIO_DEFAULT_EMPLOYEE_PHONE,
    email: "vihaang45@gmail.com",
    department: "Guest Relations",
    designation: "Executive",
    availability: "Available",
  },
  {
    name: "Priya",
    key: "priya",
    phone: TWILIO_DEFAULT_EMPLOYEE_PHONE,
    email: "priyankag0802@gmail.com",
    department: "HR",
    designation: "HR Lead",
    availability: "Available",
  },
  {
    name: "Saurabh",
    key: "saurabh",
    phone: TWILIO_DEFAULT_EMPLOYEE_PHONE,
    email: "guptasaurabh@gmail.com",
    department: "Leadership",
    designation: "Director",
    availability: "Available",
  },
].filter((employee) => employee.phone);

const createEmployeeKey = (name) => {

  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "");
};

const normalizeEmployeeRecord = (employee) => {

  const name =
    employee.name?.toString().trim() || "";

  const key =
    employee.key || createEmployeeKey(name);

  const phone =
    normalizePhone(employee.phone);

  const email =
    employee.email?.toString().trim().toLowerCase() ||
    defaultEmployees.find((item) => item.key === key)?.email ||
    "";

  const defaultEmployee =
    defaultEmployees.find((item) => item.key === key) || {};

  const availabilityOptions = [
    "Available",
    "Busy",
    "In Meeting",
    "Out of Office",
  ];

  const availability =
    availabilityOptions.includes(employee.availability)
      ? employee.availability
      : defaultEmployee.availability || "Available";

  return {
    _id:
      employee._id?.toString() ||
      key,
    companyId:
      employee.companyId || DEFAULT_COMPANY_ID,
    name,
    key,
    phone,
    email,
    department:
      employee.department?.toString().trim() ||
      defaultEmployee.department ||
      "",
    designation:
      employee.designation?.toString().trim() ||
      defaultEmployee.designation ||
      "",
    usualStayUntilTime:
      employee.usualStayUntilTime?.toString().trim() ||
      defaultEmployee.usualStayUntilTime ||
      "",
    availability,
    createdAt:
      employee.createdAt ||
      new Date().toISOString(),
    updatedAt:
      employee.updatedAt ||
      new Date().toISOString(),
    source:
      employee.source ||
      "local-backup",
  };
};

const readEmployeeBackup = () => {

  try {

    if (!fs.existsSync(EMPLOYEE_BACKUP_FILE)) {
      return [];
    }

    const data =
      JSON.parse(
        fs.readFileSync(EMPLOYEE_BACKUP_FILE, "utf8")
      );

    return Array.isArray(data)
      ? data
          .map(normalizeEmployeeRecord)
          .filter((employee) => employee.name && employee.phone)
      : [];

  } catch (error) {

    console.log("EMPLOYEE BACKUP READ ERROR:", error);
    return [];
  }
};

const writeEmployeeBackup = (employees) => {

  const uniqueEmployees =
    Array.from(
      new Map(
        employees
          .map(normalizeEmployeeRecord)
          .filter((employee) => employee.name && employee.phone)
          .map((employee) => [
            `${employee.companyId || DEFAULT_COMPANY_ID}:${employee.key}`,
            {
              ...employee,
              _id: employee._id || employee.key,
            },
          ])
      ).values()
    ).sort((a, b) => a.name.localeCompare(b.name));

  fs.writeFileSync(
    EMPLOYEE_BACKUP_FILE,
    JSON.stringify(uniqueEmployees, null, 2)
  );

  return uniqueEmployees;
};

const getBackupEmployees = () => {

  const backup =
    readEmployeeBackup();

  if (backup.length > 0) {
    return backup;
  }

  return writeEmployeeBackup(defaultEmployees);
};

const syncBackupEmployeesToMongo = async (employees, companyId = DEFAULT_COMPANY_ID) => {

  if (mongoose.connection.readyState !== 1) {
    return;
  }

  await Promise.all(
    employees.map((employee) =>
      Employee.findOneAndUpdate(
        {
          companyId,
          key: employee.key,
        },
        {
          companyId,
          name: employee.name,
          key: employee.key,
          phone: normalizePhone(employee.phone),
          email: employee.email || "",
          department: employee.department || "",
          designation: employee.designation || "",
          usualStayUntilTime: employee.usualStayUntilTime || "",
          availability: employee.availability || "Available",
        },
        {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        }
      )
    )
  );
};

const getEmployees = async (companyId = DEFAULT_COMPANY_ID) => {

  if (mongoose.connection.readyState !== 1) {

    return getBackupEmployees()
      .filter((employee) =>
        (employee.companyId || DEFAULT_COMPANY_ID) === companyId
      );
  }

  if (companyId === DEFAULT_COMPANY_ID) {
    const backupEmployees =
      getBackupEmployees();

    await syncBackupEmployeesToMongo(backupEmployees, companyId);
  }

  const employees =
    await Employee.find({
      companyId,
    })
      .sort({
        name: 1,
      });

  if (employees.length > 0) {

    if (TWILIO_DEFAULT_EMPLOYEE_PHONE) {

      await Promise.all(
        employees
          .filter((employee) => !employee.phone)
          .map((employee) =>
            Employee.findByIdAndUpdate(
              employee._id,
              {
                phone:
                  normalizePhone(TWILIO_DEFAULT_EMPLOYEE_PHONE),
              },
              {
                new: true,
              }
            )
          )
      );

      const updatedEmployees =
        await Employee.find({
          companyId,
        })
        .sort({
          name: 1,
        });

      writeEmployeeBackup(updatedEmployees);
      return updatedEmployees;
    }

    writeEmployeeBackup(employees);
    return employees;
  }

  if (companyId === DEFAULT_COMPANY_ID && defaultEmployees.length > 0) {

    await Employee.insertMany(
      defaultEmployees.map((employee) => ({
        ...employee,
        companyId,
      })),
      {
        ordered: false,
      }
    ).catch(() => {});
  }

  const seededEmployees =
    await Employee.find({
      companyId,
    })
    .sort({
      name: 1,
    });

  writeEmployeeBackup(seededEmployees);
  return seededEmployees;
};

const getEmployeeByKey = async (key, companyId = DEFAULT_COMPANY_ID) => {

  const cleanKey =
    key?.toString().trim().toLowerCase();

  if (!cleanKey) {
    return null;
  }

  if (mongoose.connection.readyState === 1) {

    const employee =
      await Employee.findOne({
        companyId,
        key: cleanKey,
      });

    if (employee) {
      return employee;
    }
  }

  return (
    getBackupEmployees().find(
      (item) =>
        (item.companyId || DEFAULT_COMPANY_ID) === companyId &&
        item.key === cleanKey
    ) ||
    (
      companyId === DEFAULT_COMPANY_ID
        ? defaultEmployees.find((item) => item.key === cleanKey)
        : null
    ) ||
    null
  );
};

const updateEmployeeAvailabilityByKey = async (key, availability, companyId = DEFAULT_COMPANY_ID) => {
  const cleanKey =
    key?.toString().trim().toLowerCase();

  const allowedStatuses = [
    "Available",
    "Busy",
    "In Meeting",
    "Out of Office",
  ];

  if (!cleanKey || !allowedStatuses.includes(availability)) {
    return null;
  }

  let employee = null;

  if (mongoose.connection.readyState === 1) {
    employee =
      await Employee.findOneAndUpdate(
        {
          companyId,
          key: cleanKey,
        },
        {
          availability,
        },
        {
          new: true,
        }
      );
  } else {
    const backupEmployees =
      getBackupEmployees();
    const nextEmployees =
      backupEmployees.map((item) => {
        if (
          (item.companyId || DEFAULT_COMPANY_ID) !== companyId ||
          item.key !== cleanKey
        ) {
          return item;
        }

        employee =
          normalizeEmployeeRecord({
            ...item,
            availability,
          });
        return employee;
      });

    writeEmployeeBackup(nextEmployees);
  }

  if (employee) {
    sendLiveEvent(
      "employees-updated",
      {
        employee,
      }
    );
  }

  return employee;
};

const updateEmployeeUsualStayUntilByKey = async (key, usualStayUntilTime, companyId = DEFAULT_COMPANY_ID) => {
  const cleanKey =
    key?.toString().trim().toLowerCase();
  const cleanTime =
    usualStayUntilTime?.toString().trim() || "";

  if (!cleanKey || !cleanTime) {
    return null;
  }

  let employee = null;

  if (mongoose.connection.readyState === 1) {
    employee =
      await Employee.findOneAndUpdate(
        {
          companyId,
          key: cleanKey,
        },
        {
          usualStayUntilTime: cleanTime,
        },
        {
          new: true,
        }
      );
  } else {
    const backupEmployees =
      getBackupEmployees();
    const nextEmployees =
      backupEmployees.map((item) => {
        if (
          (item.companyId || DEFAULT_COMPANY_ID) !== companyId ||
          item.key !== cleanKey
        ) {
          return item;
        }

        employee =
          normalizeEmployeeRecord({
            ...item,
            usualStayUntilTime: cleanTime,
          });
        return employee;
      });

    writeEmployeeBackup(nextEmployees);
  }

  if (employee) {
    sendLiveEvent(
      "employees-updated",
      {
        employee,
      }
    );
  }

  return employee;
};

const ensureEmployeeFromVisitor = async (visitor) => {
  const companyId =
    visitor.companyId || DEFAULT_COMPANY_ID;
  const name =
    visitor.name?.toString().trim() || "";
  const key =
    createEmployeeKey(name);

  if (!name || !key) {
    return null;
  }

  const existing =
    await getEmployeeByKey(key, companyId);

  if (existing) {
    return existing;
  }

  const employeeData =
    normalizeEmployeeRecord({
      companyId,
      name,
      key,
      phone:
        visitor.mobile ||
        TWILIO_DEFAULT_EMPLOYEE_PHONE ||
        "",
      email:
        visitor.email || "",
      department:
        visitor.department || "",
      designation:
        "Employee",
      usualStayUntilTime:
        visitor.stayUntilTime || "",
      availability:
        "Available",
      source:
        "employee-self-registration",
    });

  if (mongoose.connection.readyState === 1) {
    try {
      await Employee.create({
        companyId,
        name: employeeData.name,
        key: employeeData.key,
        phone: employeeData.phone || normalizePhone(TWILIO_DEFAULT_EMPLOYEE_PHONE),
        email: employeeData.email,
        department: employeeData.department,
        designation: employeeData.designation,
        usualStayUntilTime: employeeData.usualStayUntilTime,
        availability: employeeData.availability,
      });
    } catch (error) {
      if (error.code !== 11000) {
        throw error;
      }
    }
  }

  const backupEmployees =
    getBackupEmployees();

  if (
    !backupEmployees.some(
      (employee) =>
        (employee.companyId || DEFAULT_COMPANY_ID) === companyId &&
        employee.key === key
    )
  ) {
    writeEmployeeBackup([
      ...backupEmployees,
      employeeData,
    ]);
  }

  await writeAuditLog({
    companyId:
      visitor.companyId || DEFAULT_COMPANY_ID,
    action: "Employee Added",
    actor: "Self Registration",
    entityType: "Employee",
    entityId: employeeData._id,
    message: `${name} was auto-registered from employee check-in`,
  });

  sendLiveEvent(
    "employees-updated",
    {
      employee: employeeData,
    }
  );

  return employeeData;
};

const isValidEmail = (email) => {

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
};

const isMultiCompanySettingsBackup = (data) =>
  Boolean(
    data &&
    data.__multiCompanySettings === true &&
    data.companies &&
    typeof data.companies === "object"
  );

const readSettingsBackupFile = () => {
  try {
    if (!fs.existsSync(SETTINGS_BACKUP_FILE)) {
      return {
        __multiCompanySettings: true,
        companies: {},
      };
    }

    return JSON.parse(
      fs.readFileSync(SETTINGS_BACKUP_FILE, "utf8")
    );
  } catch (error) {
    console.log("SETTINGS BACKUP READ ERROR:", error);
    return {
      __multiCompanySettings: true,
      companies: {},
    };
  }
};

const readSettingsBackup = (companyId = DEFAULT_COMPANY_ID) => {
  const data =
    readSettingsBackupFile();

  if (isMultiCompanySettingsBackup(data)) {
    return mergeSettings(
      DEFAULT_SYSTEM_SETTINGS,
      data.companies[companyId] || {}
    );
  }

  return companyId === DEFAULT_COMPANY_ID
    ? mergeSettings(DEFAULT_SYSTEM_SETTINGS, data)
    : DEFAULT_SYSTEM_SETTINGS;
};

const writeSettingsBackup = (settings, companyId = DEFAULT_COMPANY_ID) => {
  const merged =
    mergeSettings(DEFAULT_SYSTEM_SETTINGS, settings);
  const data =
    readSettingsBackupFile();
  const companies =
    isMultiCompanySettingsBackup(data)
      ? data.companies
      : {
        [DEFAULT_COMPANY_ID]:
          mergeSettings(DEFAULT_SYSTEM_SETTINGS, data),
      };

  fs.writeFileSync(
    SETTINGS_BACKUP_FILE,
    JSON.stringify(
      {
        __multiCompanySettings: true,
        companies: {
          ...companies,
          [companyId]: merged,
        },
      },
      null,
      2
    )
  );

  return merged;
};

const getSystemSettings = async (companyId = DEFAULT_COMPANY_ID) => {
  if (mongoose.connection.readyState !== 1) {
    return readSettingsBackup(companyId);
  }

  const backup =
    readSettingsBackup(companyId);

  const record =
    await SystemSettings.findOneAndUpdate(
      {
        companyId,
        singleton: "system",
      },
      {
        $setOnInsert: {
          companyId,
          config:
            companyId === DEFAULT_COMPANY_ID
              ? backup
              : {
                ...DEFAULT_SYSTEM_SETTINGS,
                branding: {
                  ...DEFAULT_SYSTEM_SETTINGS.branding,
                },
              },
        },
      },
      {
        upsert: true,
        new: true,
      }
    );

  const settings =
    mergeSettings(DEFAULT_SYSTEM_SETTINGS, record.config || {});

  writeSettingsBackup(settings, companyId);
  return settings;
};

const saveSystemSettings = async (updates, companyId = DEFAULT_COMPANY_ID) => {
  const current =
    await getSystemSettings(companyId);

  const settings =
    writeSettingsBackup(
      mergeSettings(current, updates),
      companyId
    );

  if (mongoose.connection.readyState === 1) {
    await SystemSettings.findOneAndUpdate(
      {
        companyId,
        singleton: "system",
      },
      {
        companyId,
        singleton: "system",
        config: settings,
      },
      {
        upsert: true,
        new: true,
      }
    );
  }

  return settings;
};

const getDateRange = (range = "daily") => {
  const now =
    new Date();

  const start =
    new Date(now);

  if (range === "weekly") {
    start.setDate(now.getDate() - 6);
  } else if (range === "monthly") {
    start.setDate(now.getDate() - 29);
  }

  start.setHours(0, 0, 0, 0);

  return {
    start,
    end: now,
  };
};

const buildVisitorQuery = (query = {}, companyId = DEFAULT_COMPANY_ID) => {
  const filters = [
    companyId === DEFAULT_COMPANY_ID
      ? {
        $or: [
          { companyId },
          { companyId: { $exists: false } },
          { companyId: "" },
        ],
      }
      : {
        companyId,
      },
  ];

  if (query.search) {
    const searchRegex =
      new RegExp(query.search, "i");

    filters.push({
      $or: [
        { name: searchRegex },
        { mobile: searchRegex },
        { company: searchRegex },
        { purpose: searchRegex },
        { meetPerson: searchRegex },
        { status: searchRegex },
      ],
    });
  }

  if (query.name) {
    filters.push({
      name: new RegExp(query.name, "i"),
    });
  }

  if (query.phone) {
    filters.push({
      mobile: new RegExp(query.phone, "i"),
    });
  }

  if (query.company) {
    filters.push({
      company: new RegExp(query.company, "i"),
    });
  }

  if (query.employee) {
    filters.push({
      meetPerson: query.employee,
    });
  }

  if (query.status) {
    filters.push({
      status: query.status,
    });
  }

  if (query.date) {
    const start =
      new Date(`${query.date}T00:00:00.000`);
    const end =
      new Date(`${query.date}T23:59:59.999`);

    if (!Number.isNaN(start.getTime())) {
      filters.push({
        createdAt: {
          $gte: start,
          $lte: end,
        },
      });
    }
  }

  return filters.length > 0
    ? {
      $and: filters,
    }
    : {};
};

const getFilteredVisitors = async (query = {}, companyId = DEFAULT_COMPANY_ID) => {
  if (mongoose.connection.readyState === 1) {
    return Visitor.find(buildVisitorQuery(query, companyId))
      .sort({
        createdAt: -1,
      });
  }

  let visitors =
    readVisitorBackup().filter((visitor) =>
      (visitor.companyId || DEFAULT_COMPANY_ID) === companyId
    );

  const text =
    (query.search || "").toLowerCase();

  if (text) {
    visitors = visitors.filter((visitor) =>
      [
        visitor.name,
        visitor.mobile,
        visitor.company,
        visitor.meetPerson,
        visitor.status,
      ]
        .join(" ")
        .toLowerCase()
        .includes(text)
    );
  }

  if (query.status) {
    visitors =
      visitors.filter((visitor) => visitor.status === query.status);
  }

  if (query.employee) {
    visitors =
      visitors.filter((visitor) => visitor.meetPerson === query.employee);
  }

  if (query.date) {
    visitors =
      visitors.filter((visitor) =>
        new Date(visitor.createdAt).toISOString().slice(0, 10) === query.date
      );
  }

  return visitors;
};

const buildReportSummary = (visitors = []) => {
  const checkedOut =
    visitors.filter((visitor) => visitor.status === "Checked Out");

  const repeatVisitors =
    visitors.filter((visitor) => visitor.repeatVisitor);

  const ratings =
    visitors
      .map((visitor) => Number(visitor.checkoutFeedback?.experienceRating))
      .filter((rating) => Number.isFinite(rating) && rating > 0);

  const averageRating =
    ratings.length
      ? (
        ratings.reduce((total, rating) => total + rating, 0) /
        ratings.length
      ).toFixed(1)
      : "0.0";

  return {
    total: visitors.length,
    approved:
      visitors.filter((visitor) => visitor.status === "Approved").length,
    pending:
      visitors.filter((visitor) =>
        ["Pending", "No Response Yet", "Waiting"].includes(visitor.status)
      ).length,
    rejected:
      visitors.filter((visitor) => visitor.status === "Rejected").length,
    checkedOut:
      checkedOut.length,
    repeatVisitors:
      repeatVisitors.length,
    averageRating,
    activeInside:
      visitors.filter((visitor) =>
        !["Rejected", "Checked Out"].includes(visitor.status)
      ).length,
    averageDuration:
      (() => {
        const durations =
          visitors
            .map((visitor) => Number(visitor.visitDurationMinutes))
            .filter((value) => Number.isFinite(value) && value > 0);

        return durations.length
          ? Math.round(
            durations.reduce((total, value) => total + value, 0) /
              durations.length
          )
          : 0;
      })(),
  };
};

const filterVisitorsByRange = (visitors, range) => {
  const { start, end } =
    getDateRange(range);

  return {
    start,
    end,
    visitors:
      visitors.filter((visitor) => {
        const createdAt =
          new Date(visitor.createdAt);
        return createdAt >= start && createdAt <= end;
      }),
  };
};

const formatReportDate = (date) =>
  new Date(date).toLocaleDateString(
    "en-IN",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }
  );

const normalizePhone = (phone) => {

  const rawPhone =
    phone?.toString().trim() || "";

  if (!rawPhone) {
    return "";
  }

  if (rawPhone.startsWith("+")) {
    return rawPhone.replace(/[^\d+]/g, "");
  }

  const digits =
    rawPhone.replace(/\D/g, "");

  if (digits.length === 10) {
    return `+91${digits}`;
  }

  if (digits.length > 10) {
    return `+${digits}`;
  }

  return "";
};

const isValidPhone = (phone) => {

  return /^\+[1-9]\d{9,14}$/.test(phone);
};

const sendVisitorSms = async (employee, visitor, req) => {

  if (!twilioClient || !TWILIO_FROM_NUMBER) {

    return {
      sent: false,
      reason: "Twilio is not configured",
    };
  }

  const toPhone =
    normalizePhone(employee?.phone);

  if (!toPhone) {

    return {
      sent: false,
      reason: "Employee phone number is missing or invalid",
    };
  }

  const message =
    buildVisitorApprovalMessage(
      visitor,
      req
    ).text;

  const fromPhone =
    normalizePhone(TWILIO_FROM_NUMBER);
  const defaultVerifiedPhone =
    normalizePhone(TWILIO_DEFAULT_EMPLOYEE_PHONE);
  const payload = {
      body: message,
      from: fromPhone,
      to: toPhone,
    };
  let result;
  let finalToPhone =
    toPhone;
  let fallbackUsed =
    false;

  try {
    result =
      await twilioClient.messages.create(payload);
  } catch (error) {
    const canRetryWithVerifiedDefault =
      defaultVerifiedPhone &&
      defaultVerifiedPhone !== toPhone &&
      /unverified|not a verified/i.test(error.message || "");

    if (!canRetryWithVerifiedDefault) {
      throw error;
    }

    finalToPhone =
      defaultVerifiedPhone;
    fallbackUsed =
      true;
    result =
      await twilioClient.messages.create({
        ...payload,
        to: defaultVerifiedPhone,
      });
  }

  return {
    sent: true,
    sid: result.sid,
    to: finalToPhone,
    fallbackUsed,
  };
};

const buildVisitorApprovalMessage = (visitor, req) => {

  const approveUrl =
    buildVisitorDecisionUrl(
      visitor,
      "approve",
      req
    );

  const rejectUrl =
    buildVisitorDecisionUrl(
      visitor,
      "reject",
      req
    );

  const text = [
    "New visitor arrived:",
    `Visitor ID: ${visitor.visitorId || visitor._id}`,
    `Name: ${visitor.name}`,
    `Company: ${visitor.company || "Not provided"}`,
    `Purpose: ${visitor.purpose}`,
    `Mobile: ${visitor.mobile}`,
    "",
    "Tap one option:",
    `Approve: ${approveUrl}`,
    `Reject: ${rejectUrl}`,
  ].join("\n");

  return {
    text,
    approveUrl,
    rejectUrl,
  };
};

const sendVisitorApprovalEmail = async (employee, visitor, req) => {

  if (!emailTransporter) {

    return {
      sent: false,
      reason: "Email is not configured",
    };
  }

  if (!employee?.email) {

    return {
      sent: false,
      reason: "Employee email is missing",
    };
  }

  if (!isValidEmail(employee.email)) {

    return {
      sent: false,
      reason: "Employee email is invalid",
    };
  }

  const approvalMessage =
    buildVisitorApprovalMessage(
      visitor,
      req
    );
  const toEmail =
    employee.email.trim().toLowerCase();

  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.5;color:#0f172a">
      <h2>New Visitor Approval Request</h2>
      <p>A visitor is waiting for your approval. Click one button below to update the dashboard status immediately.</p>
      <p><strong>Visitor ID:</strong> ${visitor.visitorId || visitor._id}</p>
      <p><strong>Name:</strong> ${visitor.name}</p>
      <p><strong>Company:</strong> ${visitor.company || "Not provided"}</p>
      <p><strong>Purpose:</strong> ${visitor.purpose}</p>
      <p><strong>Mobile:</strong> ${visitor.mobile}</p>
      <p style="margin-top:22px">
        <a href="${approvalMessage.approveUrl}" target="_blank" style="display:inline-block;padding:12px 18px;margin-right:10px;border-radius:10px;background:#16a34a;color:#ffffff;text-decoration:none;font-weight:bold">Approve Visitor</a>
        <a href="${approvalMessage.rejectUrl}" target="_blank" style="display:inline-block;padding:12px 18px;border-radius:10px;background:#dc2626;color:#ffffff;text-decoration:none;font-weight:bold">Reject Visitor</a>
      </p>
      <p>If a button does not open, use the direct links below:</p>
      <p><strong>Approve:</strong> <a href="${approvalMessage.approveUrl}" target="_blank">${approvalMessage.approveUrl}</a></p>
      <p><strong>Reject:</strong> <a href="${approvalMessage.rejectUrl}" target="_blank">${approvalMessage.rejectUrl}</a></p>
    </div>
  `;

  const info =
    await emailTransporter.sendMail({
      from: EMAIL_USER,
      to: toEmail,
      subject: `Visitor Approval Request - ${visitor.name}`,
      text: approvalMessage.text,
      html,
    });

  return {
    sent: true,
    messageId: info.messageId,
    to: toEmail,
  };
};

const sendApprovalReminderSms = async (employee, visitor) => {

  if (!twilioClient || !TWILIO_FROM_NUMBER) {

    return {
      sent: false,
      reason: "Twilio is not configured",
    };
  }

  if (!employee?.phone) {

    return {
      sent: false,
      reason: "Employee phone number is missing",
    };
  }

  const message = [
    "Reminder: A visitor approval request is still pending.",
    "Please approve or reject the request.",
    "",
    `Visitor: ${visitor.name}`,
    `Company: ${visitor.company || "Not provided"}`,
    `Purpose: ${visitor.purpose || "Not provided"}`,
    `Mobile: ${visitor.mobile || "Not provided"}`,
  ].join("\n");

  const result =
    await twilioClient.messages.create({
      body: message,
      from: normalizePhone(TWILIO_FROM_NUMBER),
      to: employee.phone,
    });

  return {
    sent: true,
    sid: result.sid,
  };
};

const sendCheckoutSms = async (employee, visitor) => {

  if (!twilioClient || !TWILIO_FROM_NUMBER) {

    return {
      sent: false,
      reason: "Twilio is not configured",
    };
  }

  if (!employee?.phone) {

    return {
      sent: false,
      reason: "Host phone number is missing",
    };
  }

  const message = [
    "Visitor checked out:",
    `Name: ${visitor.name}`,
    `Company: ${visitor.company || "Not provided"}`,
    `Purpose: ${visitor.purpose || "Not provided"}`,
    `Mobile: ${visitor.mobile}`,
    `Expected checkout: ${visitor.stayUntilTime || "Not set"}`,
    `Exit: ${visitor.exitTime || "Now"}`,
    `Duration: ${visitor.visitDurationText || "0 min"}`,
  ].join("\n");

  const result =
    await twilioClient.messages.create({
      body: message,
      from: normalizePhone(TWILIO_FROM_NUMBER),
      to: employee.phone,
    });

  return {
    sent: true,
    sid: result.sid,
  };
};

const generatePassCode = () => {

  return `EA-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
};

const getLocalNetworkIp = () => {
  const interfaces =
    os.networkInterfaces();

  for (const entries of Object.values(interfaces)) {
    for (const entry of entries || []) {
      if (
        entry.family === "IPv4" &&
        !entry.internal &&
        (
          entry.address.startsWith("192.168.") ||
          entry.address.startsWith("10.") ||
          /^172\.(1[6-9]|2\d|3[01])\./.test(entry.address)
        )
      ) {
        return entry.address;
      }
    }
  }

  return "";
};

const isLocalHostName = (host = "") =>
  /^(localhost|127\.0\.0\.1|\[::1\]|::1)(:\d+)?$/.test(host);

const getBaseUrl = (req) => {

  return `${req.protocol}://${req.get("host")}`;
};

const getReachableBackendBaseUrl = (req) => {
  const forwardedProto =
    req?.headers["x-forwarded-proto"]?.toString().split(",")[0];
  const forwardedHost =
    req?.headers["x-forwarded-host"]?.toString().split(",")[0];

  if (forwardedHost) {
    return `${forwardedProto || "http"}://${forwardedHost}`.replace(/\/$/, "");
  }

  const origin =
    req?.headers.origin?.toString();

  if (origin && !origin.includes("localhost") && !origin.includes("127.0.0.1")) {
    try {
      const url =
        new URL(origin);

      return `${url.protocol}//${url.hostname}:${PORT}`.replace(/\/$/, "");
    } catch (error) {
      // Fall back to request host or LAN IP below.
    }
  }

  const host =
    req?.get?.("host") || "";

  if (host && !isLocalHostName(host)) {
    return `${req.protocol || "http"}://${host}`.replace(/\/$/, "");
  }

  const lanIp =
    getLocalNetworkIp();

  if (lanIp) {
    return `http://${lanIp}:${PORT}`;
  }

  return `http://localhost:${PORT}`;
};

const getReachableClientBaseUrl = (req) => {
  const publicClientUrl =
    process.env.PUBLIC_CLIENT_URL?.toString().replace(/\/$/, "");

  if (publicClientUrl) {
    return publicClientUrl;
  }

  const origin =
    req?.headers.origin?.toString();

  if (origin && isAllowedOrigin(origin)) {
    if (origin.includes("localhost") || origin.includes("127.0.0.1")) {
      const lanIp =
        getLocalNetworkIp();

      return lanIp
        ? `http://${lanIp}:3000`
        : origin.replace(/\/$/, "");
    }

    return origin.replace(/\/$/, "");
  }

  const lanIp =
    getLocalNetworkIp();

  return lanIp
    ? `http://${lanIp}:3000`
    : "http://localhost:3000";
};

const getPublicBaseUrl = (req) => {

  return getReachableBackendBaseUrl(req).replace(/\/$/, "");
};

const getVisitorPassUrl = (visitor, req) => {
  const visitorId =
    visitor._id?.toString?.() || visitor._id;

  return `${getPublicBaseUrl(req)}/visitor/pass/${encodeURIComponent(visitorId)}`;
};

const getQrImageUrl = (payload, size = 220) => {

  return `https://api.qrserver.com/v1/create-qr-code/?size=${size}x${size}&data=${encodeURIComponent(payload || "")}`;
};

const normalizeEarlyAccess = (body) => {

  const startDate =
    body.startDate?.trim() ||
    body.visitDate?.trim() ||
    "";

  return {
    name: body.name?.trim() || "",
    mobile: normalizePhone(body.mobile),
    email: body.email?.trim().toLowerCase() || "",
    company: body.company?.trim() || "",
    purpose: body.purpose?.trim() || "",
    meetPerson: body.meetPerson?.trim() || "",
    startDate,
    expiryDate: body.expiryDate?.trim() || "",
    visitDate: startDate,
    visitTime: body.visitTime?.trim() || "",
    instructions: body.instructions?.trim() || "",
  };
};

const getEndOfDay = (dateString) => {

  if (!dateString) {
    return undefined;
  }

  const date =
    new Date(`${dateString}T23:59:59.999`);

  return Number.isNaN(date.getTime())
    ? undefined
    : date;
};

const expireDueEarlyAccessPasses = async () => {

  const now =
    new Date();

  if (mongoose.connection.readyState !== 1) {
    const passes =
      readJsonBackup(EARLY_ACCESS_BACKUP_FILE, []);
    const nextPasses =
      passes.map((pass) =>
        pass.status === "Scheduled" &&
        pass.expiresAt &&
        new Date(pass.expiresAt) <= now
          ? {
            ...pass,
            status: "Expired",
            updatedAt: now.toISOString(),
          }
          : pass
      );

    writeJsonBackup(EARLY_ACCESS_BACKUP_FILE, nextPasses);
    return;
  }

  const scheduledPasses =
    await EarlyAccessPass.find({
      status: "Scheduled",
      expiresAt: {
        $lte: now,
      },
    });

  if (scheduledPasses.length === 0) {
    return;
  }

  await EarlyAccessPass.updateMany(
    {
      _id: {
        $in: scheduledPasses.map((pass) => pass._id),
      },
    },
    {
      status: "Expired",
    }
  );
};

const createUniquePassCode = async () => {

  let passCode = generatePassCode();
  let existingPass =
    mongoose.connection.readyState === 1
      ? await EarlyAccessPass.findOne({
        passCode,
      })
      : readJsonBackup(EARLY_ACCESS_BACKUP_FILE, [])
        .find((pass) => pass.passCode === passCode);

  while (existingPass) {

    passCode = generatePassCode();
    existingPass =
      mongoose.connection.readyState === 1
        ? await EarlyAccessPass.findOne({
          passCode,
        })
        : readJsonBackup(EARLY_ACCESS_BACKUP_FILE, [])
          .find((pass) => pass.passCode === passCode);
  }

  return passCode;
};

const sendEarlyAccessSms = async (pass) => {

  if (!twilioClient || !TWILIO_FROM_NUMBER) {

    return {
      sent: false,
      reason: "Twilio is not configured",
    };
  }

  if (!pass.mobile) {

    return {
      sent: false,
      reason: "Guest mobile number is missing",
    };
  }

  const message = [
    "Smart Visitor early access pass",
    `Name: ${pass.name}`,
    `Company: ${pass.company || "Not provided"}`,
    `Purpose: ${pass.purpose}`,
    `Start: ${pass.startDate || pass.visitDate} ${pass.visitTime}`,
    `Expires: ${pass.expiryDate || "Not set"}`,
    `Status: ${pass.status}`,
    `Host: ${pass.hostName || pass.meetPerson}`,
    `Pass: ${pass.passCode}`,
    `Open pass: ${pass.passUrl}`,
    pass.instructions
      ? `Instructions: ${pass.instructions}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const result =
    await twilioClient.messages.create({
      body: message,
      from: normalizePhone(TWILIO_FROM_NUMBER),
      to: pass.mobile,
    });

  return {
    sent: true,
    sid: result.sid,
  };
};

const sendEarlyAccessEmail = async (pass) => {

  if (!emailTransporter) {

    return {
      sent: false,
      reason: "Email is not configured",
    };
  }

  if (!pass.email) {

    return {
      sent: false,
      reason: "Guest email is missing",
    };
  }

  const text = [
    "Smart Visitor early access pass",
    "",
    `Name: ${pass.name}`,
    `Company: ${pass.company || "Not provided"}`,
    `Purpose: ${pass.purpose}`,
    `Start: ${pass.startDate || pass.visitDate} ${pass.visitTime}`,
    `Expires: ${pass.expiryDate || "Not set"}`,
    `Status: ${pass.status}`,
    `Host: ${pass.hostName || pass.meetPerson}`,
    `Pass code: ${pass.passCode}`,
    `Open pass: ${pass.passUrl}`,
    pass.instructions
      ? `Instructions: ${pass.instructions}`
      : "",
  ]
    .filter((line) => line !== "")
    .join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;line-height:1.5;color:#0f172a">
      <h2>Smart Visitor Early Access Pass</h2>
      <p>Hello <strong>${pass.name}</strong>, your visitor pass is ready.</p>
      <p><strong>Company:</strong> ${pass.company || "Not provided"}</p>
      <p><strong>Purpose:</strong> ${pass.purpose}</p>
      <p><strong>Start:</strong> ${pass.startDate || pass.visitDate} ${pass.visitTime}</p>
      <p><strong>Expires:</strong> ${pass.expiryDate || "Not set"}</p>
      <p><strong>Status:</strong> ${pass.status}</p>
      <p><strong>Host:</strong> ${pass.hostName || pass.meetPerson}</p>
      <p><strong>Pass code:</strong> ${pass.passCode}</p>
      <p>
        <img src="${getQrImageUrl(pass.passUrl, 180)}" alt="Early access QR code" width="180" height="180" />
      </p>
      <p><a href="${pass.passUrl}">Open early access pass</a></p>
      ${pass.instructions ? `<p><strong>Instructions:</strong> ${pass.instructions}</p>` : ""}
    </div>
  `;

  const info =
    await emailTransporter.sendMail({
      from: EMAIL_USER,
      to: pass.email,
      subject: `Early Access Pass ${pass.passCode}`,
      text,
      html,
    });

  return {
    sent: true,
    messageId: info.messageId,
  };
};

const normalizeVisitor = (body) => {

  return {
    companyId: body.companyId || DEFAULT_COMPANY_ID,
    mobile: body.mobile?.trim() || "",
    role: body.role?.trim() || "visitor",
    visitorType: body.visitorType?.trim() || body.role?.trim() || "meeting",
    country: body.country?.trim() || "",
    name: body.name?.trim() || "",
    email: body.email?.trim() || "",
    company: body.company?.trim() || "",
    purpose: body.purpose?.trim() || "",
    address: body.address?.trim() || "",
    department: body.department?.trim() || "",
    vehicleNumber: body.vehicleNumber?.trim() || "",
    photo: body.photo || "",
    packageType: body.packageType?.trim() || "",
    expectedDuration: body.expectedDuration?.trim() || "",
    positionAppliedFor: body.positionAppliedFor?.trim() || "",
    serviceType: body.serviceType?.trim() || "",
    aadhaarCard: body.aadhaarCard || "",
    birthCertificate: body.birthCertificate || "",
    governmentId: body.governmentId || "",
    passport: body.passport || "",
    resume: body.resume || "",
    customAnswers:
      body.customAnswers && typeof body.customAnswers === "object"
        ? body.customAnswers
        : {},
    meetPerson: body.meetPerson?.trim() || "",
    assignedRoom: body.assignedRoom?.trim() || "",
    entryTime: body.entryTime?.trim() || "",
    stayUntilTime: body.stayUntilTime?.trim() || "",
    guests: body.guests?.toString().trim() || "0",
    signature: body.signature || "",
  };
};

const getVisitorEntryDate = (visitor) => {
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
};

const getVisitorStayUntilDate = (visitor) => {
  if (!visitor?.stayUntilTime) {
    return null;
  }

  const entryDate =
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

  const stayUntilDate =
    new Date(entryDate);

  stayUntilDate.setHours(hours, minutes, 0, 0);

  return stayUntilDate;
};

const formatDuration = (minutes) => {
  const safeMinutes =
    Math.max(0, Number(minutes) || 0);

  const hours =
    Math.floor(safeMinutes / 60);

  const mins =
    safeMinutes % 60;

  if (hours <= 0) {
    return `${mins} min`;
  }

  return `${hours} hr ${mins} min`;
};

const getFallbackPublicBaseUrl = () => {

  const lanIp =
    getLocalNetworkIp();

  return (
    lanIp
      ? `http://${lanIp}:${PORT}`
      : `http://localhost:${PORT}`
  ).replace(/\/$/, "");
};

const buildCheckoutQrPayload = (visitor, req) => {

  const baseUrl =
    req
      ? getPublicBaseUrl(req)
      : getFallbackPublicBaseUrl();

  return `${baseUrl}/visitor/checkout/${encodeURIComponent(visitor._id.toString())}?token=${encodeURIComponent(visitor.checkoutToken)}`;
};

const createVisitorPublicId = () => {

  return `VIS-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
};

const createVisitorDecisionToken = (visitorId, decision) => {

  return crypto
    .createHmac(
      "sha256",
      ADMIN_TOKEN_SECRET
    )
    .update(`${visitorId}:${decision}`)
    .digest("base64url");
};

const isValidVisitorDecisionToken = (visitorId, decision, token) => {

  if (!visitorId || !decision || !token) {
    return false;
  }

  const expectedToken =
    createVisitorDecisionToken(visitorId, decision);

  if (
    Buffer.byteLength(token) !==
    Buffer.byteLength(expectedToken)
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(token),
    Buffer.from(expectedToken)
  );
};

const getPublicCheckoutUrl = (visitor, req) => {

  if (!visitor?.checkoutToken) {
    return "";
  }

  const baseUrl =
    req
      ? getPublicBaseUrl(req)
      : getFallbackPublicBaseUrl();

  return `${baseUrl}/visitor/checkout/${encodeURIComponent(visitor._id.toString())}?token=${encodeURIComponent(visitor.checkoutToken)}`;
};

const buildVisitorDecisionUrl = (visitor, decision, req) => {

  const visitorId =
    visitor._id?.toString();

  const baseUrl =
    req
      ? getPublicBaseUrl(req)
      : getFallbackPublicBaseUrl();

  const token =
    createVisitorDecisionToken(visitorId, decision);

  return `${baseUrl}/visitor/decision/${encodeURIComponent(visitorId)}/${decision}?token=${encodeURIComponent(token)}`;
};

const getVisitorPassLabel = (visitor = {}) => {
  const labels = {
    meeting: "Meeting Visitor",
    delivery: "Delivery Visitor",
    employee: "Employee Entry",
    vendor: "Vendor / Service Visit",
  };

  return labels[visitor.visitorType] || "Visitor Pass";
};

const visitorAllowsCheckout = (visitor = {}) => {
  return !["delivery", "vendor"].includes(visitor.visitorType || visitor.role);
};

const renderVisitorPassPage = (visitor, req) => {
  const approved =
    ["Approved", "Checked Out"].includes(visitor.status);
  const passUrl =
    getVisitorPassUrl(visitor, req);
  const entryPayload =
    JSON.stringify({
      type: "entry",
      visitorId: visitor._id?.toString?.() || visitor._id,
      passId: visitor.passId || visitor.visitorId,
      status: visitor.status,
      visitorType: visitor.visitorType,
    });
  const entryQr =
    approved ? getQrImageUrl(entryPayload, 190) : "";
  const checkoutAllowed =
    approved && visitorAllowsCheckout(visitor) && visitor.checkoutQrPayload;
  const checkoutQr =
    checkoutAllowed ? getQrImageUrl(visitor.checkoutQrPayload, 190) : "";

  return `
    <!doctype html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${escapeHtml(getVisitorPassLabel(visitor))}</title>
        <style>
          * { box-sizing: border-box; }
          body {
            min-height: 100vh;
            margin: 0;
            display: grid;
            place-items: center;
            padding: 24px;
            font-family: Inter, Arial, sans-serif;
            color: #0f172a;
            background:
              radial-gradient(circle at 12% 8%, rgba(37, 99, 235, 0.18), transparent 28%),
              radial-gradient(circle at 88% 0%, rgba(20, 184, 166, 0.14), transparent 26%),
              linear-gradient(135deg, #f8fbff, #edf7ff);
          }
          .passPage {
            width: min(860px, 100%);
            display: grid;
            gap: 18px;
          }
          .passCard {
            overflow: hidden;
            border: 1px solid rgba(37, 99, 235, 0.16);
            border-radius: 30px;
            background: rgba(255, 255, 255, 0.92);
            box-shadow: 0 30px 90px rgba(15, 23, 42, 0.16);
            backdrop-filter: blur(20px);
          }
          .passHeader {
            display: flex;
            justify-content: space-between;
            align-items: center;
            gap: 18px;
            padding: 24px;
            color: #fff;
            background:
              linear-gradient(135deg, #2563eb, #14b8a6);
          }
          .brand {
            display: flex;
            align-items: center;
            gap: 12px;
          }
          .brand img {
            width: 54px;
            height: 54px;
            border-radius: 16px;
            object-fit: contain;
            background: #fff;
          }
          .brand span {
            display: block;
            font-size: 12px;
            font-weight: 900;
            opacity: 0.86;
          }
          .brand strong {
            display: block;
            font-size: 22px;
          }
          .statusBadge {
            padding: 9px 13px;
            border-radius: 999px;
            color: ${approved ? "#166534" : "#991b1b"};
            font-weight: 900;
            background: ${approved ? "#dcfce7" : "#fee2e2"};
          }
          .passBody {
            display: grid;
            grid-template-columns: 240px 1fr;
            gap: 24px;
            padding: 24px;
          }
          .photoPanel {
            display: grid;
            gap: 14px;
            justify-items: center;
            align-content: start;
          }
          .photoPanel img {
            width: 210px;
            height: 230px;
            border-radius: 24px;
            object-fit: cover;
            background: #e0f2fe;
            box-shadow: inset 0 0 0 1px rgba(37, 99, 235, 0.12);
          }
          .photoPanel h1 {
            margin: 0;
            text-align: center;
            font-size: 25px;
          }
          .photoPanel p {
            margin: 0;
            color: #64748b;
            text-align: center;
            font-weight: 800;
          }
          .details {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 12px;
          }
          .details div {
            min-height: 74px;
            padding: 13px;
            border: 1px solid rgba(37, 99, 235, 0.1);
            border-radius: 16px;
            background: #f8fafc;
          }
          .details span {
            display: block;
            margin-bottom: 5px;
            color: #64748b;
            font-size: 12px;
            font-weight: 900;
          }
          .details strong {
            overflow-wrap: anywhere;
          }
          .qrArea {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
            gap: 16px;
            padding: 0 24px 24px;
          }
          .qrBox {
            display: grid;
            justify-items: center;
            gap: 10px;
            padding: 18px;
            border-radius: 20px;
            background: #eff6ff;
          }
          .qrBox img {
            width: 190px;
            height: 190px;
            padding: 10px;
            border-radius: 18px;
            background: #fff;
          }
          .qrBox strong {
            color: #2563eb;
          }
          .actions {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            justify-content: center;
          }
          .actions a,
          .actions button {
            min-height: 46px;
            padding: 0 16px;
            border: 0;
            border-radius: 14px;
            color: #fff;
            text-decoration: none;
            font-weight: 900;
            cursor: pointer;
            background: linear-gradient(135deg, #2563eb, #14b8a6);
          }
          .locked {
            padding: 18px;
            border-radius: 18px;
            color: #991b1b;
            font-weight: 900;
            text-align: center;
            background: #fef2f2;
          }
          @media (max-width: 720px) {
            .passBody { grid-template-columns: 1fr; }
            .details { grid-template-columns: 1fr; }
            .passHeader { align-items: flex-start; flex-direction: column; }
          }
          @media print {
            body { background: #fff; padding: 0; }
            .actions { display: none; }
            .passCard { box-shadow: none; border-radius: 0; }
          }
        </style>
      </head>
      <body>
        <main class="passPage">
          <section class="passCard">
            <div class="passHeader">
              <div class="brand">
                <img src="/logo192.png" alt="Company logo" />
                <div>
                  <span>Visitor Management System</span>
                  <strong>${escapeHtml(getVisitorPassLabel(visitor))}</strong>
                </div>
              </div>
              <div class="statusBadge">${escapeHtml(visitor.status || "Pending")}</div>
            </div>
            ${
              approved
                ? `
                  <div class="passBody">
                    <aside class="photoPanel">
                      <img src="${escapeHtml(visitor.photo || "/logo192.png")}" alt="Visitor photo" />
                      <h1>${escapeHtml(visitor.name || "Visitor")}</h1>
                      <p>${escapeHtml(visitor.company || visitor.department || visitor.positionAppliedFor || "Smart Visitor")}</p>
                    </aside>
                    <section class="details">
                      <div><span>Pass ID</span><strong>${escapeHtml(visitor.passId || visitor.visitorId || visitor._id)}</strong></div>
                      <div><span>Visitor Type</span><strong>${escapeHtml(getVisitorPassLabel(visitor))}</strong></div>
      <div><span>Host / Recipient</span><strong>${escapeHtml(visitor.meetPerson || (visitor.visitorType === "vendor" ? "Admin / Security" : "Quick Entry"))}</strong></div>
                      <div><span>Date & Time</span><strong>${escapeHtml(new Date(visitor.createdAt || Date.now()).toLocaleString("en-IN"))}</strong></div>
                      <div><span>Purpose</span><strong>${escapeHtml(visitor.purpose || visitor.serviceType || visitor.packageType || "Not provided")}</strong></div>
                      <div><span>Phone</span><strong>${escapeHtml(visitor.mobile || "Not provided")}</strong></div>
                    </section>
                  </div>
                  <section class="qrArea">
                    <div class="qrBox">
                      <img src="${entryQr}" alt="Entry QR" />
                      <strong>QR Entry Pass</strong>
                    </div>
                    ${
                      checkoutAllowed
                        ? `
                          <div class="qrBox">
                            <img src="${checkoutQr}" alt="Checkout QR" />
                            <strong>QR Checkout Pass</strong>
                            <a href="${escapeHtml(visitor.checkoutQrPayload)}">Open Checkout Link</a>
                          </div>
                        `
                        : ""
                    }
                  </section>
                `
                : `
                  <div style="padding:24px">
                    <div class="locked">This pass is locked until the host approves the visitor.</div>
                  </div>
                `
            }
          </section>
          <div class="actions">
            <button type="button" onclick="window.print()">Download / Print PDF</button>
            <a href="${escapeHtml(passUrl)}">Refresh Pass</a>
          </div>
        </main>
      </body>
    </html>
  `;
};

const parseCheckoutQrPayload = (qrData = "") => {
  const text =
    qrData?.toString().trim();

  if (!text) {
    return {};
  }

  try {
    const parsed =
      JSON.parse(text);

    return {
      visitorId: parsed.visitorId || parsed.id,
      token: parsed.token || parsed.checkoutToken,
    };
  } catch (error) {
    // QR codes from older or external generators can be URLs.
  }

  try {
    const url =
      new URL(text);

    const parts =
      url.pathname.split("/").filter(Boolean);

    return {
      visitorId:
        url.searchParams.get("visitorId") ||
        parts[parts.length - 1],
      token:
        url.searchParams.get("token") ||
        url.searchParams.get("checkoutToken"),
    };
  } catch (error) {
    return {
      visitorId: text,
    };
  }
};

const normalizeVisitorRecord = (visitor) => {

  const id =
    visitor._id?.toString() ||
    crypto.randomBytes(12).toString("hex");

  const status =
    visitor.status ||
    "Pending";

  const checkoutToken =
    status === "Approved" ||
    status === "Checked Out"
      ? visitor.checkoutToken ||
        crypto.randomBytes(16).toString("hex")
      : visitor.checkoutToken || "";
  const checkoutAllowed =
    !["delivery", "vendor"].includes(
      visitor.visitorType || visitor.role
    );

  const approvalRequestedAt =
    visitor.approvalRequestedAt ||
    visitor.createdAt ||
    new Date().toISOString();

  const approvalDeadlineAt =
    visitor.approvalDeadlineAt ||
    new Date(
      new Date(approvalRequestedAt).getTime() +
        APPROVAL_WINDOW_MINUTES * 60000
    ).toISOString();

  const record = {
    ...visitor,
    _id: id,
    visitorId:
      visitor.visitorId ||
      createVisitorPublicId(),
    passId:
      visitor.passId ||
      `PASS-${Date.now().toString(36).toUpperCase()}`,
    checkoutToken,
    approvalRequestedAt,
    approvalDeadlineAt,
    status,
    createdAt:
      visitor.createdAt ||
      new Date().toISOString(),
  };

  if (
    (
      status === "Approved" ||
      status === "Checked Out"
    ) &&
    checkoutAllowed
  ) {

    const checkoutUrl =
      `${getFallbackPublicBaseUrl()}/visitor/checkout/${encodeURIComponent(id)}?token=${encodeURIComponent(checkoutToken)}`;

    record.checkoutQrPayload =
      visitor.checkoutQrPayload &&
      !visitor.checkoutQrPayload.trim?.().startsWith("{") &&
      !visitor.checkoutQrPayload.includes("localhost")
        ? visitor.checkoutQrPayload
        : checkoutUrl;
  } else {

    record.checkoutToken = "";
    record.checkoutQrPayload = "";
  }

  return record;
};

const readVisitorBackup = () => {

  try {

    if (!fs.existsSync(VISITOR_BACKUP_FILE)) {
      return [];
    }

    const data =
      JSON.parse(
        fs.readFileSync(VISITOR_BACKUP_FILE, "utf8")
      );

    return Array.isArray(data)
      ? data.map(normalizeVisitorRecord)
      : [];

  } catch (error) {

    console.log("VISITOR BACKUP READ ERROR:", error);
    return [];
  }
};

const writeVisitorBackup = (visitors) => {

  const normalized =
    visitors
      .map(normalizeVisitorRecord)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() -
          new Date(a.createdAt).getTime()
      );

  fs.writeFileSync(
    VISITOR_BACKUP_FILE,
    JSON.stringify(normalized, null, 2)
  );

  return normalized;
};

const saveVisitorBackup = (visitor) => {

  const visitors =
    readVisitorBackup();

  const record =
    normalizeVisitorRecord(visitor);

  writeVisitorBackup([
    record,
    ...visitors.filter(
      (item) => item._id !== record._id
    ),
  ]);

  return record;
};

const updateVisitorBackup = (id, updates) => {

  let updatedVisitor = null;

  const visitors =
    readVisitorBackup().map((visitor) => {
      if (visitor._id !== id) {
        return visitor;
      }

      updatedVisitor =
        normalizeVisitorRecord({
          ...visitor,
          ...updates,
        });

      return updatedVisitor;
    });

  if (updatedVisitor) {
    writeVisitorBackup(visitors);
  }

  return updatedVisitor;
};

const serializeVisitorForStatus = (visitor, req) => {

  const status =
    visitor.status || "Pending";

  const approved =
    status === "Approved" ||
    status === "Checked Out";

  return {
    _id:
      visitor._id?.toString() ||
      visitor._id,
    visitorId:
      visitor.visitorId,
    passId:
      visitor.passId || visitor.visitorId,
    visitorType:
      visitor.visitorType || visitor.role || "meeting",
    name:
      visitor.name,
    company:
      visitor.company,
    purpose:
      visitor.purpose,
    mobile:
      visitor.mobile,
    meetPerson:
      visitor.meetPerson,
    photo:
      visitor.photo || "",
    packageType:
      visitor.packageType || "",
    expectedDuration:
      visitor.expectedDuration || "",
    positionAppliedFor:
      visitor.positionAppliedFor || "",
    serviceType:
      visitor.serviceType || "",
    department:
      visitor.department || "",
    assignedRoom:
      visitor.assignedRoom || "",
    assignedRoomName:
      visitor.assignedRoomName || "",
    assignedRoomNumber:
      visitor.assignedRoomNumber || "",
    assignedRoomFloor:
      visitor.assignedRoomFloor || "",
    repeatVisitor:
      Boolean(visitor.repeatVisitor),
    previousVisitCount:
      visitor.previousVisitCount || 0,
    lastVisitAt:
      visitor.lastVisitAt,
    status,
    createdAt:
      visitor.createdAt,
    entryTime:
      visitor.entryTime || "",
    stayUntilTime:
      visitor.stayUntilTime || "",
    checkedOutAt:
      visitor.checkedOutAt || null,
    exitTime:
      visitor.exitTime || "",
    visitDurationMinutes:
      visitor.visitDurationMinutes || 0,
    visitDurationText:
      visitor.visitDurationText || "",
    approvalRequestedAt:
      visitor.approvalRequestedAt,
    approvalDeadlineAt:
      visitor.approvalDeadlineAt,
    approvalReminderSentAt:
      visitor.approvalReminderSentAt,
    checkoutQrPayload:
      approved
        ? getPublicCheckoutUrl(visitor, req) || visitor.checkoutQrPayload
        : "",
    checkoutToken:
      approved
        ? visitor.checkoutToken
        : "",
  };
};

const getVisitorById = async (id) => {

  if (mongoose.connection.readyState === 1) {
    return Visitor.findById(id);
  }

  return readVisitorBackup().find(
    (item) => item._id === id
  );
};

const updateVisitorApprovalStatus = async (visitorId, nextStatus, req, options = {}) => {

  const existingVisitor =
    await getVisitorById(visitorId);

  if (!existingVisitor) {
    return null;
  }

  if (
    options.companyId &&
    (existingVisitor.companyId || DEFAULT_COMPANY_ID) !== options.companyId
  ) {
    return null;
  }

  const updates = {
    status: nextStatus,
  };

  if (options.assignedRoom) {
    const room =
      mongoose.connection.readyState === 1
        ? await MeetingRoom.findById(options.assignedRoom)
        : readJsonBackup(ROOM_BACKUP_FILE, [])
          .find((item) => item._id === options.assignedRoom);

    if (room) {
      updates.assignedRoom =
        room._id.toString?.() || room._id;
      updates.assignedRoomName =
        room.name;
      updates.assignedRoomNumber =
        room.roomNumber;
      updates.assignedRoomFloor =
        room.floor || "";
    }
  }

  const checkoutAllowed =
    !["delivery", "vendor"].includes(
      existingVisitor.visitorType || existingVisitor.role
    );

  if (nextStatus === "Approved" && checkoutAllowed) {
    const checkoutToken =
      existingVisitor.checkoutToken ||
      crypto.randomBytes(16).toString("hex");

    updates.checkoutToken =
      checkoutToken;

    updates.checkoutQrPayload =
      `${req ? getPublicBaseUrl(req) : getFallbackPublicBaseUrl()}/visitor/checkout/${encodeURIComponent(visitorId)}?token=${encodeURIComponent(checkoutToken)}`;
  }

  if (nextStatus === "Approved" && !checkoutAllowed) {
    updates.checkoutToken = "";
    updates.checkoutQrPayload = "";
  }

  if (nextStatus === "Rejected") {
    updates.checkoutToken = "";
    updates.checkoutQrPayload = "";
  }

  const updatedVisitor =
    mongoose.connection.readyState === 1
      ? await Visitor.findOneAndUpdate(
        {
          _id: visitorId,
          ...(options.companyId
            ? {
              companyId: options.companyId,
            }
            : {}),
        },
        updates,
        {
          new: true,
        }
      )
      : updateVisitorBackup(
        visitorId,
        updates
      );

  if (updatedVisitor) {
    sendLiveEvent(
      "visitors-updated",
      {
        visitorId: updatedVisitor._id,
        status: updatedVisitor.status,
      }
    );

    await writeAuditLog({
      companyId: updatedVisitor.companyId || DEFAULT_COMPANY_ID,
      action:
        nextStatus === "Approved"
          ? "Visitor Approved"
          : "Visitor Rejected",
      actor: "Host/Admin",
      entityType: "Visitor",
      entityId: updatedVisitor._id,
      message: `${updatedVisitor.name} was ${nextStatus.toLowerCase()}`,
      metadata: {
        assignedRoom: updates.assignedRoom || "",
      },
    });

    const systemSettings =
      await getSystemSettings(updatedVisitor.companyId || DEFAULT_COMPANY_ID);

    if (
      nextStatus === "Approved" &&
      systemSettings.automations.autoEmployeeAvailability
    ) {
      await updateEmployeeAvailabilityByKey(
        updatedVisitor.meetPerson,
        "In Meeting",
        updatedVisitor.companyId || DEFAULT_COMPANY_ID
      );
    }
  }

  return updatedVisitor;
};

const maybeSendApprovalReminder = async (visitor) => {

  if (!visitor) {
    return visitor;
  }

  const status =
    visitor.status || "Pending";

  const systemSettings =
    await getSystemSettings(visitor.companyId || DEFAULT_COMPANY_ID);

  if (
    !systemSettings.automations.hostApprovalReminder30Min ||
    !systemSettings.notifications.smsNotifications ||
    !systemSettings.notifications.approvalReminderSms
  ) {
    return visitor;
  }

  if (!["Pending", "Waiting", "No Response Yet"].includes(status)) {
    return visitor;
  }

  const deadline =
    visitor.approvalDeadlineAt
      ? new Date(visitor.approvalDeadlineAt)
      : null;

  if (
    !deadline ||
    Number.isNaN(deadline.getTime()) ||
    Date.now() < deadline.getTime()
  ) {
    return visitor;
  }

  if (visitor.approvalReminderSentAt) {
    return visitor;
  }

  const employee =
    await getEmployeeByKey(
      visitor.meetPerson,
      visitor.companyId || DEFAULT_COMPANY_ID
    );

  let reminderStatus = {
    sent: false,
    reason: "Employee phone number is missing",
  };

  try {
    reminderStatus =
      await sendApprovalReminderSms(
        employee,
        visitor
      );
  } catch (error) {
    reminderStatus = {
      sent: false,
      reason:
        error.message ||
        "Reminder SMS failed",
    };
  }

  const updates = {
    status: "No Response Yet",
    approvalReminderSentAt: new Date(),
    approvalReminderStatus: reminderStatus,
  };

  const updatedVisitor =
    mongoose.connection.readyState === 1
      ? await Visitor.findByIdAndUpdate(
        visitor._id,
        updates,
        {
          new: true,
        }
      )
      : updateVisitorBackup(
        visitor._id.toString(),
        updates
      );

  if (updatedVisitor) {
    sendLiveEvent(
      "visitors-updated",
      {
        visitorId: updatedVisitor._id,
        status: updatedVisitor.status,
      }
    );
  }

  return updatedVisitor || visitor;
};

// ==========================================
// ADMIN AUTH
// ==========================================

const getRequestCompanyId = (req) => {
  const token =
    req.headers.authorization
      ?.replace("Bearer ", "") ||
    req.query.token;
  const payload =
    getTokenPayload(token);

  return (
    req.companyId ||
    req.user?.companyId ||
    payload?.companyId ||
    req.headers["x-company-id"] ||
    req.query.companyId ||
    req.body?.companyId ||
    DEFAULT_COMPANY_ID
  );
};

const ensureLegacyCompany = async () => {
  if (mongoose.connection.readyState !== 1) {
    return {
      companyId: DEFAULT_COMPANY_ID,
      companyName: "DG Pass",
      adminName: "Admin",
      email: ADMIN_EMAIL,
    };
  }

  let company =
    await Company.findOne({
      companyId: DEFAULT_COMPANY_ID,
    });

  if (!company) {
    company =
      await Company.create({
        companyId: DEFAULT_COMPANY_ID,
        companyName: "DG Pass",
        adminName: "Admin",
        email: ADMIN_EMAIL.toLowerCase(),
        passwordHash: hashPassword(ADMIN_PASSWORD),
        adminDashboardPasswordHash: hashPassword(ADMIN_PASSWORD),
        employeePasswordHash: "",
      });
  }

  return company;
};

const createAdminToken = (company = {}) => {

  return createDashboardToken({
    role: "admin",
    companyId:
      company.companyId || DEFAULT_COMPANY_ID,
    companyName:
      company.companyName || "DG Pass",
    adminName:
      company.adminName || "Admin",
    email:
      company.email || ADMIN_EMAIL,
  });
};

const getClientBaseUrl = (req) => {
  return getReachableClientBaseUrl(req);
};

const serializeCompanyProfile = (company, req) => {
  const companyId =
    company.companyId || DEFAULT_COMPANY_ID;
  const visitorParams =
    new URLSearchParams({
      companyId,
      apiBase:
        getReachableBackendBaseUrl(req),
      version:
        Date.now().toString(),
    });

  return {
    companyId,
    companyName:
      company.companyName || "DG Pass",
    adminName:
      company.adminName || "Admin",
    email:
      company.email || ADMIN_EMAIL,
    logo:
      company.logo || "/logo192.png",
    themeColor:
      company.themeColor || "#2563eb",
    visitorUrl:
      `${getClientBaseUrl(req)}?${visitorParams.toString()}`,
    hasAdminDashboardPassword:
      hasPasswordHash(company.adminDashboardPasswordHash),
    hasEmployeeDashboardPassword:
      hasPasswordHash(company.employeePasswordHash),
  };
};

const hasPasswordHash = (value) =>
  typeof value === "string" &&
  value.includes(":") &&
  value.split(":").length === 2;

const createDashboardToken = (payloadData) => {

  const payload = JSON.stringify({
    ...payloadData,
    createdAt: Date.now(),
  });

  const body =
    Buffer.from(payload).toString("base64url");

  const signature =
    crypto
      .createHmac(
        "sha256",
        ADMIN_TOKEN_SECRET
      )
      .update(body)
      .digest("base64url");

  return `${body}.${signature}`;
};

const verifyAdminToken = (token) => {

  if (!token || !token.includes(".")) {
    return false;
  }

  const [body, signature] =
    token.split(".");

  const expectedSignature =
    crypto
      .createHmac(
        "sha256",
        ADMIN_TOKEN_SECRET
      )
      .update(body)
      .digest("base64url");

  if (
    Buffer.byteLength(signature) !==
    Buffer.byteLength(expectedSignature)
  ) {
    return false;
  }

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  );
};

const getTokenPayload = (token) => {

  if (!verifyAdminToken(token)) {
    return null;
  }

  const [body] =
    token.split(".");

  try {

    return JSON.parse(
      Buffer.from(body, "base64url").toString("utf8")
    );

  } catch (error) {

    return null;
  }
};

const requireAdmin = (req, res, next) => {

  const token =
    req.headers.authorization
      ?.replace("Bearer ", "") ||
    req.query.token;

  const payload =
    getTokenPayload(token);

  if (!payload || payload.role !== "admin") {

    return res.status(401).json({
      success: false,
      message: "Admin login required",
    });
  }

  req.user = payload;
  req.companyId =
    payload.companyId || DEFAULT_COMPANY_ID;
  next();
};

const requireDashboardAccess = (req, res, next) => {

  const token =
    req.headers.authorization
      ?.replace("Bearer ", "") ||
    req.query.token;

  const payload =
    getTokenPayload(token);

  if (
    !payload ||
    !["admin", "employee"].includes(payload.role)
  ) {

    return res.status(401).json({
      success: false,
      message: "Dashboard login required",
    });
  }

  req.user = payload;
  req.companyId =
    payload.companyId || DEFAULT_COMPANY_ID;
  next();
};

// ==========================================
// TEST ROUTE
// ==========================================

app.get(
  "/",

  (req, res) => {

    res.send(
      "Visitor Management Backend Running"
    );
  }
);

app.get(
  "/health",

  (req, res) => {

    res.json({
      success: true,
      service: "Smart Visitor Management API",
      mongo:
        mongoose.connection.readyState === 1
          ? "connected"
          : "disconnected",
      sms:
        twilioClient && TWILIO_FROM_NUMBER
          ? "configured"
          : "not_configured",
      email:
        emailTransporter
          ? "configured"
          : "not_configured",
      time: new Date().toISOString(),
    });
  }
);

app.get(
  "/events",
  requireDashboardAccess,

  (req, res) => {

    res.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });

    res.write(": connected\n\n");

    liveClients.add(res);

    req.on("close", () => {
      liveClients.delete(res);
    });
  }
);

app.get(
  "/settings",

  async (req, res) => {
    try {
      res.set(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, private"
      );
      const token =
        req.headers.authorization
          ?.replace("Bearer ", "") ||
        req.query.token;
      const payload =
        getTokenPayload(token);
      const companyId =
        payload?.companyId ||
        req.headers["x-company-id"] ||
        req.query.companyId ||
        DEFAULT_COMPANY_ID;
      const company =
        mongoose.connection.readyState === 1
          ? await Company.findOne({
            companyId,
          })
          : readCompanyBackup().find((item) => item.companyId === companyId);
      const settings =
        company
          ? await getSystemSettings(companyId)
          : DEFAULT_SYSTEM_SETTINGS;

      res.json({
        success: true,
        settings: company
          ? mergeSettings(settings, {
            branding: {
              companyName: company.companyName,
              companyLogo: company.logo || settings.branding.companyLogo,
              themeColor: company.themeColor || settings.branding.themeColor,
            },
          })
          : settings,
        company:
          company
            ? serializeCompanyProfile(company, req)
            : null,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error loading settings",
      });
    }
  }
);

app.put(
  "/admin/settings",
  requireAdmin,

  async (req, res) => {
    try {
      const settings =
        await saveSystemSettings(
          req.body || {},
          getRequestCompanyId(req)
        );

      res.json({
        success: true,
        settings,
      });

      sendLiveEvent(
        "settings-updated",
        {
          settings,
        }
      );

      await writeAuditLog({
        action: "Settings Changed",
        actor: "Admin",
        entityType: "SystemSettings",
        entityId: "system",
        message: "System configuration was updated",
      });
    } catch (error) {
      console.log("SETTINGS SAVE ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error saving settings",
      });
    }
  }
);

app.put(
  "/company/security",
  requireAdmin,

  async (req, res) => {
    try {
      const companyId =
        getRequestCompanyId(req);
      const loginPassword =
        req.body.loginPassword?.toString() || "";
      const adminPassword =
        req.body.adminPassword?.toString() || "";
      const employeePassword =
        req.body.employeePassword?.toString() || "";

      if (
        loginPassword &&
        loginPassword.length < 1
      ) {
        return res.status(400).json({
          success: false,
          message: "Company login password is required",
        });
      }

      if (
        adminPassword &&
        adminPassword.length < 1
      ) {
        return res.status(400).json({
          success: false,
          message: "Admin dashboard password is required",
        });
      }

      if (
        employeePassword &&
        employeePassword.length < 1
      ) {
        return res.status(400).json({
          success: false,
          message: "Employee dashboard password is required",
        });
      }

      const updates = {};

      if (loginPassword) {
        updates.passwordHash =
          hashPassword(loginPassword);
      }

      if (adminPassword) {
        updates.adminDashboardPasswordHash =
          hashPassword(adminPassword);
      }

      if (employeePassword) {
        updates.employeePasswordHash =
          hashPassword(employeePassword);
      }

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          success: false,
          message: "Enter at least one new password",
        });
      }

      let company =
        mongoose.connection.readyState === 1
          ? await Company.findOneAndUpdate(
            {
              companyId,
            },
            updates,
            {
              new: true,
            }
          )
          : null;

      if (!company) {
        const backupCompany =
          readCompanyBackup()
            .find((item) => item.companyId === companyId) ||
          (
            companyId === DEFAULT_COMPANY_ID
              ? {
                companyId: DEFAULT_COMPANY_ID,
                companyName: "DG Pass",
                adminName: "Admin",
                email: ADMIN_EMAIL,
                passwordHash: hashPassword(ADMIN_PASSWORD),
                adminDashboardPasswordHash: hashPassword(ADMIN_PASSWORD),
                employeePasswordHash: hashPassword(EMPLOYEE_PASSWORD),
              }
              : null
          );

        if (backupCompany) {
          company = {
            ...backupCompany,
            ...updates,
          };
          saveBackupCompany(company);
        }
      }

      if (!company) {
        return res.status(404).json({
          success: false,
          message: "Company profile not found",
        });
      }

      saveBackupCompany({
        companyId: company.companyId || companyId,
        companyName: company.companyName || req.user?.companyName || "DG Pass",
        adminName: company.adminName || req.user?.adminName || "Admin",
        email: company.email || req.user?.email || ADMIN_EMAIL,
        passwordHash: company.passwordHash,
        adminDashboardPasswordHash:
          company.adminDashboardPasswordHash || "",
        employeePasswordHash:
          company.employeePasswordHash || "",
        logo: company.logo,
        themeColor: company.themeColor,
        updatedAt: new Date().toISOString(),
      });

      await writeAuditLog({
        companyId,
        action: "Security Settings Changed",
        actor: req.user?.adminName || "Admin",
        entityType: "Company",
        entityId: companyId,
        message: "Company passwords were updated",
      });

      res.json({
        success: true,
        message: "Passwords updated successfully",
        company:
          serializeCompanyProfile(company, req),
      });
    } catch (error) {
      console.log("COMPANY SECURITY ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error updating company passwords",
      });
    }
  }
);

app.post(
  "/company/signup",

  async (req, res) => {
    try {
      const companyName =
        req.body.companyName?.trim();
      const adminName =
        req.body.adminName?.trim();
      const email =
        req.body.email?.trim().toLowerCase();
      const password =
        req.body.password?.toString() || "";

      if (!companyName || !adminName || !isValidEmail(email) || !password) {
        return res.status(400).json({
          success: false,
          message: "Company name, admin name, valid email, and password are required",
        });
      }

      const existing =
        mongoose.connection.readyState === 1
          ? await Company.findOne({
            email,
          })
          : findBackupCompanyByEmail(email);

      if (existing) {
        const samePassword =
          verifyPassword(password, existing.passwordHash);
        const existingCompanyName =
          existing.companyName?.toString().trim() || "";
        const companyNameChanged =
          existingCompanyName.toLowerCase() !== companyName.toLowerCase();
        let company =
          existing;
        const updates = {};

        if (!samePassword || companyNameChanged) {
          updates.passwordHash =
            hashPassword(password);
        }

        if (companyNameChanged) {
          updates.companyName =
            companyName;
          updates.adminName =
            adminName;
          updates.adminDashboardPasswordHash =
            "";
          updates.employeePasswordHash =
            "";
        }

        if (Object.keys(updates).length > 0) {
          if (mongoose.connection.readyState === 1 && existing._id) {
            company =
              await Company.findByIdAndUpdate(
                existing._id,
                updates,
                {
                  new: true,
                }
              );
          } else {
            company = {
              ...existing,
              ...updates,
            };
          }
        }

        if (companyNameChanged) {
          await resetCompanyWorkspaceData(
            company.companyId || existing.companyId,
            companyName
          );
        }

        saveBackupCompany({
          ...(company.toObject?.() || company),
          companyId:
            company.companyId || existing.companyId,
          companyName:
            company.companyName || companyName,
          adminName:
            company.adminName || adminName,
          email:
            company.email || existing.email || email,
          passwordHash:
            company.passwordHash,
          adminDashboardPasswordHash:
            company.adminDashboardPasswordHash || "",
          employeePasswordHash:
            company.employeePasswordHash || "",
        });

        const token =
          createAdminToken(company);

        return res.status(200).json({
          success: true,
          token,
          company:
            serializeCompanyProfile(company, req),
          message:
            companyNameChanged
              ? "New company workspace created from this email. Old workspace data was reset."
              : samePassword
              ? "Company already exists. Existing workspace opened."
              : "Company already exists. Login password updated and workspace opened.",
        });
      }

      const companyId =
        createCompanyId();
      const company =
        mongoose.connection.readyState === 1
          ? await Company.create({
            companyId,
            companyName,
            adminName,
            email,
            passwordHash: hashPassword(password),
            adminDashboardPasswordHash: "",
            employeePasswordHash: "",
          })
          : {
            companyId,
            companyName,
            adminName,
            email,
            passwordHash: hashPassword(password),
            adminDashboardPasswordHash: "",
            employeePasswordHash: "",
            createdAt: new Date().toISOString(),
          };

      saveBackupCompany({
        companyId: company.companyId || companyId,
        companyName: company.companyName || companyName,
        adminName: company.adminName || adminName,
        email: company.email || email,
        passwordHash: company.passwordHash,
        adminDashboardPasswordHash:
          company.adminDashboardPasswordHash || "",
        employeePasswordHash: company.employeePasswordHash,
        logo: company.logo,
        themeColor: company.themeColor,
        createdAt: company.createdAt || new Date().toISOString(),
      });

      await saveSystemSettings(
        {
          branding: {
            ...DEFAULT_SYSTEM_SETTINGS.branding,
            companyName,
          },
        },
        companyId
      );

      const token =
        createAdminToken(company);

      res.status(201).json({
        success: true,
        token,
        company:
          serializeCompanyProfile(company, req),
      });
    } catch (error) {
      console.log("COMPANY SIGNUP ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Company signup failed",
      });
    }
  }
);

app.post(
  "/company/login",

  async (req, res) => {
    try {
      const email =
        req.body.email?.trim().toLowerCase();
      const password =
        req.body.password?.toString() || "";

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          message: "Email and password are required",
        });
      }

      await ensureLegacyCompany();

      const company =
        mongoose.connection.readyState === 1
          ? await Company.findOne({
            email,
          })
          : findBackupCompanyByEmail(email);

      if (!company || !verifyPassword(password, company.passwordHash)) {
        return res.status(401).json({
          success: false,
          message: "Invalid company login",
        });
      }

      saveBackupCompany({
        companyId: company.companyId,
        companyName: company.companyName,
        adminName: company.adminName,
        email: company.email,
        passwordHash: company.passwordHash,
        adminDashboardPasswordHash:
          company.adminDashboardPasswordHash || "",
        employeePasswordHash: company.employeePasswordHash,
        logo: company.logo,
        themeColor: company.themeColor,
        updatedAt: new Date().toISOString(),
      });

      const token =
        createAdminToken(company);

      await writeAuditLog({
        companyId: company.companyId,
        action: "Admin Login",
        actor: company.adminName,
        entityType: "Company",
        entityId: company.companyId,
        message: `${company.companyName} logged in`,
        metadata: {
          ip: req.ip,
        },
      });

      res.json({
        success: true,
        token,
        company:
          serializeCompanyProfile(company, req),
      });
    } catch (error) {
      console.log("COMPANY LOGIN ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Company login failed",
      });
    }
  }
);

app.post(
  "/company/forgot-password",

  async (req, res) => {
    try {
      const email =
        req.body.email?.trim().toLowerCase();
      const newPassword =
        req.body.newPassword?.toString() || "";

      if (!isValidEmail(email) || !newPassword) {
        return res.status(400).json({
          success: false,
          message: "Valid email and new password are required",
        });
      }

      let company =
        mongoose.connection.readyState === 1
          ? await Company.findOneAndUpdate(
            {
              email,
            },
            {
              passwordHash: hashPassword(newPassword),
            },
            {
              new: true,
            }
          )
          : null;

      if (!company) {
        const backupCompany =
          findBackupCompanyByEmail(email);

        if (backupCompany) {
          company = {
            ...backupCompany,
            passwordHash: hashPassword(newPassword),
          };
          saveBackupCompany(company);
        }
      }

      if (!company) {
        return res.status(404).json({
          success: false,
          message: "No company account found for this email",
        });
      }

      saveBackupCompany({
        companyId: company.companyId,
        companyName: company.companyName,
        adminName: company.adminName,
        email: company.email,
        passwordHash: company.passwordHash,
        adminDashboardPasswordHash:
          company.adminDashboardPasswordHash || "",
        employeePasswordHash:
          company.employeePasswordHash || "",
        logo: company.logo,
        themeColor: company.themeColor,
        updatedAt: new Date().toISOString(),
      });

      res.json({
        success: true,
        message: "Company login password changed. Please login again.",
      });
    } catch (error) {
      console.log("FORGOT PASSWORD ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Password reset failed",
      });
    }
  }
);

// ==========================================
// ADMIN LOGIN
// ==========================================

app.post(
  "/admin/login",

  async (req, res) => {

    const { email, password } =
      req.body;

    if (mongoose.connection.readyState === 1) {
      await ensureLegacyCompany();
    }

      const company =
        mongoose.connection.readyState === 1
          ? await Company.findOne({
          email: email?.trim().toLowerCase(),
          })
          : findBackupCompanyByEmail(email?.trim().toLowerCase());

      if (
        company &&
        (
          hasPasswordHash(company.adminDashboardPasswordHash)
            ? verifyPassword(
              password?.toString() || "",
              company.adminDashboardPasswordHash
            )
            : !password
        )
      ) {
        const token =
          createAdminToken(company);

        await writeAuditLog({
          companyId: company.companyId,
          action: "Admin Login",
          actor: company.adminName,
          entityType: "Company",
          entityId: company.companyId,
          message: `${company.companyName} admin logged in successfully`,
          metadata: {
            ip: req.ip,
          },
        });

        return res.json({
          success: true,
          token,
          company:
            serializeCompanyProfile(company, req),
        });
      }

    if (
      email === ADMIN_EMAIL &&
      password === ADMIN_PASSWORD
    ) {

      const token =
        createAdminToken({
          companyId: DEFAULT_COMPANY_ID,
          companyName: "DG Pass",
          adminName: "Admin",
          email: ADMIN_EMAIL,
        });

      await writeAuditLog({
        companyId: DEFAULT_COMPANY_ID,
        action: "Admin Login",
        actor: "Admin",
        entityType: "Admin",
        entityId: email,
        message: "Admin logged in successfully",
        metadata: {
          ip: req.ip,
        },
      });

      return res.json({
        success: true,
        token,
      });
    }

    res.status(401).json({
      success: false,
      message: "Invalid admin login",
    });
  }
);

app.post(
  "/employee/login",

  async (req, res) => {

    try {
      const companyId =
        getRequestCompanyId(req);

      const name =
        req.body.name?.trim();

      const password =
        req.body.password;

      const company =
        mongoose.connection.readyState === 1
          ? await Company.findOne({
            companyId,
          })
          : readCompanyBackup().find((item) => item.companyId === companyId) || null;
      const employeePasswordOk =
        hasPasswordHash(company?.employeePasswordHash)
          ? verifyPassword(password?.toString() || "", company.employeePasswordHash)
          : !password;

      if (!name || !employeePasswordOk) {

        return res.status(401).json({
          success: false,
          message: "Invalid employee login",
        });
      }

      let employee = null;

      if (mongoose.connection.readyState === 1) {

        employee =
          await Employee.findOne({
            companyId,
            name: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
          });
      }

      if (!employee) {

        const cleanEmployeeKey =
          createEmployeeKey(name);

        employee =
          (await getEmployees(companyId)).find(
            (item) =>
              item.name?.toLowerCase() === name.toLowerCase() ||
              item.key === cleanEmployeeKey
          ) || null;
      }

      if (!employee) {

        return res.status(401).json({
          success: false,
          message: "Employee is not registered in dashboard",
        });
      }

      res.json({
        success: true,
        token: createDashboardToken({
          role: "employee",
          companyId,
          companyName:
            company?.companyName || "DG Pass",
          employeeDbId: employee._id,
          employeeKey: employee.key,
          employeeName: employee.name,
        }),
        employee,
      });

    } catch (error) {

      console.log(
        "EMPLOYEE LOGIN ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Employee login failed",
      });
    }
  }
);

// ==========================================
// EMPLOYEES
// ==========================================

app.get(
  "/employees",

  async (req, res) => {

    try {
      res.set(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, private"
      );

      const employees =
        await getEmployees(
          getRequestCompanyId(req)
        );

      res.json(employees);

    } catch (error) {

      console.log(
        "EMPLOYEE FETCH ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error fetching employees",
      });
    }
  }
);

app.get(
  "/public/company/:companyId/employees",

  async (req, res) => {
    try {
      const companyId =
        req.params.companyId?.toString().trim();

      if (!companyId) {
        return res.status(400).json({
          success: false,
          message: "Company ID is required",
        });
      }

      const company =
        mongoose.connection.readyState === 1
          ? await Company.findOne({
            companyId,
          })
          : readCompanyBackup().find(
            (item) => item.companyId === companyId
          );

      if (!company) {
        return res.status(404).json({
          success: false,
          message: "Company workspace not found",
        });
      }

      res.set(
        "Cache-Control",
        "no-store, no-cache, must-revalidate, private"
      );

      const employees =
        await getEmployees(companyId);

      res.json({
        success: true,
        companyId,
        companyName:
          company.companyName,
        employees,
        updatedAt:
          new Date().toISOString(),
      });
    } catch (error) {
      console.log(
        "PUBLIC EMPLOYEE FETCH ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Unable to load registered employees",
      });
    }
  }
);

app.get(
  "/employee-directory",
  requireDashboardAccess,

  async (req, res) => {
    try {
      const employees =
        await getEmployees(
          getRequestCompanyId(req)
        );

      res.json({
        success: true,
        employees,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error loading employee directory",
      });
    }
  }
);

app.post(
  "/employees",
  requireAdmin,

  async (req, res) => {

    try {

      const name =
        req.body.name?.trim();

      const phone =
        normalizePhone(req.body.phone);

      const email =
        req.body.email?.trim().toLowerCase() || "";

      const department =
        req.body.department?.trim() || "";

      const designation =
        req.body.designation?.trim() || "";

      const usualStayUntilTime =
        req.body.usualStayUntilTime?.trim() || "";

      const availabilityOptions = [
        "Available",
        "Busy",
        "In Meeting",
        "Out of Office",
      ];

      const availability =
        availabilityOptions.includes(req.body.availability)
          ? req.body.availability
          : "Available";
      const companyId =
        getRequestCompanyId(req);

      if (!name || !isValidPhone(phone) || !isValidEmail(email)) {

        return res.status(400).json({
          success: false,
          message: "Employee name, valid phone number, and valid email are required",
        });
      }

      const key =
        createEmployeeKey(name);

      if (!key) {

        return res.status(400).json({
          success: false,
          message: "Employee name must contain letters or numbers",
        });
      }

      const backupEmployees =
        getBackupEmployees()
          .filter((employee) =>
            (employee.companyId || DEFAULT_COMPANY_ID) === companyId
          );

      const existingBackupEmployee =
        backupEmployees.find(
          (employee) => employee.key === key
        );

      const existingEmployee =
        mongoose.connection.readyState === 1
          ? await Employee.findOne({
            companyId,
            key,
          })
          : null;

      if (existingEmployee || existingBackupEmployee) {

        return res.status(409).json({
          success: false,
          message: "Employee already exists",
        });
      }

      let employee =
        normalizeEmployeeRecord({
          name,
          companyId,
          phone,
          email,
          department,
          designation,
          usualStayUntilTime,
          availability,
          key,
        });

      if (mongoose.connection.readyState === 1) {

        employee =
          await Employee.create({
            companyId,
            name,
            phone,
            email,
            department,
            designation,
            usualStayUntilTime,
            availability,
            key,
          });
      }

      if (mongoose.connection.readyState !== 1) {
        const otherEmployees =
          getBackupEmployees()
            .filter((item) =>
              (item.companyId || DEFAULT_COMPANY_ID) !== companyId
            );

        writeEmployeeBackup([
          ...otherEmployees,
          ...backupEmployees,
          employee,
        ]);
      }

      res.status(201).json({
        success: true,
        employee,
        storage:
          mongoose.connection.readyState === 1
            ? "mongodb"
            : "local-backup",
      });

      sendLiveEvent(
        "employees-updated",
        {
          employee,
        }
      );

      await writeAuditLog({
        action: "Employee Added",
        actor: "Admin",
        entityType: "Employee",
        entityId: employee._id,
        message: `${name} was added to the employee directory`,
      });

    } catch (error) {

      console.log(
        "EMPLOYEE CREATE ERROR:",
        error
      );

      const message =
        error.code === 11000
          ? "Employee already exists"
          : "Error adding employee";

      res.status(
        error.code === 11000
          ? 409
          : 500
      ).json({
        success: false,
        message,
      });
    }
  }
);

app.delete(
  "/employees/:id",
  requireAdmin,

  async (req, res) => {

    try {
      const companyId =
        getRequestCompanyId(req);

      let employee = null;

      if (mongoose.connection.readyState === 1) {

        employee =
          await Employee.findOneAndDelete({
            _id: req.params.id,
            companyId,
          });
      }

      const backupEmployees =
        companyId === DEFAULT_COMPANY_ID
          ? getBackupEmployees()
          : [];

      const nextBackupEmployees =
        backupEmployees.filter(
          (item) =>
            item._id !== req.params.id &&
            item.key !== req.params.id
        );

      if (companyId === DEFAULT_COMPANY_ID && nextBackupEmployees.length !== backupEmployees.length) {

        writeEmployeeBackup(nextBackupEmployees);
        employee = employee || true;
      }

      if (!employee) {

        return res.status(404).json({
          success: false,
          message: "Employee not found",
        });
      }

      res.json({
        success: true,
        message: "Employee removed",
      });

      sendLiveEvent(
        "employees-updated",
        {
          removedId: req.params.id,
        }
      );

    } catch (error) {

      console.log(
        "EMPLOYEE DELETE ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error removing employee",
      });
    }
  }
);

// ==========================================
// MEETING ROOMS
// ==========================================

app.get(
  "/meeting-rooms",
  requireDashboardAccess,

  async (req, res) => {
    try {
      const companyId =
        getRequestCompanyId(req);
      const rooms =
        mongoose.connection.readyState === 1
          ? await MeetingRoom.find({
            companyId,
          }).sort({
            floor: 1,
            roomNumber: 1,
          })
          : readJsonBackup(ROOM_BACKUP_FILE, []);

      const activeVisitors =
        mongoose.connection.readyState === 1
          ? await Visitor.find({
            companyId,
            assignedRoom: {
              $ne: "",
            },
            status: {
              $in: ["Approved", "Pending", "No Response Yet"],
            },
          })
          : readVisitorBackup().filter((visitor) =>
            visitor.assignedRoom &&
            ["Approved", "Pending", "No Response Yet"].includes(visitor.status)
          );

      const occupancy =
        activeVisitors.reduce((lookup, visitor) => {
          const roomId =
            visitor.assignedRoom?.toString();

          if (roomId) {
            lookup[roomId] = (lookup[roomId] || 0) + 1;
          }

          return lookup;
        }, {});

      res.json({
        success: true,
        rooms:
          rooms.map((room) => ({
            ...(room.toObject?.() || room),
            occupancy:
              occupancy[room._id?.toString?.() || room._id] || 0,
          })),
      });
    } catch (error) {
      console.log("ROOM FETCH ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error loading meeting rooms",
      });
    }
  }
);

app.post(
  "/meeting-rooms",
  requireAdmin,

  async (req, res) => {
    try {
      const name =
        req.body.name?.trim();
      const roomNumber =
        req.body.roomNumber?.trim();

      if (!name || !roomNumber) {
        return res.status(400).json({
          success: false,
          message: "Room name and room number are required",
        });
      }

      const cleanRoom = {
        name,
        roomNumber,
        floor:
          req.body.floor?.trim() || "",
        capacity:
          Number(req.body.capacity) || 4,
        status:
          ["Available", "Occupied", "Maintenance"].includes(req.body.status)
            ? req.body.status
            : "Available",
        notes:
          req.body.notes?.trim() || "",
      };

      const room =
        mongoose.connection.readyState === 1
          ? await MeetingRoom.create({
            ...cleanRoom,
            companyId: getRequestCompanyId(req),
          })
          : makeBackupRecord(cleanRoom);

      if (mongoose.connection.readyState !== 1) {
        writeJsonBackup(
          ROOM_BACKUP_FILE,
          [
            room,
            ...readJsonBackup(ROOM_BACKUP_FILE, []),
          ]
        );
      }

      res.status(201).json({
        success: true,
        room,
      });

      sendLiveEvent("rooms-updated", {
        roomId: room._id,
      });

      await writeAuditLog({
        action: "Meeting Room Added",
        actor: "Admin",
        entityType: "MeetingRoom",
        entityId: room._id,
        message: `${room.name} was added`,
      });
    } catch (error) {
      console.log("ROOM CREATE ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error adding meeting room",
      });
    }
  }
);

app.put(
  "/meeting-rooms/:id",
  requireAdmin,

  async (req, res) => {
    try {
      const companyId =
        getRequestCompanyId(req);
      const updates = {
        name: req.body.name?.trim(),
        roomNumber: req.body.roomNumber?.trim(),
        floor: req.body.floor?.trim() || "",
        capacity: Number(req.body.capacity) || 4,
        status:
          ["Available", "Occupied", "Maintenance"].includes(req.body.status)
            ? req.body.status
            : "Available",
        notes: req.body.notes?.trim() || "",
      };

      Object.keys(updates).forEach((key) => {
        if (updates[key] === undefined) {
          delete updates[key];
        }
      });

      const room =
        await MeetingRoom.findOneAndUpdate(
          {
            _id: req.params.id,
            companyId,
          },
          updates,
          {
            new: true,
          }
        );

      if (!room) {
        return res.status(404).json({
          success: false,
          message: "Meeting room not found",
        });
      }

      res.json({
        success: true,
        room,
      });

      sendLiveEvent("rooms-updated", {
        roomId: room._id,
      });
    } catch (error) {
      console.log("ROOM UPDATE ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error updating meeting room",
      });
    }
  }
);

app.delete(
  "/meeting-rooms/:id",
  requireAdmin,

  async (req, res) => {
    try {
      const companyId =
        getRequestCompanyId(req);
      let room =
        mongoose.connection.readyState === 1
          ? await MeetingRoom.findOneAndDelete({
            _id: req.params.id,
            companyId,
          })
          : null;

      if (mongoose.connection.readyState !== 1) {
        const rooms =
          readJsonBackup(ROOM_BACKUP_FILE, []);
        const nextRooms =
          rooms.filter((item) => item._id !== req.params.id);
        room =
          rooms.find((item) => item._id === req.params.id);
        writeJsonBackup(ROOM_BACKUP_FILE, nextRooms);
      }

      if (!room) {
        return res.status(404).json({
          success: false,
          message: "Meeting room not found",
        });
      }

      res.json({
        success: true,
        message: "Meeting room deleted",
      });

      sendLiveEvent("rooms-updated", {
        deletedId: req.params.id,
      });
    } catch (error) {
      console.log("ROOM DELETE ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error deleting meeting room",
      });
    }
  }
);

// ==========================================
// ANNOUNCEMENTS
// ==========================================

app.get(
  "/announcements",
  requireDashboardAccess,

    async (req, res) => {
    try {
      const companyId =
        getRequestCompanyId(req);
      if (mongoose.connection.readyState !== 1) {
        return res.json({
          success: true,
          announcements:
            readJsonBackup(ANNOUNCEMENT_BACKUP_FILE, []),
        });
      }

      const now =
        new Date();
      const announcements =
        await Announcement.find({
          companyId,
          $or: [
            { expiresAt: { $exists: false } },
            { expiresAt: null },
            { expiresAt: { $gte: now } },
          ],
        }).sort({
          createdAt: -1,
        });

      res.json({
        success: true,
        announcements,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error loading announcements",
      });
    }
  }
);

app.post(
  "/announcements",
  requireAdmin,

  async (req, res) => {
    try {
      const companyId =
        getRequestCompanyId(req);
      const title =
        req.body.title?.trim();
      const message =
        req.body.message?.trim();

      if (!title || !message) {
        return res.status(400).json({
          success: false,
          message: "Announcement title and message are required",
        });
      }

      const cleanAnnouncement = {
        title,
        message,
        priority:
          ["Info", "Important", "Urgent"].includes(req.body.priority)
            ? req.body.priority
            : "Info",
        active:
          req.body.active !== false,
        expiresAt:
          req.body.expiresAt
            ? new Date(req.body.expiresAt)
            : null,
      };

      const announcement =
        mongoose.connection.readyState === 1
          ? await Announcement.create({
            ...cleanAnnouncement,
            companyId,
          })
          : makeBackupRecord(cleanAnnouncement);

      if (mongoose.connection.readyState !== 1) {
        writeJsonBackup(
          ANNOUNCEMENT_BACKUP_FILE,
          [
            announcement,
            ...readJsonBackup(ANNOUNCEMENT_BACKUP_FILE, []),
          ]
        );
      }

      res.status(201).json({
        success: true,
        announcement,
      });

      sendLiveEvent("announcements-updated", {
        announcementId: announcement._id,
      });

      await writeAuditLog({
        companyId,
        action: "Announcement Created",
        actor: "Admin",
        entityType: "Announcement",
        entityId: announcement._id,
        message: announcement.title,
      });
    } catch (error) {
      console.log("ANNOUNCEMENT CREATE ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error creating announcement",
      });
    }
  }
);

app.delete(
  "/announcements/:id",
  requireAdmin,

  async (req, res) => {
    try {
      const companyId =
        getRequestCompanyId(req);
      let announcement =
        mongoose.connection.readyState === 1
          ? await Announcement.findOneAndDelete({
            _id: req.params.id,
            companyId,
          })
          : null;

      if (mongoose.connection.readyState !== 1) {
        const announcements =
          readJsonBackup(ANNOUNCEMENT_BACKUP_FILE, []);
        const nextAnnouncements =
          announcements.filter((item) => item._id !== req.params.id);
        announcement =
          announcements.find((item) => item._id === req.params.id);
        writeJsonBackup(ANNOUNCEMENT_BACKUP_FILE, nextAnnouncements);
      }

      if (!announcement) {
        return res.status(404).json({
          success: false,
          message: "Announcement not found",
        });
      }

      res.json({
        success: true,
        message: "Announcement deleted",
      });

      sendLiveEvent("announcements-updated", {
        deletedId: req.params.id,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error deleting announcement",
      });
    }
  }
);

// ==========================================
// AUDIT LOGS
// ==========================================

app.get(
  "/audit-logs",
  requireAdmin,

  async (req, res) => {
    try {
      const companyId =
        getRequestCompanyId(req);
      const logs =
        mongoose.connection.readyState === 1
          ? await AuditLog.find({
            companyId,
          })
            .sort({
              createdAt: -1,
            })
            .limit(250)
          : readJsonBackup(AUDIT_BACKUP_FILE, []).slice(0, 250);

      res.json({
        success: true,
        logs,
      });
    } catch (error) {
      res.status(500).json({
        success: false,
        message: "Error loading audit logs",
      });
    }
  }
);

app.put(
  "/employees/:id",
  requireAdmin,

  async (req, res) => {

    try {
      const companyId =
        getRequestCompanyId(req);

      const availabilityOptions = [
        "Available",
        "Busy",
        "In Meeting",
        "Out of Office",
      ];

      const updates = {
        department:
          req.body.department?.trim() || "",
        designation:
          req.body.designation?.trim() || "",
        usualStayUntilTime:
          req.body.usualStayUntilTime?.trim() || "",
      };

      if (req.body.name?.trim()) {
        updates.name = req.body.name.trim();
      }

      if (req.body.phone) {
        updates.phone =
          normalizePhone(req.body.phone);
      }

      if (req.body.email) {
        updates.email =
          req.body.email.trim().toLowerCase();
      }

      if (availabilityOptions.includes(req.body.availability)) {
        updates.availability =
          req.body.availability;
      }

      let employee =
        null;

      if (mongoose.connection.readyState === 1) {
        employee =
          await Employee.findOneAndUpdate(
            {
              _id: req.params.id,
              companyId,
            },
            updates,
            {
              new: true,
            }
          );
      } else {
        const backupEmployees =
          getBackupEmployees();
        const nextEmployees =
          backupEmployees.map((item) => {
            if (
              item._id !== req.params.id &&
              item.key !== req.params.id
            ) {
              return item;
            }

            employee =
              normalizeEmployeeRecord({
                ...item,
                ...updates,
              });
            return employee;
          });

        writeEmployeeBackup(nextEmployees);
      }

      if (!employee) {
        return res.status(404).json({
          success: false,
          message: "Employee not found",
        });
      }

      if (mongoose.connection.readyState === 1) {
        writeEmployeeBackup(
          await Employee.find({
            companyId: DEFAULT_COMPANY_ID,
          }).sort({
            name: 1,
          })
        );
      }

      res.json({
        success: true,
        employee,
      });

      sendLiveEvent(
        "employees-updated",
        {
          employee,
        }
      );

      await writeAuditLog({
        companyId,
        action: "Employee Updated",
        actor: "Admin",
        entityType: "Employee",
        entityId: employee._id,
        message: `${employee.name} profile was updated`,
      });

    } catch (error) {

      console.log(
        "EMPLOYEE UPDATE ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error updating employee",
      });
    }
  }
);

// ==========================================
// EARLY ACCESS PASSES
// ==========================================

app.get(
  "/early-access",
  requireDashboardAccess,

  async (req, res) => {

    try {
      const companyId =
        getRequestCompanyId(req);

      await expireDueEarlyAccessPasses();

      if (mongoose.connection.readyState !== 1) {
        const passes =
          readJsonBackup(EARLY_ACCESS_BACKUP_FILE, [])
            .filter((pass) => (pass.companyId || DEFAULT_COMPANY_ID) === companyId)
            .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

        return res.json(passes);
      }

      const passes =
        await EarlyAccessPass.find({
          companyId,
        })
          .sort({
            createdAt: -1,
          });

      await Promise.all(
        passes
          .filter((pass) =>
            !pass.passUrl ||
            pass.passUrl.includes("localhost") ||
            pass.passUrl.includes("127.0.0.1")
          )
          .map((pass) => {
            pass.passUrl =
              `${getPublicBaseUrl(req)}/early-access/pass/${encodeURIComponent(pass.passCode)}`;
            pass.qrPayload =
              pass.passUrl;
            return pass.save();
          })
      );

      res.json(
        await EarlyAccessPass.find({
          companyId,
        })
          .sort({
            createdAt: -1,
          })
      );

    } catch (error) {

      console.log(
        "EARLY ACCESS FETCH ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error fetching early access passes",
      });
    }
  }
);

app.post(
  "/early-access",
  requireDashboardAccess,

  async (req, res) => {

    try {
      const companyId =
        getRequestCompanyId(req);

      const cleanPass =
        normalizeEarlyAccess(req.body);

      if (
        !cleanPass.name ||
        !isValidPhone(cleanPass.mobile) ||
        !cleanPass.email ||
        !isValidEmail(cleanPass.email) ||
        !cleanPass.purpose ||
        !cleanPass.meetPerson ||
        !cleanPass.startDate ||
        !cleanPass.expiryDate ||
        !cleanPass.visitTime
      ) {

        return res.status(400).json({
          success: false,
          message:
            "Guest name, valid mobile, valid email, purpose, host, start date, expiry date, and time are required",
        });
      }

      const expiresAt =
        getEndOfDay(cleanPass.expiryDate);

      if (!expiresAt) {

        return res.status(400).json({
          success: false,
          message: "Please enter a valid expiry date",
        });
      }

      const employee =
        await getEmployeeByKey(cleanPass.meetPerson, companyId);

      const passCode =
        await createUniquePassCode();

      const passUrl =
        `${getPublicBaseUrl(req)}/early-access/pass/${encodeURIComponent(passCode)}`;

      let pass =
        makeBackupRecord({
          ...cleanPass,
          companyId,
          hostName:
            employee?.name ||
            cleanPass.meetPerson,
          passCode,
          passUrl,
          qrPayload:
            passUrl,
          status:
            expiresAt <= new Date()
              ? "Expired"
              : "Scheduled",
          expiresAt: expiresAt.toISOString(),
        });

      if (mongoose.connection.readyState === 1) {
        pass =
          await EarlyAccessPass.create({
            ...pass,
            expiresAt,
          });
      } else {
        const passes =
          readJsonBackup(EARLY_ACCESS_BACKUP_FILE, []);
        writeJsonBackup(
          EARLY_ACCESS_BACKUP_FILE,
          [pass, ...passes]
        );
      }

      let smsResult = {
        sent: false,
        reason: "Twilio is not configured",
      };
      let emailResult = {
        sent: false,
        reason: "Email is not configured",
      };

      try {

        smsResult =
          await sendEarlyAccessSms(pass);

      } catch (smsError) {

        smsResult = {
          sent: false,
          reason:
            smsError.message ||
            "SMS delivery failed",
        };

        console.log(
          "EARLY ACCESS SMS ERROR:",
          smsError
        );
      }

      try {

        emailResult =
          await sendEarlyAccessEmail(pass);

      } catch (mailError) {

        emailResult = {
          sent: false,
          reason:
            mailError.message ||
            "Email delivery failed",
        };

        console.log(
          "EARLY ACCESS EMAIL ERROR:",
          mailError
        );
      }

      pass.smsStatus = smsResult;
      pass.emailStatus = emailResult;

      if (mongoose.connection.readyState === 1) {
        await pass.save();
      } else {
        const passes =
          readJsonBackup(EARLY_ACCESS_BACKUP_FILE, []);
        writeJsonBackup(
          EARLY_ACCESS_BACKUP_FILE,
          passes.map((item) =>
            item._id === pass._id
              ? pass
              : item
          )
        );
      }

      res.status(201).json({
        success: true,
        pass,
        sms:
          smsResult,
        email:
          emailResult,
      });

      sendLiveEvent(
        "early-access-updated",
        {
          passId: pass._id,
          status: pass.status,
        }
      );

    } catch (error) {

      console.log(
        "EARLY ACCESS CREATE ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error creating early access pass",
      });
    }
  }
);

app.put(
  "/early-access/:id/status",
  requireDashboardAccess,

  async (req, res) => {

    try {
      const companyId =
        getRequestCompanyId(req);

      const allowedStatuses = [
        "Scheduled",
        "Checked In",
        "Cancelled",
        "Expired",
      ];

      if (!allowedStatuses.includes(req.body.status)) {

        return res.status(400).json({
          success: false,
          message: "Invalid early access status",
        });
      }

      const update = {
        status: req.body.status,
      };

      if (req.body.status === "Checked In") {
        update.checkedInAt = new Date();
      }

      const pass =
        mongoose.connection.readyState === 1
          ? await EarlyAccessPass.findOneAndUpdate(
            {
              _id: req.params.id,
              companyId,
            },
            update,
            {
              new: true,
            }
          )
          : (() => {
            const passes =
              readJsonBackup(EARLY_ACCESS_BACKUP_FILE, []);
            let updatedPass = null;
            const nextPasses =
              passes.map((item) => {
                if (
                  item._id !== req.params.id ||
                  (item.companyId || DEFAULT_COMPANY_ID) !== companyId
                ) {
                  return item;
                }

                updatedPass = {
                  ...item,
                  ...update,
                  updatedAt: new Date().toISOString(),
                };
                return updatedPass;
              });

            writeJsonBackup(EARLY_ACCESS_BACKUP_FILE, nextPasses);
            return updatedPass;
          })();

      if (!pass) {

        return res.status(404).json({
          success: false,
          message: "Early access pass not found",
        });
      }

      res.json({
        success: true,
        pass,
      });

      sendLiveEvent(
        "early-access-updated",
        {
          passId: pass._id,
          status: pass.status,
        }
      );

    } catch (error) {

      console.log(
        "EARLY ACCESS STATUS ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error updating early access pass",
      });
    }
  }
);

app.post(
  "/early-access/:id/resend",
  requireDashboardAccess,

  async (req, res) => {

    try {
      const companyId =
        getRequestCompanyId(req);

      const pass =
        mongoose.connection.readyState === 1
          ? await EarlyAccessPass.findOne({
            _id: req.params.id,
            companyId,
          })
          : readJsonBackup(EARLY_ACCESS_BACKUP_FILE, [])
            .find((item) =>
              item._id === req.params.id &&
              (item.companyId || DEFAULT_COMPANY_ID) === companyId
            );

      if (!pass) {

        return res.status(404).json({
          success: false,
          message: "Early access pass not found",
        });
      }

      pass.passUrl =
        `${getPublicBaseUrl(req)}/early-access/pass/${encodeURIComponent(pass.passCode)}`;
      pass.qrPayload =
        pass.passUrl;

      let smsResult = {
        sent: false,
        reason: "Twilio is not configured",
      };
      let emailResult = {
        sent: false,
        reason: "Email is not configured",
      };

      try {

        smsResult =
          await sendEarlyAccessSms(pass);

      } catch (smsError) {

        smsResult = {
          sent: false,
          reason:
            smsError.message ||
            "SMS delivery failed",
        };
      }

      try {

        emailResult =
          await sendEarlyAccessEmail(pass);

      } catch (mailError) {

        emailResult = {
          sent: false,
          reason:
            mailError.message ||
            "Email delivery failed",
        };
      }

      pass.smsStatus = smsResult;
      pass.emailStatus = emailResult;

      if (mongoose.connection.readyState === 1) {
        await pass.save();
      } else {
        const passes =
          readJsonBackup(EARLY_ACCESS_BACKUP_FILE, []);
        writeJsonBackup(
          EARLY_ACCESS_BACKUP_FILE,
          passes.map((item) =>
            item._id === pass._id
              ? pass
              : item
          )
        );
      }

      res.json({
        success: true,
        pass,
        sms:
          smsResult,
        email:
          emailResult,
      });

      sendLiveEvent(
        "early-access-updated",
        {
          passId: pass._id,
          status: pass.status,
        }
      );

    } catch (error) {

      console.log(
        "EARLY ACCESS RESEND ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error resending early access invite",
      });
    }
  }
);

app.delete(
  "/early-access/:id",
  requireDashboardAccess,

  async (req, res) => {

    try {
      const companyId =
        getRequestCompanyId(req);

      const pass =
        mongoose.connection.readyState === 1
          ? await EarlyAccessPass.findOneAndDelete({
            _id: req.params.id,
            companyId,
          })
          : (() => {
            const passes =
              readJsonBackup(EARLY_ACCESS_BACKUP_FILE, []);
            const passToDelete =
              passes.find((item) =>
                item._id === req.params.id &&
                (item.companyId || DEFAULT_COMPANY_ID) === companyId
              );

            if (passToDelete) {
              writeJsonBackup(
                EARLY_ACCESS_BACKUP_FILE,
                passes.filter((item) => item._id !== req.params.id)
              );
            }

            return passToDelete;
          })();

      if (!pass) {

        return res.status(404).json({
          success: false,
          message: "Early access pass not found",
        });
      }

      res.json({
        success: true,
        message: "Early access pass deleted",
      });

      sendLiveEvent(
        "early-access-updated",
        {
          deletedId: req.params.id,
        }
      );

    } catch (error) {

      console.log(
        "EARLY ACCESS DELETE ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error deleting early access pass",
      });
    }
  }
);

const renderEarlyAccessPage = (pass, req) => {

  const checkInUrl =
    `${getPublicBaseUrl(req)}/early-access/check-in/${encodeURIComponent(pass.passCode)}`;
  const qrUrl =
    getQrImageUrl(pass.passUrl, 220);
  const statusClass =
    pass.status.replace(/\s/g, "").toLowerCase();

  return `
    <!doctype html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Early Access Pass</title>
        <style>
          * { box-sizing: border-box; }
          body {
            min-height: 100vh;
            margin: 0;
            display: grid;
            place-items: center;
            padding: 22px;
            font-family: Arial, sans-serif;
            color: #f8fafc;
            background:
              radial-gradient(circle at 20% 10%, rgba(14, 165, 233, 0.18), transparent 30%),
              radial-gradient(circle at 80% 0%, rgba(124, 58, 237, 0.2), transparent 30%),
              #020617;
          }
          main {
            width: min(560px, 100%);
            padding: 24px;
            border: 1px solid rgba(148, 163, 184, 0.2);
            border-radius: 18px;
            background: rgba(15, 23, 42, 0.94);
            box-shadow: 0 24px 80px rgba(0, 0, 0, 0.42);
          }
          .top {
            display: flex;
            justify-content: space-between;
            gap: 18px;
            align-items: flex-start;
          }
          h1 { margin: 12px 0 8px; font-size: 28px; }
          p { color: #cbd5e1; line-height: 1.5; }
          img {
            width: 142px;
            height: 142px;
            padding: 8px;
            border-radius: 14px;
            background: #fff;
          }
          .badge {
            display: inline-flex;
            padding: 7px 10px;
            border-radius: 9px;
            font-size: 12px;
            font-weight: 900;
            color: #38bdf8;
            background: rgba(14, 165, 233, 0.16);
          }
          .badge.checkedin { color: #86efac; background: rgba(34, 197, 94, 0.16); }
          .badge.cancelled,
          .badge.expired { color: #fca5a5; background: rgba(239, 68, 68, 0.16); }
          dl {
            display: grid;
            grid-template-columns: 92px 1fr;
            gap: 10px 14px;
            margin: 22px 0;
            padding: 16px;
            border-radius: 14px;
            background: rgba(2, 6, 23, 0.44);
          }
          dt { color: #64748b; font-size: 13px; }
          dd { margin: 0; color: #e2e8f0; font-weight: 700; overflow-wrap: anywhere; }
          a {
            height: 48px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 100%;
            border-radius: 12px;
            color: #fff;
            text-decoration: none;
            font-weight: 900;
            background: linear-gradient(135deg, #7c3aed, #2563eb);
          }
          .disabled {
            opacity: 0.56;
            pointer-events: none;
          }
          @media (max-width: 520px) {
            .top { display: block; }
            img { margin-top: 16px; }
          }
        </style>
      </head>
      <body>
        <main>
          <div class="top">
            <div>
              <span class="badge ${statusClass}">${pass.status}</span>
              <h1>${pass.name}</h1>
              <p>Smart Visitor early access pass</p>
            </div>
            <img src="${qrUrl}" alt="Early access QR code" />
          </div>
          <dl>
            <dt>Pass</dt><dd>${pass.passCode}</dd>
            <dt>Company</dt><dd>${pass.company || "Not provided"}</dd>
            <dt>Purpose</dt><dd>${pass.purpose}</dd>
            <dt>Host</dt><dd>${pass.hostName || pass.meetPerson}</dd>
            <dt>Start</dt><dd>${pass.startDate || pass.visitDate} ${pass.visitTime}</dd>
            <dt>Expires</dt><dd>${pass.expiryDate || "Not set"}</dd>
            <dt>Status</dt><dd>${pass.status}</dd>
            <dt>Mobile</dt><dd>${pass.mobile}</dd>
            <dt>Email</dt><dd>${pass.email || "Not provided"}</dd>
          </dl>
          <p>${pass.instructions || "Please show this pass at reception."}</p>
          <a class="${pass.status === "Scheduled" ? "" : "disabled"}" href="${checkInUrl}">
            ${pass.status === "Scheduled" ? "Check In Now" : `Pass ${pass.status}`}
          </a>
        </main>
      </body>
    </html>
  `;
};

app.get(
  "/early-access/pass/:code",

  async (req, res) => {

    try {

      await expireDueEarlyAccessPasses();

      const pass =
        await EarlyAccessPass.findOne({
          passCode: req.params.code,
        });

      if (!pass) {

        return res.status(404).send(
          "<h1>Pass not found</h1><p>This early access pass is invalid.</p>"
        );
      }

      if (
        pass.expiresAt &&
        pass.expiresAt < new Date() &&
        pass.status === "Scheduled"
      ) {

        pass.status = "Expired";
        await pass.save();
      }

      if (
        !pass.passUrl ||
        pass.passUrl.includes("localhost") ||
        pass.passUrl.includes("127.0.0.1")
      ) {

        pass.passUrl =
          `${getPublicBaseUrl(req)}/early-access/pass/${encodeURIComponent(pass.passCode)}`;
        pass.qrPayload =
          pass.passUrl;
        await pass.save();
      }

      res.send(
        renderEarlyAccessPage(pass, req)
      );

    } catch (error) {

      console.log(
        "EARLY ACCESS PASS PAGE ERROR:",
        error
      );

      res.status(500).send(
        "<h1>Pass error</h1><p>Please contact reception.</p>"
      );
    }
  }
);

app.get(
  "/early-access/check-in/:code",

  async (req, res) => {

    try {

      const pass =
        await EarlyAccessPass.findOne({
          passCode: req.params.code,
        });

      if (!pass) {

        return res.status(404).send(
          "<h1>Pass not found</h1><p>This early access pass is invalid.</p>"
        );
      }

      if (
        pass.expiresAt &&
        pass.expiresAt < new Date() &&
        pass.status === "Scheduled"
      ) {

        pass.status = "Expired";
        await pass.save();
      }

      if (pass.status === "Scheduled") {

        pass.status = "Checked In";
        pass.checkedInAt = new Date();
        await pass.save();

        await Visitor.create({
          mobile: pass.mobile,
          role: "visitor",
          country: "",
          name: pass.name,
          email: pass.email || "",
          company: pass.company,
          purpose: pass.purpose,
          meetPerson: pass.meetPerson,
          entryTime:
            new Date().toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
            }),
          guests: "0",
            signature: "",
            repeatVisitor: true,
            previousVisitCount: 1,
            status: "Approved",
          });

        await writeAuditLog({
          action: "Visitor Checked In",
          actor: "Early Access",
          entityType: "Visitor",
          entityId: pass._id,
          message: `${pass.name} checked in using early access`,
        });

        sendLiveEvent(
          "visitors-updated",
          {
            source: "early-access",
          }
        );
      }

      sendLiveEvent(
        "early-access-updated",
        {
          passId: pass._id,
          status: pass.status,
        }
      );

      res.send(`
        <!doctype html>
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            <title>Early Access Check-in</title>
            <style>
              body {
                min-height: 100vh;
                margin: 0;
                display: grid;
                place-items: center;
                font-family: Arial, sans-serif;
                color: #f8fafc;
                background: #020617;
              }
              main {
                width: min(520px, calc(100% - 32px));
                padding: 28px;
                border: 1px solid rgba(148, 163, 184, 0.2);
                border-radius: 18px;
                background: rgba(15, 23, 42, 0.92);
              }
              h1 { margin: 0 0 12px; }
              p { color: #cbd5e1; line-height: 1.5; }
              strong { color: #86efac; }
            </style>
          </head>
          <body>
            <main>
              <h1>${pass.status === "Checked In" ? "Check-in complete" : pass.status}</h1>
              <p><strong>${pass.name}</strong>, your early access pass is ${pass.status.toLowerCase()}.</p>
              <p>Host: ${pass.hostName || pass.meetPerson}</p>
              <p>Pass: ${pass.passCode}</p>
            </main>
          </body>
        </html>
      `);

    } catch (error) {

      console.log(
        "EARLY ACCESS CHECK-IN ERROR:",
        error
      );

      res.status(500).send(
        "<h1>Check-in error</h1><p>Please contact reception.</p>"
      );
    }
  }
);

// ==========================================
// SAVE VISITOR
// ==========================================

app.post(
  "/visitor",

  async (req, res) => {

    try {

      const cleanVisitor =
        normalizeVisitor(req.body);
      const token =
        req.headers.authorization
          ?.replace("Bearer ", "") ||
        req.query.token;
      const payload =
        getTokenPayload(token);
      const companyId =
        payload?.companyId ||
        req.headers["x-company-id"] ||
        req.query.companyId ||
        req.body.companyId ||
        DEFAULT_COMPANY_ID;

      cleanVisitor.companyId =
        companyId;

      const systemSettings =
        await getSystemSettings(companyId);

      const visitorType =
        cleanVisitor.visitorType || "meeting";

      let recognizedEmployee = null;

      if (visitorType === "employee") {
        recognizedEmployee =
          await ensureEmployeeFromVisitor(cleanVisitor);

        if (recognizedEmployee) {
          cleanVisitor.meetPerson =
            recognizedEmployee.key;
          cleanVisitor.email =
            cleanVisitor.email ||
            recognizedEmployee.email ||
            "";
          cleanVisitor.department =
            cleanVisitor.department ||
            recognizedEmployee.department ||
            "";
        }
      }

      const approvalRequired =
        systemSettings.visitor.approvalRequired &&
        !["employee", "delivery", "vendor"].includes(visitorType);

      const requiredFieldChecks = [
        [visitorType !== "employee", cleanVisitor.mobile, "Mobile number"],
        [true, cleanVisitor.name, "Name"],
        [visitorType === "meeting", cleanVisitor.purpose, "Purpose"],
        [visitorType === "meeting", cleanVisitor.meetPerson, "Meet person"],
        [visitorType === "vendor", cleanVisitor.serviceType, "Service type"],
      ];

      const missingFields =
        requiredFieldChecks
          .filter(([enabled, value]) => enabled && !value)
          .map(([, , label]) => label);

      if (missingFields.length > 0) {

        return res.status(400).json({
          success: false,
          message: `${missingFields.join(", ")} ${missingFields.length === 1 ? "is" : "are"} required`,
        });
      }

      if (
        cleanVisitor.email &&
        !isValidEmail(cleanVisitor.email)
      ) {

        return res.status(400).json({
          success: false,
          message: "Please enter a valid visitor email",
        });
      }

      let historyMatches = [];

      if (mongoose.connection.readyState === 1) {
        const historyFilters = [];

        if (cleanVisitor.mobile) {
          historyFilters.push({
            mobile: cleanVisitor.mobile,
            companyId,
          });
        }

        if (cleanVisitor.email) {
          historyFilters.push({
            email: cleanVisitor.email,
            companyId,
          });
        }

        if (historyFilters.length > 0) {
          historyMatches =
            await Visitor.find({
              companyId,
              $or: historyFilters,
            })
              .sort({
                createdAt: -1,
              })
              .limit(10);
        }
      } else {
        historyMatches =
          readVisitorBackup().filter((visitor) =>
            (visitor.companyId || DEFAULT_COMPANY_ID) === companyId &&
            (
              visitor.mobile === cleanVisitor.mobile ||
            (
              cleanVisitor.email &&
              visitor.email === cleanVisitor.email
            )
            )
          );
      }

      // SAVE TO DATABASE
      const now =
        new Date();

      const approvalDeadlineAt =
        new Date(
          now.getTime() +
            APPROVAL_WINDOW_MINUTES * 60000
        );

      let visitor =
        new Visitor({

          ...cleanVisitor,

          visitorId:
            createVisitorPublicId(),

          passId:
            `PASS-${Date.now().toString(36).toUpperCase()}`,

          approvalRequestedAt:
            now,

          approvalDeadlineAt,

          checkoutToken: "",

          checkoutQrPayload: "",

          repeatVisitor:
            historyMatches.length > 0,

          previousVisitCount:
            historyMatches.length,

          lastVisitAt:
            historyMatches[0]?.createdAt ||
            historyMatches[0]?.checkedOutAt ||
            null,

          status:
            approvalRequired
              ? "Pending"
              : "Approved",
        });

      const checkoutAllowed =
        !["delivery", "vendor"].includes(visitorType);

      if (!approvalRequired && checkoutAllowed) {
        visitor.checkoutToken =
          crypto.randomBytes(16).toString("hex");
        visitor.checkoutQrPayload =
          buildCheckoutQrPayload(visitor, req);
      }

      if (mongoose.connection.readyState === 1) {

        await visitor.save();

      } else {

        visitor =
          saveVisitorBackup({
            _id:
              visitor._id.toString(),
            ...cleanVisitor,
            visitorId:
              visitor.visitorId,
            passId:
              visitor.passId,
            approvalRequestedAt:
              now.toISOString(),
            approvalDeadlineAt:
              approvalDeadlineAt.toISOString(),
            checkoutToken:
              visitor.checkoutToken || "",
            checkoutQrPayload:
              visitor.checkoutQrPayload || "",
            repeatVisitor:
              visitor.repeatVisitor,
            previousVisitCount:
              visitor.previousVisitCount,
            lastVisitAt:
              visitor.lastVisitAt,
            status:
              visitor.status,
          });
      }

      console.log(
        "VISITOR SAVED"
      );

      if (visitorType === "employee") {
        if (
          systemSettings.automations.employeeStayUntilAutoFill &&
          cleanVisitor.stayUntilTime
        ) {
          await updateEmployeeUsualStayUntilByKey(
            cleanVisitor.meetPerson,
            cleanVisitor.stayUntilTime,
            companyId
          );
        }

        if (systemSettings.automations.autoEmployeeAvailability) {
          await updateEmployeeAvailabilityByKey(
            cleanVisitor.meetPerson,
            "In Meeting",
            companyId
          );
        }
      }

      // SMS

      const meetPerson =
        (cleanVisitor.meetPerson || defaultEmployees[0]?.key || "")
          ?.toLowerCase()
          ?.trim();

      const employee =
        await getEmployeeByKey(meetPerson, companyId);

      const fallbackEmployee =
        defaultEmployees.find(
          (item) =>
            item.key === meetPerson
        );

      const smsEmployee = {
        name:
          employee?.name ||
          fallbackEmployee?.name,
        phone:
          employee?.phone ||
            fallbackEmployee?.phone,
        email:
          employee?.email ||
          fallbackEmployee?.email,
      };

      console.log(
        "SMS RECIPIENT:",
        smsEmployee.phone
      );

      let smsResult = {
        sent: false,
        reason: "Employee phone number is missing",
      };

      let emailResult = {
        sent: false,
        reason: "Employee email is missing",
      };

      if (
        systemSettings.notifications.smsNotifications &&
        systemSettings.notifications.visitorApprovalSms &&
        approvalRequired
      ) {
        try {

          smsResult =
            await sendVisitorSms(
              smsEmployee,
              visitor,
              req
            );

          if (smsResult.sent) {

            console.log(
              "SMS SENT:",
              smsResult.sid
            );
          }

        } catch (smsError) {
          const attemptedPhone =
            normalizePhone(smsEmployee.phone);
          const unverified =
            /unverified|not a valid phone number|is not a verified/i.test(
              smsError.message || ""
            );

          smsResult = {
            sent: false,
            reason:
              unverified
                ? `Twilio says ${attemptedPhone || "this number"} is not verified for this trial account. Verify exactly this number in Twilio, including +91.`
                : smsError.message ||
                  "SMS delivery failed",
            to:
              attemptedPhone,
          };

          console.log(
            "SMS ERROR:",
            smsError
          );
        }
      } else {
        smsResult = {
          sent: false,
          reason: "Visitor approval SMS is disabled in settings",
        };
      }

      if (
        systemSettings.notifications.emailNotifications &&
        systemSettings.notifications.approvalEmail &&
        approvalRequired
      ) {
        try {

          emailResult =
            await sendVisitorApprovalEmail(
              smsEmployee,
              visitor,
              req
            );

          if (emailResult.sent) {

            console.log(
              "APPROVAL EMAIL SENT:",
              emailResult.messageId
            );
          }

        } catch (emailError) {

          emailResult = {
            sent: false,
            reason:
              emailError.message ||
              "Approval email failed",
          };

          console.log(
            "APPROVAL EMAIL ERROR:",
            emailError
          );
        }
      } else {
        emailResult = {
          sent: false,
          reason: "Approval email is disabled in settings",
        };
      }

      res.status(201).json({

        success: true,

        message:
          "Visitor Saved Successfully",

        visitor,
        history: {
          repeatVisitor:
            Boolean(visitor.repeatVisitor),
          previousVisitCount:
            visitor.previousVisitCount || 0,
          lastVisitAt:
            visitor.lastVisitAt || null,
          welcomeBack:
            Boolean(visitor.repeatVisitor),
        },

        sms:
          smsResult,
        email:
          emailResult,
      });

      sendLiveEvent(
        "visitors-updated",
        {
          visitorId: visitor._id,
          status: visitor.status,
        }
      );

      await writeAuditLog({
        action: "Visitor Checked In",
        actor: "Reception/Kiosk",
        entityType: "Visitor",
        entityId: visitor._id,
        message: `${visitor.name} submitted visitor registration`,
        metadata: {
          repeatVisitor: Boolean(visitor.repeatVisitor),
          previousVisitCount: visitor.previousVisitCount || 0,
        },
      });

      if (
        visitor.status === "Approved" &&
        systemSettings.automations.autoEmployeeAvailability
      ) {
        await updateEmployeeAvailabilityByKey(
          visitor.meetPerson,
          "In Meeting",
          visitor.companyId || DEFAULT_COMPANY_ID
        );
      }

    } catch (error) {

      console.log(
        "SAVE VISITOR ERROR:",
        error
      );

      res.status(500).json({

        success: false,

        message:
          "Server Error",
      });
    }
  }
);

// ==========================================
// GET VISITORS
// ==========================================

app.get(
  "/visitors",
  requireAdmin,

  async (req, res) => {

    try {

      const visitors =
        await getFilteredVisitors(
          req.query || {},
          getRequestCompanyId(req)
        );

      console.log(
        "VISITORS FETCHED:",
        visitors.length
      );

      res.json(visitors);

    } catch (error) {

      console.log(
        "VISITOR FETCH ERROR:",
        error
      );

      res.status(500).json({

        success: false,

        message:
          "Error Fetching Visitors",
      });
    }
  }
);

app.get(
  "/dashboard-alerts",
  requireDashboardAccess,

  async (req, res) => {
    try {
      const visitors =
        await getFilteredVisitors(
          req.query || {},
          getRequestCompanyId(req)
        );

      res.json({
        success: true,
        visitors,
      });
    } catch (error) {
      console.log(
        "DASHBOARD ALERT FETCH ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message:
          "Error fetching dashboard alerts",
      });
    }
  }
);

app.delete(
  "/visitors",
  requireAdmin,

  async (req, res) => {

    try {

      let deletedCount = 0;

      if (mongoose.connection.readyState === 1) {
        const companyId =
          getRequestCompanyId(req);
        const deleteFilter =
          req.query.type === "meeting"
            ? {
              companyId,
              $or: [
                { visitorType: "meeting" },
                { visitorType: { $exists: false } },
                { visitorType: "" },
              ],
            }
            : {
              companyId,
            };

        const result =
          await Visitor.deleteMany(deleteFilter);

        deletedCount =
          result.deletedCount;

      } else {

        const backupVisitors =
          readVisitorBackup();

        if (req.query.type === "meeting") {
          const remainingVisitors =
            backupVisitors.filter((visitor) =>
              (visitor.visitorType || visitor.role || "meeting") !== "meeting"
            );

          deletedCount =
            backupVisitors.length - remainingVisitors.length;

          writeVisitorBackup(remainingVisitors);
        } else {
          deletedCount =
            backupVisitors.length;

          writeVisitorBackup([]);
        }
      }

      res.json({
        success: true,
        message:
          req.query.type === "meeting"
            ? "Meeting approvals cleared"
            : "All approvals cleared",
        deletedCount:
          deletedCount,
      });

      sendLiveEvent(
        "visitors-updated",
        {
          cleared: true,
        }
      );

      if (req.body.status === "Checked Out") {
        await writeAuditLog({
          action: "Visitor Checked Out",
          actor: "Admin",
          entityType: "Visitor",
          entityId: updatedVisitor._id,
          message: `${updatedVisitor.name} was checked out from dashboard`,
        });
      }

    } catch (error) {

      console.log(
        "VISITOR CLEAR ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error clearing approvals",
      });
    }
  }
);

app.delete(
  "/visitor/:id",
  requireAdmin,

  async (req, res) => {

    try {
      const companyId =
        getRequestCompanyId(req);

      let visitor = null;

      if (mongoose.connection.readyState === 1) {

        visitor =
          await Visitor.findOneAndDelete({
            _id: req.params.id,
            companyId,
          });

      } else {

        const visitors =
          readVisitorBackup();

        visitor =
          visitors.find(
            (item) => item._id === req.params.id
          );

        if (visitor) {
          writeVisitorBackup(
            visitors.filter(
              (item) => item._id !== req.params.id
            )
          );
        }
      }

      if (!visitor) {

        return res.status(404).json({
          success: false,
          message: "Visitor not found",
        });
      }

      res.json({
        success: true,
        message: "Visitor deleted",
      });

      sendLiveEvent(
        "visitors-updated",
        {
          deletedId: req.params.id,
        }
      );

    } catch (error) {

      console.log(
        "VISITOR DELETE ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error deleting visitor",
      });
    }
  }
);

app.get(
  "/visitor-history",
  requireAdmin,

  async (req, res) => {
    try {
      const visitors =
        await getFilteredVisitors(
          req.query || {},
          getRequestCompanyId(req)
        );

      const historyMap =
        visitors.reduce((lookup, visitor) => {
          const key =
            visitor.mobile ||
            visitor.email ||
            visitor.name;

          if (!key) {
            return lookup;
          }

          if (!lookup[key]) {
            lookup[key] = {
              key,
              name: visitor.name || "Unknown visitor",
              phone: visitor.mobile || "",
              email: visitor.email || "",
              company: visitor.company || "",
              totalVisits: 0,
              lastVisitDate: null,
              visits: [],
            };
          }

          lookup[key].totalVisits += 1;
          lookup[key].visits.push(visitor);

          const createdAt =
            new Date(visitor.createdAt);

          if (
            !lookup[key].lastVisitDate ||
            createdAt > new Date(lookup[key].lastVisitDate)
          ) {
            lookup[key].lastVisitDate =
              visitor.createdAt;
          }

          return lookup;
        }, {});

      res.json({
        success: true,
        history:
          Object.values(historyMap)
            .sort((a, b) =>
              new Date(b.lastVisitDate).getTime() -
              new Date(a.lastVisitDate).getTime()
            ),
      });
    } catch (error) {
      console.log("VISITOR HISTORY ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error loading visitor history",
      });
    }
  }
);

app.get(
  "/reports/summary",
  requireAdmin,

  async (req, res) => {
    try {
      const range =
        ["daily", "weekly", "monthly"].includes(req.query.range)
          ? req.query.range
          : "daily";

      const { start, end } =
        getDateRange(range);

      const visitors =
        await getFilteredVisitors({
          ...req.query,
          date: "",
        }, getRequestCompanyId(req));

      const rangedVisitors =
        visitors.filter((visitor) => {
          const createdAt =
            new Date(visitor.createdAt);
          return createdAt >= start && createdAt <= end;
        });

      res.json({
        success: true,
        range,
        start,
        end,
        summary:
          buildReportSummary(rangedVisitors),
        visitors:
          rangedVisitors,
      });
    } catch (error) {
      console.log("REPORT SUMMARY ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error generating report",
      });
    }
  }
);

app.get(
  "/reports/export/pdf",
  requireAdmin,

  async (req, res) => {
    try {
      const range =
        ["daily", "weekly", "monthly"].includes(req.query.range)
          ? req.query.range
          : "daily";
      const ranged =
        filterVisitorsByRange(
          await getFilteredVisitors(
            req.query || {},
            getRequestCompanyId(req)
          ),
          range
        );
      const { start, end, visitors } =
        ranged;
      const summary =
        buildReportSummary(visitors);

      const doc =
        new jsPDF({
          unit: "pt",
          format: "a4",
        });
      const pageWidth =
        doc.internal.pageSize.getWidth();

      doc.setFillColor(15, 23, 42);
      doc.rect(0, 0, pageWidth, 116, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(22);
      doc.setFont(undefined, "bold");
      doc.text("Visitor Management System", 40, 44);
      doc.setFontSize(12);
      doc.setFont(undefined, "normal");
      doc.text("Executive Visitor Operations Report", 40, 66);
      doc.setTextColor(203, 213, 225);
      doc.text(
        `${range.toUpperCase()} REPORT | ${formatReportDate(start)} - ${formatReportDate(end)}`,
        40,
        88
      );

      const cardData = [
        ["Total Visitors", summary.total],
        ["Active Inside", summary.activeInside],
        ["Approved", summary.approved],
        ["Checked Out", summary.checkedOut],
        ["Rejected", summary.rejected],
        ["Repeat Visitors", summary.repeatVisitors],
        ["Avg Duration", `${summary.averageDuration} min`],
        ["Avg Rating", `${summary.averageRating}/5`],
      ];

      cardData.forEach(([label, value], index) => {
        const col =
          index % 4;
        const row =
          Math.floor(index / 4);
        const x =
          40 + col * 132;
        const y =
          146 + row * 72;

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(x, y, 118, 54, 8, 8, "FD");
        doc.setTextColor(71, 85, 105);
        doc.setFontSize(8);
        doc.setFont(undefined, "bold");
        doc.text(label.toUpperCase(), x + 10, y + 18);
        doc.setTextColor(15, 23, 42);
        doc.setFontSize(15);
        doc.text(String(value), x + 10, y + 39);
      });

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(14);
      doc.setFont(undefined, "bold");
      doc.text("Operational Summary", 40, 310);

      doc.setFontSize(10);
      doc.setFont(undefined, "normal");
      doc.setTextColor(71, 85, 105);
      doc.text(
        [
          `Pending approvals: ${summary.pending}`,
          `Visitor checkout completion: ${summary.total ? Math.round((summary.checkedOut / summary.total) * 100) : 0}%`,
          `Repeat visitor share: ${summary.total ? Math.round((summary.repeatVisitors / summary.total) * 100) : 0}%`,
        ],
        40,
        330
      );

      autoTable(doc, {
        startY: 370,
        head: [[
          "Visitor",
          "Phone",
          "Company",
          "Employee",
          "Purpose",
          "Status",
          "Duration",
          "Date",
        ]],
        body:
          visitors.map((visitor) => [
            visitor.name || "",
            visitor.mobile || "",
            visitor.company || "",
            visitor.meetPerson || "",
            visitor.purpose || visitor.serviceType || visitor.packageType || "",
            visitor.status || "",
            visitor.visitDurationText || "",
            visitor.createdAt
              ? new Date(visitor.createdAt).toLocaleString()
              : "",
          ]),
        styles: {
          fontSize: 8,
          cellPadding: 6,
          textColor: [51, 65, 85],
          lineColor: [226, 232, 240],
          lineWidth: 0.5,
        },
        headStyles: {
          fillColor: [37, 99, 235],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        margin: {
          left: 40,
          right: 40,
        },
        didDrawPage: () => {
          doc.setFontSize(8);
          doc.setTextColor(100, 116, 139);
          doc.text(
            `Generated ${new Date().toLocaleString("en-IN")} | Smart Visitor Management System`,
            40,
            doc.internal.pageSize.getHeight() - 24
          );
        },
      });

      const buffer =
        Buffer.from(doc.output("arraybuffer"));

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=visitor-${range}-report.pdf`
      );
      res.send(buffer);
    } catch (error) {
      console.log("PDF EXPORT ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error exporting PDF",
      });
    }
  }
);

app.get(
  "/reports/export/excel",
  requireAdmin,

  async (req, res) => {
    try {
      const range =
        ["daily", "weekly", "monthly"].includes(req.query.range)
          ? req.query.range
          : "daily";
      const ranged =
        filterVisitorsByRange(
          await getFilteredVisitors(
            req.query || {},
            getRequestCompanyId(req)
          ),
          range
        );
      const { start, end, visitors } =
        ranged;
      const summary =
        buildReportSummary(visitors);

      const rows =
        visitors.map((visitor) => ({
          "Visitor ID": visitor.visitorId || visitor._id,
          Name: visitor.name || "",
          Phone: visitor.mobile || "",
          Email: visitor.email || "",
          Company: visitor.company || "",
          Purpose: visitor.purpose || "",
          Employee: visitor.meetPerson || "",
          Room: visitor.assignedRoomName || "",
          "Room Number": visitor.assignedRoomNumber || "",
          Floor: visitor.assignedRoomFloor || "",
          Status: visitor.status || "",
          "Repeat Visitor": visitor.repeatVisitor ? "Yes" : "No",
          "Total Previous Visits": visitor.previousVisitCount || 0,
          "Entry Time": visitor.entryTime || "",
          "Exit Time": visitor.exitTime || "",
          Duration: visitor.visitDurationText || "",
          Rating: visitor.checkoutFeedback?.experienceRating || "",
          Date: visitor.createdAt
            ? new Date(visitor.createdAt).toLocaleString()
            : "",
        }));

      const workbook =
        XLSX.utils.book_new();
      const summaryRows = [
        ["Visitor Management System"],
        [`${range.toUpperCase()} REPORT`],
        [`${formatReportDate(start)} - ${formatReportDate(end)}`],
        [],
        ["Metric", "Value"],
        ["Total Visitors", summary.total],
        ["Active Inside", summary.activeInside],
        ["Approved", summary.approved],
        ["Pending", summary.pending],
        ["Rejected", summary.rejected],
        ["Checked Out", summary.checkedOut],
        ["Repeat Visitors", summary.repeatVisitors],
        ["Average Duration", `${summary.averageDuration} min`],
        ["Average Rating", `${summary.averageRating}/5`],
      ];
      const summarySheet =
        XLSX.utils.aoa_to_sheet(summaryRows);
      const sheet =
        XLSX.utils.json_to_sheet(rows);

      summarySheet["!cols"] = [
        {
          wch: 28,
        },
        {
          wch: 24,
        },
      ];
      sheet["!cols"] =
        Object.keys(rows[0] || {
          Name: "",
        }).map((key) => ({
          wch: Math.max(14, key.length + 4),
        }));

      XLSX.utils.book_append_sheet(
        workbook,
        summarySheet,
        "Summary"
      );

      XLSX.utils.book_append_sheet(
        workbook,
        sheet,
        "Visitors"
      );

      const buffer =
        XLSX.write(workbook, {
          type: "buffer",
          bookType: "xlsx",
        });

      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      res.setHeader(
        "Content-Disposition",
        `attachment; filename=visitor-${range}-report.xlsx`
      );
      res.send(buffer);
    } catch (error) {
      console.log("EXCEL EXPORT ERROR:", error);
      res.status(500).json({
        success: false,
        message: "Error exporting Excel",
      });
    }
  }
);

const escapeHtml = (value) => {

  return value
    ?.toString()
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;") || "";
};

const renderVisitorCheckoutPage = (visitor = {}, message, detail = "") => {

  const statusClass =
    visitor.status?.replace(/\s/g, "").toLowerCase() || "checkedout";

  return `
    <!doctype html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Visitor Checkout</title>
        <style>
          * { box-sizing: border-box; }
          body {
            min-height: 100vh;
            margin: 0;
            display: grid;
            place-items: center;
            padding: 22px;
            font-family: Arial, sans-serif;
            color: #f8fafc;
            background:
              radial-gradient(circle at 18% 12%, rgba(20, 184, 166, 0.2), transparent 30%),
              radial-gradient(circle at 82% 0%, rgba(37, 99, 235, 0.22), transparent 32%),
              #020617;
          }
          main {
            width: min(560px, 100%);
            padding: 26px;
            border: 1px solid rgba(148, 163, 184, 0.2);
            border-radius: 18px;
            background: rgba(15, 23, 42, 0.94);
            box-shadow: 0 24px 80px rgba(0, 0, 0, 0.42);
          }
          .badge {
            display: inline-flex;
            padding: 7px 10px;
            border-radius: 9px;
            font-size: 12px;
            font-weight: 900;
            color: #86efac;
            background: rgba(34, 197, 94, 0.16);
          }
          h1 { margin: 14px 0 8px; font-size: 30px; }
          p { color: #cbd5e1; line-height: 1.5; }
          dl {
            display: grid;
            grid-template-columns: 110px 1fr;
            gap: 10px 14px;
            margin: 22px 0 0;
            padding: 16px;
            border-radius: 14px;
            background: rgba(2, 6, 23, 0.46);
          }
          dt { color: #64748b; font-size: 13px; }
          dd { margin: 0; color: #e2e8f0; font-weight: 700; overflow-wrap: anywhere; }
        </style>
      </head>
      <body>
        <main>
          <span class="badge ${escapeHtml(statusClass)}">${escapeHtml(visitor.status || "Checkout")}</span>
          <h1>${escapeHtml(message)}</h1>
          <p><strong>${escapeHtml(visitor.name || "Visitor")}</strong> ${escapeHtml(detail || "checkout details are shown below.")}</p>
          <dl>
            <dt>Company</dt><dd>${escapeHtml(visitor.company || "Not provided")}</dd>
            <dt>Purpose</dt><dd>${escapeHtml(visitor.purpose || "Not provided")}</dd>
            <dt>Mobile</dt><dd>${escapeHtml(visitor.mobile || "Not recorded")}</dd>
            <dt>Host</dt><dd>${escapeHtml(visitor.hostName || visitor.meetPerson || "Not selected")}</dd>
            <dt>Entry</dt><dd>${escapeHtml(visitor.entryTime || "Not recorded")}</dd>
            <dt>Stay Until</dt><dd>${escapeHtml(visitor.stayUntilTime || "Not set")}</dd>
            <dt>Exit</dt><dd>${escapeHtml(visitor.exitTime || "Not recorded")}</dd>
            <dt>Duration</dt><dd>${escapeHtml(visitor.visitDurationText || "0 min")}</dd>
            <dt>Status</dt><dd>${escapeHtml(visitor.status || "Checked Out")}</dd>
            <dt>SMS</dt><dd>${
              visitor.checkoutSmsStatus?.sent
                ? "Host notified"
                : escapeHtml(visitor.checkoutSmsStatus?.reason || "Host SMS pending")
            }</dd>
          </dl>
        </main>
      </body>
    </html>
  `;
};

const renderVisitorFeedbackForm = (visitor = {}, token = "") => {

  const actionUrl =
    `/visitor/checkout/${encodeURIComponent(visitor._id?.toString() || "")}?token=${encodeURIComponent(token || visitor.checkoutToken || "")}`;

  return `
    <!doctype html>
    <html>
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Visitor Feedback</title>
        <style>
          * { box-sizing: border-box; }
          body {
            min-height: 100vh;
            margin: 0;
            display: grid;
            place-items: center;
            padding: 22px;
            font-family: Arial, sans-serif;
            color: #f8fafc;
            background:
              radial-gradient(circle at 18% 12%, rgba(20, 184, 166, 0.2), transparent 30%),
              radial-gradient(circle at 82% 0%, rgba(37, 99, 235, 0.22), transparent 32%),
              #020617;
          }
          main {
            width: min(620px, 100%);
            padding: 24px;
            border: 1px solid rgba(148, 163, 184, 0.2);
            border-radius: 18px;
            background: rgba(15, 23, 42, 0.96);
            box-shadow: 0 24px 80px rgba(0, 0, 0, 0.42);
          }
          h1 { margin: 0 0 8px; font-size: 30px; }
          p { color: #cbd5e1; line-height: 1.5; }
          form { display: grid; gap: 16px; margin-top: 18px; }
          label { display: grid; gap: 8px; color: #e2e8f0; font-weight: 800; }
          select,
          textarea {
            width: 100%;
            min-height: 46px;
            padding: 12px;
            border: 1px solid rgba(148, 163, 184, 0.18);
            border-radius: 12px;
            outline: 0;
            color: #fff;
            background: rgba(2, 6, 23, 0.82);
          }
          textarea { min-height: 94px; resize: vertical; }
          .stars {
            display: grid;
            grid-template-columns: repeat(5, 1fr);
            gap: 8px;
          }
          .stars input { display: none; }
          .stars span {
            display: grid;
            place-items: center;
            height: 44px;
            border: 1px solid rgba(148, 163, 184, 0.18);
            border-radius: 12px;
            cursor: pointer;
            font-size: 22px;
            background: rgba(2, 6, 23, 0.7);
          }
          .stars input:checked + span {
            border-color: rgba(250, 204, 21, 0.75);
            background: rgba(250, 204, 21, 0.18);
          }
          button {
            min-height: 50px;
            border: 0;
            border-radius: 12px;
            color: #fff;
            cursor: pointer;
            font-weight: 900;
            background: linear-gradient(135deg, #14b8a6, #2563eb);
          }
          .meta {
            margin-top: 14px;
            padding: 14px;
            border-radius: 14px;
            background: rgba(2, 6, 23, 0.45);
          }
        </style>
      </head>
      <body>
        <main>
          <h1>Visitor Feedback</h1>
          <p><strong>${escapeHtml(visitor.name || "Visitor")}</strong>, please answer these quick questions before checkout.</p>
          <div class="meta">
            <p>Company: ${escapeHtml(visitor.company || "Not provided")}</p>
            <p>Purpose: ${escapeHtml(visitor.purpose || "Not provided")}</p>
            <p>Stay until: ${escapeHtml(visitor.stayUntilTime || "Not set")}</p>
          </div>
          <form method="POST" action="${actionUrl}">
            <label>
              How was your overall visit experience?
              <div class="stars">
                ${[1, 2, 3, 4, 5].map((rating) => `
                  <label>
                    <input type="radio" name="experienceRating" value="${rating}" ${rating === 5 ? "checked" : ""} />
                    <span>★</span>
                  </label>
                `).join("")}
              </div>
            </label>
            <label>
              Was your meeting successful?
              <select name="meetingSuccessful" required>
                <option value="Yes">Yes</option>
                <option value="Partly">Partly</option>
                <option value="No">No</option>
              </select>
            </label>
            <label>
              Was the staff helpful and professional?
              <select name="staffHelpful" required>
                <option value="Yes">Yes</option>
                <option value="Somewhat">Somewhat</option>
                <option value="No">No</option>
              </select>
            </label>
            <label>
              How was your waiting time?
              <select name="waitingTime" required>
                <option value="Very short">Very short</option>
                <option value="Acceptable">Acceptable</option>
                <option value="Long">Long</option>
                <option value="Too long">Too long</option>
              </select>
            </label>
            <label>
              Any suggestions for improvement?
              <textarea name="suggestions" placeholder="Write suggestions here"></textarea>
            </label>
            <button type="submit">Checkout</button>
          </form>
        </main>
      </body>
    </html>
  `;
};

const findCheckoutVisitor = async (visitorId) => {

  if (!visitorId) {
    return null;
  }

  if (mongoose.connection.readyState === 1) {

    return Visitor.findById(visitorId);
  }

  return readVisitorBackup().find(
    (item) => item._id === visitorId
  ) || null;
};

const completeVisitorCheckout = async (visitor, visitorId, feedback = {}) => {

  if (visitor.status === "Checked Out") {
    return visitor;
  }

  const now =
    new Date();

  const durationMinutes =
    Math.max(
      0,
      Math.round(
        (now.getTime() - getVisitorEntryDate(visitor).getTime()) /
          60000
      )
    );

  const checkoutUpdates = {
    status: "Checked Out",
    checkedOutAt: now,
    exitTime: now.toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
    }),
    visitDurationMinutes: durationMinutes,
    visitDurationText: formatDuration(durationMinutes),
    checkoutFeedback: {
      experienceRating: feedback.experienceRating || "",
      meetingSuccessful: feedback.meetingSuccessful || "",
      staffHelpful: feedback.staffHelpful || "",
      waitingTime: feedback.waitingTime || "",
      suggestions: feedback.suggestions || "",
      submittedAt: now,
    },
  };

  let checkoutSmsStatus = {
    sent: false,
    reason: "Host SMS not attempted",
  };

  try {

    const hostEmployee =
      await getEmployeeByKey(visitor.meetPerson);

    checkoutSmsStatus =
      await sendCheckoutSms(
        hostEmployee,
        {
          ...visitor,
          ...checkoutUpdates,
        }
      );

  } catch (smsError) {

    checkoutSmsStatus = {
      sent: false,
      reason:
        smsError.message ||
        "Checkout SMS failed",
    };

    console.log(
      "CHECKOUT SMS ERROR:",
      smsError
    );
  }

  checkoutUpdates.checkoutSmsStatus =
    checkoutSmsStatus;

  Object.assign(visitor, checkoutUpdates);

  if (mongoose.connection.readyState === 1) {
    await visitor.save();
  } else {
    updateVisitorBackup(visitorId, checkoutUpdates);
  }

  sendLiveEvent(
    "visitors-updated",
    {
      visitorId,
      status: "Checked Out",
    }
  );

  await writeAuditLog({
    action: "Visitor Checked Out",
    actor: "Visitor",
    entityType: "Visitor",
    entityId: visitorId,
    message: `${visitor.name} checked out`,
    metadata: {
      duration: checkoutUpdates.visitDurationText,
      feedback: checkoutUpdates.checkoutFeedback,
    },
  });

  const systemSettings =
    await getSystemSettings();

  if (systemSettings.automations.autoEmployeeAvailability) {
    await updateEmployeeAvailabilityByKey(
      visitor.meetPerson,
      "Available"
    );
  }

  return visitor;
};

app.get(
  [
    "/visitor/checkout/:id",
    "/visitor/checkout",
  ],

  async (req, res) => {

    try {

      const visitorId =
        req.params.id ||
        req.query.visitorId ||
        req.query.id;

      const checkoutToken =
        req.query.token;

      const systemSettings =
        await getSystemSettings();

      const visitor =
        await findCheckoutVisitor(visitorId);

      if (!visitor) {

        return res.status(404).type("html").send(
          renderVisitorCheckoutPage(
            {
              status: "Invalid QR",
              name: "Visitor",
            },
            "Visitor Not Found",
            "could not be found. Please ask reception to generate a new checkout QR."
          )
        );
      }

      if (
        !systemSettings.visitor.qrCheckout ||
        !visitor.checkoutToken ||
        !["Approved", "Checked Out"].includes(visitor.status)
      ) {

        return res.status(403).type("html").send(
          renderVisitorCheckoutPage(
            {
              ...visitor,
              status: "Approval Required",
            },
            "Checkout Locked",
            "does not have an approved checkout pass yet. Please wait for host approval."
          )
        );
      }

      if (
        checkoutToken !== visitor.checkoutToken
      ) {

        return res.status(401).type("html").send(
          renderVisitorCheckoutPage(
            {
              ...visitor,
              status: "Invalid QR",
            },
            "Invalid Checkout QR",
            "QR token does not match this visitor. Please contact reception."
          )
        );
      }

      if (visitor.status === "Checked Out") {
        return res.type("html").send(
          renderVisitorCheckoutPage(
            visitor,
            "Already Checked Out",
            "was already checked out earlier."
          )
        );
      }

      if (!systemSettings.visitor.feedbackForm) {
        const checkedOutVisitor =
          await completeVisitorCheckout(visitor, visitorId, {});

        return res.type("html").send(
          renderVisitorCheckoutPage(
            checkedOutVisitor,
            "Checked Out",
            "has been checked out successfully."
          )
        );
      }

      res.type("html").send(
        renderVisitorFeedbackForm(
          visitor,
          checkoutToken
        )
      );

    } catch (error) {

      console.log(
        "VISITOR CHECKOUT PAGE ERROR:",
        error
      );

      res.status(500).type("html").send(
        renderVisitorCheckoutPage(
          {
            status: "Checkout Error",
            name: "Visitor",
          },
          "Checkout Error",
          "checkout could not be completed. Please contact reception."
        )
      );
    }
  }
);

app.post(
  [
    "/visitor/checkout/:id",
    "/visitor/checkout",
  ],

  async (req, res) => {

    try {

      const visitorId =
        req.params.id ||
        req.query.visitorId ||
        req.query.id;

      const checkoutToken =
        req.query.token ||
        req.body.token;

      const systemSettings =
        await getSystemSettings();

      const visitor =
        await findCheckoutVisitor(visitorId);

      if (!visitor) {

        return res.status(404).type("html").send(
          renderVisitorCheckoutPage(
            {
              status: "Invalid QR",
              name: "Visitor",
            },
            "Visitor Not Found",
            "could not be found. Please ask reception to generate a new checkout QR."
          )
        );
      }

      if (
        !systemSettings.visitor.qrCheckout ||
        !visitor.checkoutToken ||
        !["Approved", "Checked Out"].includes(visitor.status)
      ) {

        return res.status(403).type("html").send(
          renderVisitorCheckoutPage(
            {
              ...visitor,
              status: "Approval Required",
            },
            "Checkout Locked",
            "does not have an approved checkout pass yet. Please wait for host approval."
          )
        );
      }

      if (
        checkoutToken !== visitor.checkoutToken
      ) {

        return res.status(401).type("html").send(
          renderVisitorCheckoutPage(
            {
              ...visitor,
              status: "Invalid QR",
            },
            "Invalid Checkout QR",
            "QR token does not match this visitor. Please contact reception."
          )
        );
      }

      const checkedOutVisitor =
        await completeVisitorCheckout(
          visitor,
          visitorId,
          req.body
        );

      res.type("html").send(
        renderVisitorCheckoutPage(
          checkedOutVisitor,
          "Checked Out",
          "has been checked out successfully."
        )
      );

    } catch (error) {

      console.log(
        "VISITOR CHECKOUT SUBMIT ERROR:",
        error
      );

      res.status(500).type("html").send(
        renderVisitorCheckoutPage(
          {
            status: "Checkout Error",
            name: "Visitor",
          },
          "Checkout Error",
          "checkout could not be completed. Please contact reception."
        )
      );
    }
  }
);

app.post(
  "/checkout/scan",
  requireDashboardAccess,

  async (req, res) => {

    try {

      const parsedQr =
        parseCheckoutQrPayload(req.body.qrData);

      const visitorId =
        req.body.visitorId ||
        parsedQr.visitorId;

      const checkoutToken =
        req.body.checkoutToken ||
        req.body.token ||
        parsedQr.token;

      if (
        !visitorId ||
        (
          mongoose.connection.readyState === 1 &&
          !mongoose.Types.ObjectId.isValid(visitorId)
        )
      ) {

        return res.status(400).json({
          success: false,
          message: "Invalid checkout QR code",
        });
      }

      const visitor =
        mongoose.connection.readyState === 1
          ? await Visitor.findById(visitorId)
          : readVisitorBackup().find(
            (item) => item._id === visitorId
          );

      if (!visitor) {

        return res.status(404).json({
          success: false,
          message: "Visitor not found",
        });
      }

      if (
        !visitor.checkoutToken ||
        !["Approved", "Checked Out"].includes(visitor.status)
      ) {

        return res.status(403).json({
          success: false,
          message: "Visitor is not approved for checkout yet",
        });
      }

      if (
        checkoutToken !== visitor.checkoutToken
      ) {

        return res.status(401).json({
          success: false,
          message: "QR code does not match this visitor",
        });
      }

      if (visitor.status === "Checked Out") {

        return res.json({
          success: true,
          message: "Visitor already checked out",
          visitor,
        });
      }

      const now =
        new Date();

      const durationMinutes =
        Math.max(
          0,
          Math.round(
            (now.getTime() - getVisitorEntryDate(visitor).getTime()) /
              60000
          )
        );

      const checkoutUpdates = {
        status: "Checked Out",
        checkedOutAt: now,
        exitTime: now.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        visitDurationMinutes: durationMinutes,
        visitDurationText: formatDuration(durationMinutes),
      };

      let checkoutSmsStatus = {
        sent: false,
        reason: "Host SMS not attempted",
      };

      try {

        const hostEmployee =
          await getEmployeeByKey(visitor.meetPerson);

        checkoutSmsStatus =
          await sendCheckoutSms(
            hostEmployee,
            {
              ...visitor,
              ...checkoutUpdates,
            }
          );

      } catch (smsError) {

        checkoutSmsStatus = {
          sent: false,
          reason:
            smsError.message ||
            "Checkout SMS failed",
        };

        console.log(
          "CHECKOUT SMS ERROR:",
          smsError
        );
      }

      checkoutUpdates.checkoutSmsStatus =
        checkoutSmsStatus;

      Object.assign(visitor, checkoutUpdates);

      if (mongoose.connection.readyState === 1) {
        await visitor.save();
      } else {
        updateVisitorBackup(visitorId, checkoutUpdates);
      }

      res.json({
        success: true,
        message: "Visitor checked out successfully",
        visitor,
      });

      sendLiveEvent(
        "visitors-updated",
        {
          visitorId: visitor._id,
          status: visitor.status,
        }
      );

      const systemSettings =
        await getSystemSettings();

      if (systemSettings.automations.autoEmployeeAvailability) {
        await updateEmployeeAvailabilityByKey(
          visitor.meetPerson,
          "Available"
        );
      }

    } catch (error) {

      console.log(
        "CHECKOUT SCAN ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Checkout failed",
      });
    }
  }
);

app.get(
  "/visitor/status/:id",

  async (req, res) => {

    try {

      const visitor =
        await getVisitorById(req.params.id);

      if (!visitor) {

        return res.status(404).json({
          success: false,
          message: "Visitor not found",
        });
      }

      const updatedVisitor =
        await maybeSendApprovalReminder(visitor);

      res.json({
        success: true,
        visitor:
          serializeVisitorForStatus(updatedVisitor, req),
        approvalWindowMinutes:
          APPROVAL_WINDOW_MINUTES,
        now:
          new Date().toISOString(),
      });

    } catch (error) {

      console.log(
        "VISITOR STATUS ERROR:",
        error
      );

      res.status(500).json({
        success: false,
        message: "Error fetching visitor status",
      });
    }
  }
);

app.get(
  "/visitor/pass/:id",

  async (req, res) => {
    try {
      const visitor =
        await getVisitorById(req.params.id);

      if (!visitor) {
        return res.status(404).type("html").send(
          "<h1>Pass not found</h1><p>This visitor pass could not be found.</p>"
        );
      }

      res.type("html").send(
        renderVisitorPassPage(visitor, req)
      );
    } catch (error) {
      console.log("VISITOR PASS ERROR:", error);
      res.status(500).type("html").send(
        "<h1>Pass error</h1><p>Unable to open this visitor pass right now.</p>"
      );
    }
  }
);

// ==========================================
// UPDATE STATUS
// ==========================================

app.put(
  "/visitor/:id",
  requireAdmin,

  async (req, res) => {

    try {
      const companyId =
        getRequestCompanyId(req);

      const allowedStatuses = [
        "Pending",
        "No Response Yet",
        "Approved",
        "Rejected",
        "Checked Out",
      ];

      if (!allowedStatuses.includes(req.body.status)) {

        return res.status(400).json({
          success: false,
          message: "Invalid visitor status",
        });
      }

      const updateData = {
        status:
          req.body.status,
      };

      if (req.body.status === "Checked Out") {
        const visitor =
          mongoose.connection.readyState === 1
            ? await Visitor.findOne({
              _id: req.params.id,
              companyId,
            })
            : readVisitorBackup().find(
              (item) => item._id === req.params.id
            );

        if (visitor && visitor.status !== "Checked Out") {
          const now =
            new Date();

          const durationMinutes =
            Math.max(
              0,
              Math.round(
                (now.getTime() - getVisitorEntryDate(visitor).getTime()) /
                  60000
              )
            );

          updateData.checkedOutAt =
            now;

          updateData.exitTime =
            now.toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
            });

          updateData.visitDurationMinutes =
            durationMinutes;

          updateData.visitDurationText =
            formatDuration(durationMinutes);
        }
      }

      const updatedVisitor =
        ["Approved", "Rejected"].includes(req.body.status)
          ? await updateVisitorApprovalStatus(
            req.params.id,
            req.body.status,
            req,
            {
              companyId,
            }
          )
          : mongoose.connection.readyState === 1
            ? await Visitor.findOneAndUpdate(
              {
                _id: req.params.id,
                companyId,
              },
              updateData,
              {
                new: true,
              }
            )
            : updateVisitorBackup(
              req.params.id,
              updateData
            );

      if (!updatedVisitor) {

        return res.status(404).json({

          success: false,

          message:
            "Visitor Not Found",
        });
      }

      res.json({

        success: true,

        message:
          "Status Updated",

        visitor:
          updatedVisitor,
      });

      sendLiveEvent(
        "visitors-updated",
        {
          visitorId: updatedVisitor._id,
          status: updatedVisitor.status,
        }
      );

      if (req.body.status === "Checked Out") {
        const systemSettings =
          await getSystemSettings(companyId);

        if (systemSettings.automations.autoEmployeeAvailability) {
          await updateEmployeeAvailabilityByKey(
            updatedVisitor.meetPerson,
            "Available",
            companyId
          );
        }
      }

    } catch (error) {

      console.log(
        "STATUS UPDATE ERROR:",
        error
      );

      res.status(500).json({

        success: false,

        message:
          "Error Updating Status",
      });
    }
  }
);

// ==========================================
// HOST SMS APPROVAL LINKS
// ==========================================

app.get(
  "/visitor/decision/:id/:decision",

  async (req, res) => {

    try {

      const visitorId =
        req.params.id;

      const decision =
        req.params.decision?.toLowerCase();

      const token =
        req.query.token?.toString() || "";

      const statusMap = {
        approve: "Approved",
        reject: "Rejected",
      };

      const nextStatus =
        statusMap[decision];

      if (!nextStatus) {

        return res.status(400).send(
          "<h1>Invalid action</h1><p>Please use the approve or reject link from the SMS.</p>"
        );
      }

      if (
        !isValidVisitorDecisionToken(
          visitorId,
          decision,
          token
        )
      ) {

        return res.status(403).send(
          "<h1>Approval link expired or invalid</h1><p>Please ask reception to resend the visitor request.</p>"
        );
      }

      const updatedVisitor =
        await updateVisitorApprovalStatus(
          visitorId,
          nextStatus,
          req
        );

      if (!updatedVisitor) {

        return res.status(404).send(
          "<h1>Visitor not found</h1><p>This request may have been deleted from the dashboard.</p>"
        );
      }

      sendLiveEvent(
        "visitors-updated",
        {
          visitorId: updatedVisitor._id,
          status: updatedVisitor.status,
        }
      );

      const tone =
        nextStatus === "Approved"
          ? "#16a34a"
          : "#dc2626";

      const systemSettings =
        await getSystemSettings();

      const visitorMessage =
        nextStatus === "Approved"
          ? systemSettings.statusMessages.approved
          : systemSettings.statusMessages.rejected;

      const checkoutUrl =
        nextStatus === "Approved" &&
        systemSettings.visitor.qrCheckout
          ? updatedVisitor.checkoutQrPayload ||
            getPublicCheckoutUrl(updatedVisitor, req)
          : "";

      const passUrl =
        nextStatus === "Approved"
          ? getVisitorPassUrl(updatedVisitor, req)
          : "";

      const qrUrl =
        checkoutUrl
          ? getQrImageUrl(checkoutUrl, 190)
          : "";

      const statusTitle =
        nextStatus === "Approved"
          ? "You have approved the visitor"
          : "You have rejected the visitor";

      res.send(`
        <!doctype html>
        <html>
          <head>
            <meta name="viewport" content="width=device-width, initial-scale=1" />
            <title>Visitor ${escapeHtml(nextStatus)}</title>
            <style>
              body {
                min-height: 100vh;
                margin: 0;
                display: grid;
                place-items: center;
                font-family: Inter, Arial, sans-serif;
                color: #0f172a;
                background:
                  radial-gradient(circle at 15% 10%, rgba(37, 99, 235, 0.18), transparent 28%),
                  linear-gradient(135deg, #f8fbff, #eef6ff);
              }
              main {
                width: min(620px, calc(100% - 32px));
                padding: 28px;
                border: 1px solid rgba(37, 99, 235, 0.14);
                border-radius: 22px;
                background: rgba(255, 255, 255, 0.86);
                box-shadow: 0 28px 80px rgba(15, 23, 42, 0.12);
                backdrop-filter: blur(18px);
              }
              .badge {
                display: inline-flex;
                padding: 8px 12px;
                border-radius: 999px;
                color: #fff;
                font-weight: 800;
                background: ${tone};
              }
              h1 {
                margin: 18px 0 8px;
                font-size: 30px;
              }
              p {
                margin: 8px 0;
                color: #475569;
                line-height: 1.5;
              }
              strong {
                color: #0f172a;
              }
              .details {
                display: grid;
                grid-template-columns: 130px 1fr;
                gap: 10px 14px;
                margin: 18px 0;
                padding: 16px;
                border-radius: 16px;
                background: rgba(248, 250, 252, 0.9);
              }
              .details dt {
                color: #64748b;
                font-size: 13px;
              }
              .details dd {
                margin: 0;
                color: #0f172a;
                font-weight: 800;
                overflow-wrap: anywhere;
              }
              .checkoutPanel {
                display: grid;
                gap: 14px;
                justify-items: center;
                margin-top: 18px;
                padding: 18px;
                border-radius: 18px;
                background: #ecfdf5;
              }
              .checkoutPanel img {
                width: 190px;
                height: 190px;
                padding: 10px;
                border-radius: 16px;
                background: #fff;
              }
              .checkoutPanel a {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                min-height: 44px;
                padding: 0 16px;
                border-radius: 12px;
                color: #fff;
                text-decoration: none;
                font-weight: 900;
                background: linear-gradient(135deg, #2563eb, #14b8a6);
              }
              .passLink {
                display: inline-flex;
                align-items: center;
                justify-content: center;
                min-height: 48px;
                width: 100%;
                margin-top: 18px;
                border-radius: 14px;
                color: #fff;
                text-decoration: none;
                font-weight: 900;
                background: linear-gradient(135deg, #2563eb, #14b8a6);
              }
              .hiddenNotice {
                margin-top: 18px;
                padding: 14px;
                border-radius: 14px;
                color: #991b1b;
                font-weight: 800;
                background: #fef2f2;
              }
            </style>
          </head>
          <body>
            <main>
              <span class="badge">${escapeHtml(nextStatus)}</span>
              <h1>${escapeHtml(statusTitle)}</h1>
              <p><strong>${escapeHtml(updatedVisitor.name || "Visitor")}</strong>, ${escapeHtml(visitorMessage)}</p>
              <dl class="details">
                <dt>Visitor ID</dt><dd>${escapeHtml(updatedVisitor.visitorId || updatedVisitor._id)}</dd>
                <dt>Name</dt><dd>${escapeHtml(updatedVisitor.name || "Visitor")}</dd>
                <dt>Company</dt><dd>${escapeHtml(updatedVisitor.company || "Not provided")}</dd>
                <dt>Purpose</dt><dd>${escapeHtml(updatedVisitor.purpose || "Not provided")}</dd>
                <dt>Mobile</dt><dd>${escapeHtml(updatedVisitor.mobile || "Not provided")}</dd>
                <dt>Status</dt><dd>${escapeHtml(updatedVisitor.status || nextStatus)}</dd>
              </dl>
              ${
                passUrl
                  ? `
                    <a class="passLink" href="${passUrl}">Open Professional Visitor Pass</a>
                  `
                  : ""
              }
              ${
                checkoutUrl
                  ? `
                    <section class="checkoutPanel">
                      <strong>Checkout details are ready</strong>
                      <img src="${qrUrl}" alt="Visitor checkout QR" onerror="this.style.display='none';document.getElementById('qrFallback').style.display='block';" />
                      <p id="qrFallback" style="display:none;color:#166534;font-weight:800">QR image could not load, but the checkout link below is working.</p>
                      <a href="${checkoutUrl}">Open Checkout Details</a>
                      <p>${escapeHtml(checkoutUrl)}</p>
                    </section>
                  `
                  : `
                    <div class="hiddenNotice">
                      QR Pass and Checkout Link are hidden because this visitor is rejected.
                    </div>
                  `
              }
              <p>The admin dashboard will update automatically.</p>
            </main>
          </body>
        </html>
      `);

    } catch (error) {

      console.log(
        "VISITOR DECISION ERROR:",
        error
      );

      res.status(500).send(
        "<h1>Status update failed</h1><p>Please try again or update the visitor from the dashboard.</p>"
      );
    }
  }
);

const runApprovalReminderSweep = async () => {

  try {

    const now =
      new Date();

    const visitors =
      mongoose.connection.readyState === 1
        ? await Visitor.find({
          status: {
            $in: [
              "Pending",
              "Waiting",
            ],
          },
          approvalDeadlineAt: {
            $lte: now,
          },
          approvalReminderSentAt: {
            $exists: false,
          },
        }).limit(20)
        : readVisitorBackup().filter((visitor) => {
          const deadline =
            visitor.approvalDeadlineAt
              ? new Date(visitor.approvalDeadlineAt)
              : null;

          return (
            ["Pending", "Waiting"].includes(visitor.status) &&
            deadline &&
            !Number.isNaN(deadline.getTime()) &&
            deadline.getTime() <= now.getTime() &&
            !visitor.approvalReminderSentAt
          );
        }).slice(0, 20);

    for (const visitor of visitors) {
      await maybeSendApprovalReminder(visitor);
    }

  } catch (error) {

    console.log(
      "APPROVAL REMINDER SWEEP ERROR:",
      error
    );
  }
};

const runEmployeeAutoCheckoutSweep = async () => {
  try {
    const systemSettings =
      await getSystemSettings();

    if (!systemSettings.automations.employeeAutoCheckout) {
      return;
    }

    const now =
      new Date();

    const visitors =
      mongoose.connection.readyState === 1
        ? await Visitor.find({
          visitorType: "employee",
          status: "Approved",
          stayUntilTime: {
            $ne: "",
          },
        }).limit(50)
        : readVisitorBackup().filter((visitor) =>
          visitor.visitorType === "employee" &&
          visitor.status === "Approved" &&
          visitor.stayUntilTime
        ).slice(0, 50);

    for (const visitor of visitors) {
      const stayUntilDate =
        getVisitorStayUntilDate(visitor);

      if (
        stayUntilDate &&
        now >= stayUntilDate
      ) {
        await completeVisitorCheckout(
          visitor,
          visitor._id.toString?.() || visitor._id,
          {
            suggestions: "Auto checked out when employee stay-until time ended.",
          }
        );
      }
    }
  } catch (error) {
    console.log(
      "EMPLOYEE AUTO CHECKOUT SWEEP ERROR:",
      error
    );
  }
};

setInterval(
  runApprovalReminderSweep,
  60 * 1000
);

setInterval(
  runEmployeeAutoCheckoutSweep,
  60 * 1000
);

// ==========================================
// PRODUCTION REACT APP
// ==========================================

if (fs.existsSync(CLIENT_BUILD_DIR)) {
  app.use(
    express.static(
      CLIENT_BUILD_DIR,
      {
        maxAge:
          process.env.NODE_ENV === "production"
            ? "1h"
            : 0,
      }
    )
  );

  app.use((req, res, next) => {
    if (
      req.method !== "GET" ||
      !req.accepts("html")
    ) {
      next();
      return;
    }

    res.sendFile(
      path.join(
        CLIENT_BUILD_DIR,
        "index.html"
      )
    );
  });
}

// ==========================================
// START SERVER
// ==========================================

app.listen(
  PORT,
  "0.0.0.0",

  () => {

    console.log(
      `Server running on port ${PORT}`
    );
  }
);
