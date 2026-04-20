import axios from "axios";
import type { CreateDebatePayload } from "../types";

const BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

export const debateApi = {
  create: async (payload: CreateDebatePayload) => {
    const res = await axios.post(`${BASE}/api/debates`, payload);
    return res.data;
  },

  start: async (debateId: string) => {
    const res = await axios.post(`${BASE}/api/debates/${debateId}/start`);
    return res.data;
  },

  get: async (debateId: string) => {
    const res = await axios.get(`${BASE}/api/debates/${debateId}`);
    return res.data;
  },

  end: async (debateId: string) => {
    const res = await axios.post(`${BASE}/api/debates/${debateId}/end`);
    return res.data;
  },

  getStreamUrl: (debateId: string) =>
    `${BASE}/api/debates/${debateId}/stream`,
};
