
const DEFAULT_TRANSFORMATION_RULES = {
  // Rename fields.
  // Example: { firstName: "fullName" }
  fieldMappings: {},

  // Convert selected fields into specific types.
  // Supported: string, number, boolean, date
  // Example: { age: "number", createdAt: "date" }
  typeConversions: {},

  // Trim whitespace from strings.
  trimStrings: true,

  // Convert empty strings to null when enabled.
  emptyStringToNull: false
};

// Convert a value into the requested data type.
const convertValue = (value, targetType) => {
  if (value === null || value === undefined) {
    return value;
  }

  switch (targetType) {
    case "string":
      return String(value);

    case "number": {
      const converted = Number(value);

      if (!Number.isFinite(converted)) {
        throw new Error(`Invalid number value: ${value}`);
      }

      return converted;
    }

    case "boolean": {
      if (typeof value === "boolean") {
        return value;
      }

      if (value === 1 || value === "1" || value === "true") {
        return true;
      }

      if (value === 0 || value === "0" || value === "false") {
        return false;
      }

      throw new Error(`Invalid boolean value: ${value}`);
    }

    case "date": {
      const converted = new Date(value);

      if (Number.isNaN(converted.getTime())) {
        throw new Error(`Invalid date value: ${value}`);
      }

      return converted.toISOString();
    }

    default:
      throw new Error(`Unsupported transformation type: ${targetType}`);
  }
};

// Recursively transform objects and arrays.
const transformValue = (value, rules) => {
  if (value === null || value === undefined) {
    return value;
  }

  // Preserve MongoDB and special JavaScript values.
  if (
    value instanceof Date ||
    Buffer.isBuffer(value) ||
    value._bsontype
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => transformValue(item, rules));
  }

  if (typeof value === "object") {
    const transformedObject = {};

    for (const [originalKey, originalValue] of Object.entries(value)) {
      // Apply configured field mapping.
      const newKey =
        rules.fieldMappings[originalKey] || originalKey;

      // Recursively transform nested values.
      let transformedValue = transformValue(
        originalValue,
        rules
      );

      // Apply configured type conversion.
      const targetType = rules.typeConversions[newKey];

      if (targetType && transformedValue !== null) {
        transformedValue = convertValue(
          transformedValue,
          targetType
        );
      }

      transformedObject[newKey] = transformedValue;
    }

    return transformedObject;
  }

  if (typeof value === "string") {
    let transformedString = rules.trimStrings
      ? value.trim()
      : value;

    if (
      rules.emptyStringToNull &&
      transformedString === ""
    ) {
      return null;
    }

    return transformedString;
  }

  return value;
};

// Main event transformation function.
const transformEvent = (event, customRules = {}) => {
  if (!event || typeof event !== "object" || Array.isArray(event)) {
    throw new Error("Invalid CDC event provided for transformation");
  }

  const rules = {
    ...DEFAULT_TRANSFORMATION_RULES,
    ...customRules,
    fieldMappings: {
      ...DEFAULT_TRANSFORMATION_RULES.fieldMappings,
      ...(customRules.fieldMappings || {})
    },
    typeConversions: {
      ...DEFAULT_TRANSFORMATION_RULES.typeConversions,
      ...(customRules.typeConversions || {})
    }
  };

  return transformValue(event, rules);
};

module.exports = {
  transformEvent,
  transformValue,
  convertValue,
  DEFAULT_TRANSFORMATION_RULES
};
