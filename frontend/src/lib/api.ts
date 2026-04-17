import axios from "axios";
import { authClient } from "./auth-client";

const api = axios.create({
  baseURL: '/api/backend',
  withCredentials: true,
});

api.interceptors.request.use(async (config) => {
  const session = await authClient.getSession();
  const token = session.data?.session?.token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export default api;
