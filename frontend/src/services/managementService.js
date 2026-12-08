
import api from "./api";

const unwrap = (response) =>
  response.data?.data ?? response.data;

const managementService = {
  // Management overview
  getOverview: async () => {
    const response = await api.get("/management/overview");
    return unwrap(response);
  },

  // Checkpoint records
  getCheckpoints: async () => {
    const response = await api.get("/management/checkpoints");
    return unwrap(response);
  },

  // Dead letter queue
  getDeadLetters: async (limit = 50) => {
    const response = await api.get("/management/dead-letter", {
      params: { limit },
    });
    return unwrap(response);
  },

  // Retry queue
  getRetries: async (limit = 50) => {
    const response = await api.get("/management/retries", {
      params: { limit },
    });
    return unwrap(response);
  },

  // Retry a dead-letter event
  retryDeadLetter: async (id) => {
    const response = await api.post(
      `/management/dead-letter/${encodeURIComponent(id)}/retry`
    );
    return unwrap(response);
  },

  // Downstream delivery information
  getDownstream: async (page = 1, limit = 20) => {
    const response = await api.get("/downstream/deliveries", {
        params: { page, limit },
    });
    return unwrap(response);
    },

  getDownstreamStats: async () => {
    const response = await api.get("/downstream/stats");
    return unwrap(response);
    },

  retryDownstreamDelivery: async (id) => {
    const response = await api.post(
        `/downstream/deliveries/${encodeURIComponent(id)}/retry`
    );
    return unwrap(response);
    },

};

export default managementService;
