import axios from "axios";
import { API_URL } from "./config.js";

export const axiosInstance = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

export function requestError(error, fallback) {
  if (!error.response) return "Could not reach the server. Check your connection and try again.";
  return error.response.data?.message || fallback;
}
