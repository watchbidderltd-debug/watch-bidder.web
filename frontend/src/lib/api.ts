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

api.interceptors.response.use(
  (res) => res,
  async (error) => {
    const status = error?.response?.status;
    const message = error?.response?.data?.message;

    const shouldRedirect =
      status === 401 ||
      (status === 403 && message === 'ACCOUNT_SUSPENDED');

    if (shouldRedirect) {
      await authClient.signOut().catch(() => {});
      window.location.href = '/signin';
    }

    return Promise.reject(error);
  },
);

export default api;
