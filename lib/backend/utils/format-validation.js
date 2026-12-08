const LIMITS = {
  personName: 50,
  entityName: 80,
  email: 254,
  passwordMin: 8,
  passwordMax: 128,
  aadhaarDigits: 12,
  govId: 20,
  drivingLicense: 20,
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PERSON_NAME_RE = /^[\p{L}\p{M}][\p{L}\p{M}\s.'’()-]*$/u;
const PINCODE_RE = /^[1-9][0-9]{5}$/;
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/i;
const VOTER_RE = /^[A-Z]{3}[0-9]{7}$/i;
const PASSPORT_RE = /^[A-Z][0-9]{7}$/i;
const HOSTNAME_RE = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/i;
const VEHICLE_RE = /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{4}$/;

export function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === "";
}

export function digitsOnly(value) {
  return String(value ?? "").replace(/\D/g, "");
}

export function isValidEmail(value) {
  const email = String(value ?? "").trim();
  return email.length > 0 && email.length <= LIMITS.email && EMAIL_RE.test(email);
}

export function isValidPhone(value) {
  const digits = digitsOnly(value);
  if (digits.length < 10 || digits.length > 15) return false;
  return true;
}

export function isValidPersonName(value) {
  const name = String(value ?? "").trim();
  return name.length > 0 && name.length <= LIMITS.personName && PERSON_NAME_RE.test(name);
}

export function isValidAadhaar(value) {
  return digitsOnly(value).length === LIMITS.aadhaarDigits;
}

export function isValidPincode(value) {
  return PINCODE_RE.test(String(value ?? "").trim());
}

export function isValidPan(value) {
  return PAN_RE.test(String(value ?? "").trim());
}

export function isValidPassword(value) {
  const password = String(value ?? "");
  return (
    password.length >= LIMITS.passwordMin &&
    password.length <= LIMITS.passwordMax &&
    /[A-Za-z]/.test(password) &&
    /\d/.test(password)
  );
}

export function isValidOtp(value) {
  return /^\d{6}$/.test(String(value ?? "").trim());
}

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1"]);

function isValidPort(port) {
  if (port === "") return true;
  if (!/^\d{1,5}$/.test(port)) return false;
  const n = Number(port);
  return n >= 1 && n <= 65535;
}

function hostFromDomainInput(raw) {
  if (raw.includes("://")) {
    const url = new URL(raw);
    if (url.username || url.password) return null;
    return url.host;
  }
  return raw.split("/")[0];
}

export function isValidDomain(value) {
  const raw = String(value ?? "").trim();
  if (!raw || raw.length > 253 || /\s/.test(raw) || raw.includes("@")) return false;
  let host;
  try {
    host = hostFromDomainInput(raw);
  } catch {
    return false;
  }
  if (!host) return false;
  host = host.toLowerCase();
  const colon = host.lastIndexOf(":");
  let hostname = host;
  let port = "";
  if (colon !== -1) {
    if (host.indexOf(":") !== colon) return false;
    hostname = host.slice(0, colon);
    port = host.slice(colon + 1);
    if (!port) return false;
  }
  if (!hostname || !isValidPort(port)) return false;
  if (LOCAL_HOSTS.has(hostname)) return true;
  return HOSTNAME_RE.test(hostname);
}

export function isValidVehicleReg(value) {
  const plate = String(value ?? "").replace(/[\s-]/g, "").toUpperCase();
  return VEHICLE_RE.test(plate);
}

export function isValidDrivingLicense(value) {
  const license = String(value ?? "").replace(/[\s-]/g, "");
  return license.length >= 8 && license.length <= LIMITS.drivingLicense && /^[A-Za-z0-9]+$/.test(license);
}

export function isValidGovId(type, value) {
  const id = String(value ?? "").trim();
  if (!id) return false;
  switch (String(type ?? "").toLowerCase()) {
    case "aadhar":
    case "aadhaar":
      return isValidAadhaar(id);
    case "pan":
      return isValidPan(id);
    case "voter_id":
      return VOTER_RE.test(id);
    case "passport":
      return PASSPORT_RE.test(id);
    default:
      return id.length <= LIMITS.govId;
  }
}

export function optionalValidEmail(value, label = "Email") {
  if (isBlank(value)) return;
  if (!isValidEmail(value)) throw new Error(`${label} is not a valid email address.`);
}

export function requireValidEmail(value, label = "Email") {
  if (isBlank(value)) throw new Error(`${label} is required.`);
  optionalValidEmail(value, label);
}

export function optionalValidPhone(value, label = "Phone number") {
  if (isBlank(value)) return;
  if (!isValidPhone(value)) throw new Error(`${label} must be 10–15 digits.`);
}

export function requireValidPhone(value, label = "Phone number") {
  if (isBlank(value)) throw new Error(`${label} is required.`);
  optionalValidPhone(value, label);
}

export function optionalValidPersonName(value, label = "Name") {
  if (isBlank(value)) return;
  if (!isValidPersonName(value)) {
    throw new Error(`${label} must be ${LIMITS.personName} characters or fewer and contain only letters.`);
  }
}

export function requireValidPersonName(value, label = "Name") {
  if (isBlank(value)) throw new Error(`${label} is required.`);
  optionalValidPersonName(value, label);
}

export function optionalValidEntityName(value, label = "Name", max = LIMITS.entityName) {
  if (isBlank(value)) return;
  if (String(value).trim().length > max) {
    throw new Error(`${label} must be ${max} characters or fewer.`);
  }
}

export function requireValidEntityName(value, label = "Name", max = LIMITS.entityName) {
  if (isBlank(value)) throw new Error(`${label} is required.`);
  optionalValidEntityName(value, label, max);
}

export function optionalValidAadhaar(value, label = "Aadhaar number") {
  if (isBlank(value)) return;
  if (!isValidAadhaar(value)) throw new Error(`${label} must be 12 digits.`);
}

export function optionalValidPincode(value, label = "Pincode") {
  if (isBlank(value)) return;
  if (!isValidPincode(value)) throw new Error(`${label} must be a 6-digit Indian PIN.`);
}

export function requireValidPassword(value, label = "Password") {
  if (isBlank(value)) throw new Error(`${label} is required.`);
  if (!isValidPassword(value)) {
    throw new Error(`${label} must be at least ${LIMITS.passwordMin} characters and include a letter and a number.`);
  }
}

export function requireValidOtp(value, label = "OTP") {
  if (!isValidOtp(value)) throw new Error(`${label} must be 6 digits.`);
}

export function optionalValidDomain(value, label = "Domain") {
  if (isBlank(value)) return;
  if (!isValidDomain(value)) throw new Error(`${label} must be a host such as rsl.eduxsol.com or localhost:3000.`);
}

export function requireValidDomain(value, label = "Domain") {
  if (isBlank(value)) throw new Error(`${label} is required.`);
  optionalValidDomain(value, label);
}

export function optionalValidGovId(type, value, label = "ID number") {
  if (isBlank(value)) return;
  if (!isValidGovId(type, value)) throw new Error(`${label} is not valid for the selected ID type.`);
}

export function optionalValidDrivingLicense(value, label = "Driving license number") {
  if (isBlank(value)) return;
  if (!isValidDrivingLicense(value)) throw new Error(`${label} is not valid.`);
}

export function optionalValidVehicleReg(value, label = "Registration number") {
  if (isBlank(value)) return;
  if (!isValidVehicleReg(value)) throw new Error(`${label} is not valid.`);
}

export function assertStudentFormats(data = {}, { requireFirstName = false } = {}) {
  if (requireFirstName) requireValidPersonName(data.firstName, "First name");
  else optionalValidPersonName(data.firstName, "First name");
  optionalValidPersonName(data.middleName, "Middle name");
  optionalValidPersonName(data.lastName, "Last name");
  optionalValidAadhaar(data.aadhaarNumber, "Student Aadhaar");
  optionalValidPersonName(data.fatherName, "Father name");
  optionalValidPhone(data.fatherPhone, "Father phone");
  optionalValidEmail(data.fatherEmail, "Father email");
  optionalValidAadhaar(data.fatherAadhaar, "Father Aadhaar");
  optionalValidPersonName(data.motherName, "Mother name");
  optionalValidPhone(data.motherPhone, "Mother phone");
  optionalValidEmail(data.motherEmail, "Mother email");
  optionalValidAadhaar(data.motherAadhaar, "Mother Aadhaar");
  optionalValidPersonName(data.guardianName, "Guardian name");
  optionalValidPhone(data.guardianContact, "Guardian phone");
  optionalValidEmail(data.guardianEmail, "Guardian email");
  optionalValidAadhaar(data.guardianAadhaar, "Guardian Aadhaar");
  optionalValidPincode(data.pincode, "Pincode");
}

export function assertTeacherFormats(data = {}) {
  if (data.fullName !== undefined) requireValidPersonName(data.fullName, "Full name");
  if (data.email !== undefined) optionalValidEmail(data.email, "Email");
  if (data.phone !== undefined) optionalValidPhone(data.phone, "Phone number");
  if (data.governmentIdNumber !== undefined) {
    optionalValidGovId(data.governmentIdType, data.governmentIdNumber, "Government ID number");
  }
  if (data.drivingLicenseNumber !== undefined) {
    optionalValidDrivingLicense(data.drivingLicenseNumber);
  }
}

export { LIMITS };
