import axios from "axios";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API,
  timeout: 60000,
});

export async function predictText(text) {
  const { data } = await api.post("/predict", { text });
  return data;
}

export async function fetchMetrics() {
  const { data } = await api.get("/model/metrics");
  return data;
}

export async function fetchHistory(limit = 50) {
  const { data } = await api.get(`/history?limit=${limit}`);
  return data;
}

export async function fetchStats() {
  const { data } = await api.get("/stats");
  return data;
}

export async function sendFeedback(prediction_id, correct_label) {
  const { data } = await api.post("/feedback", { prediction_id, correct_label });
  return data;
}

export async function retrainModel(include_feedback = true) {
  const { data } = await api.post("/model/retrain", { include_feedback });
  return data;
}

export async function seedDemo() {
  const { data } = await api.post("/seed-demo");
  return data;
}

export async function uploadCsv(file, onProgress) {
  const form = new FormData();
  form.append("file", file);
  const res = await api.post("/predict/batch", form, {
    responseType: "blob",
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (e) => {
      if (onProgress && e.total) onProgress(Math.round((e.loaded * 100) / e.total));
    },
  });
  return {
    blob: res.data,
    batchId: res.headers["x-batch-id"],
    rows: parseInt(res.headers["x-rows"] || "0", 10),
    spamCount: parseInt(res.headers["x-spam-count"] || "0", 10),
  };
}
