
const parseDestinations = () => {
  try {
    const raw = process.env.DOWNSTREAM_WEBHOOKS || "[]";
    const destinations = JSON.parse(raw);

    if (!Array.isArray(destinations)) {
      throw new Error("DOWNSTREAM_WEBHOOKS must be an array");
    }

    return destinations.map((destination, index) => {
      if (!destination.name || !destination.url) {
        throw new Error(
          `Destination at index ${index} requires name and url`
        );
      }

      const parsedUrl = new URL(destination.url);

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error(
          `Invalid protocol for destination: ${destination.name}`
        );
      }

      return {
        name: destination.name,
        url: destination.url,
        enabled: destination.enabled !== false,
        headers: destination.headers || {}
      };
    });
  } catch (error) {
    throw new Error(`Downstream configuration error: ${error.message}`);
  }
};

const getDownstreamDestinations = () => {
  return parseDestinations().filter(
    (destination) => destination.enabled
  );
};

module.exports = {
  getDownstreamDestinations
};
