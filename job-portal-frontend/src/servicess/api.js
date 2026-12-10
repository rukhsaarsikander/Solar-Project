import axios from 'axios';

const TOKEN_STORAGE_KEY = 'jp_auth_token';

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000',
    withCredentials: true,
    withXSRFToken: true,
    headers: {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    },
});

let unauthorizedHandler = null;

export function setAuthToken(token) {
    if (token) {
        localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
}

export function getAuthToken() {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function registerUnauthorizedHandler(handler) {
    unauthorizedHandler = handler;
}

api.interceptors.request.use((config) => {
    const token = getAuthToken();
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const code = error.response?.data?.code;
        if (status === 401 || (status === 403 && code === 'ACCOUNT_DISABLED')) {
            setAuthToken(null);
            if (unauthorizedHandler) {
                unauthorizedHandler(error.response?.data?.message);
            }
        }
        return Promise.reject(error);
    }
);

export default api;
