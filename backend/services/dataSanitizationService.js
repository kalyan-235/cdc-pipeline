
const SENSITIVE_FIELD_PATTERN =
  /password|passwd|pwd|token|secret|api.?key|authorization|cookie|private.?key|access.?key|refresh.?key|credential/i;

const EMAIL_FIELD_PATTERN = /email/i;

const PHONE_FIELD_PATTERN = /phone|mobile|contact.?number|telephone/i;

// Convert field names into a consistent format for matching.
const normalizeKey = (key) =>
  String(key).toLowerCase().replace(/[^a-z0-9]/g, "");

// Mask email: kalyan@gmail.com -> k****@gmail.com
const maskEmail = (value) => {
  if (typeof value !== "string") return value;

  const email = value.trim();
  const atIndex = email.indexOf("@");

  if (atIndex <= 0 || atIndex === email.length - 1) {
    return "[MASKED_EMAIL]";
  }

  const username = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1);

  return `${username[0]}****@${domain}`;
};

// Mask phone: 9876543210 -> ******3210
const maskPhone = (value) => {
  if (typeof value !== "string" && typeof value !== "number") {
    return value;
  }

  const phone = String(value);
  const digits = phone.replace(/\D/g, "");

  if (digits.length < 4) {
    return "[MASKED_PHONE]";
  }

  return `${"*".repeat(Math.max(4, digits.length - 4))}${digits.slice(-4)}`;
};

const sanitizeValue = (value) => {
  // Preserve null and primitive values.
  if (value === null || value === undefined) {
    return value;
  }

  // Clean strings without deleting meaningful empty values.
  if (typeof value === "string") {
    return value.trim();
  }

  if (typeof value !== "object") {
    return value;
  }

  // Preserve special values used by MongoDB / JavaScript.
  if (
    value instanceof Date ||
    Buffer.isBuffer(value) ||
    value._bsontype
  ) {
    return value;
  }

  // Recursively sanitize arrays.
  if (Array.isArray(value)) {
    return value.map((item) => sanitizeValue(item));
  }

  const sanitizedObject = {};

  for (const [key, fieldValue] of Object.entries(value)) {
    const normalizedKey = normalizeKey(key);

    // Remove credentials and other highly sensitive fields.
    if (SENSITIVE_FIELD_PATTERN.test(normalizedKey)) {
      continue;
    }

    // Mask email fields.
    if (EMAIL_FIELD_PATTERN.test(normalizedKey)) {
      sanitizedObject[key] =
        typeof fieldValue === "string"
          ? maskEmail(fieldValue)
          : sanitizeValue(fieldValue);

      continue;
    }

    // Mask phone fields.
    if (PHONE_FIELD_PATTERN.test(normalizedKey)) {
      sanitizedObject[key] = maskPhone(fieldValue);
      continue;
    }

    // Sanitize nested objects and arrays.
    sanitizedObject[key] = sanitizeValue(fieldValue);
  }

  return sanitizedObject;
};

const sanitizeEvent = (event) => {
  if (!event || typeof event !== "object") {
    throw new Error("Invalid CDC event provided for sanitization");
  }

  return sanitizeValue(event);
};

module.exports = {
  sanitizeEvent,
  sanitizeValue,
  maskEmail,
  maskPhone
};
