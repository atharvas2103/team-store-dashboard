
import { api, apiRequest } from './api.js';

const ACCESS_KEY = 'teamstore_access';
const REFRESH_KEY = 'teamstore_refresh';
const USER_KEY = 'teamstore_profile';

export const auth = {
    get accessToken() {
        return sessionStorage.getItem(ACCESS_KEY);
    },

    get refreshToken() {
        return sessionStorage.getItem(REFRESH_KEY);
    },

    get user() {
        try {
            return JSON.parse(sessionStorage.getItem(USER_KEY) || 'null');
        } catch {
            return null;
        }
    },

    save(session, profile) {
        sessionStorage.setItem(ACCESS_KEY, session.accessToken);
        sessionStorage.setItem(REFRESH_KEY, session.refreshToken);
        sessionStorage.setItem(USER_KEY, JSON.stringify(profile));
    },

    clear() {
        sessionStorage.removeItem(ACCESS_KEY);
        sessionStorage.removeItem(REFRESH_KEY);
        sessionStorage.removeItem(USER_KEY);
    },

    async login(username, password) {
        const result = await api.login({
            username,
            password
        });

        let profile = await api.me(result.accessToken);

        if (!profile.role) {
            try {
                const roleRecord = await apiRequest(`/users/${result.id}`);

                profile = {
                    ...profile,
                    role: roleRecord.role || 'user'
                };
            } catch {
                profile.role = 'user';
            }
        }

        this.save(result, profile);

        return profile;
    },

    async refresh() {
        if (!this.refreshToken) {
            throw new Error('Session expired. Please sign in again.');
        }

        const next = await api.refresh(this.refreshToken);

        sessionStorage.setItem(ACCESS_KEY, next.accessToken);

        if (next.refreshToken) {
            sessionStorage.setItem(REFRESH_KEY, next.refreshToken);
        }

        return next.accessToken;
    },

    async ensureSession() {
        if (!this.accessToken || !this.refreshToken) {
            this.clear();
            location.replace('login.html');
            return null;
        }

        try {
            let profile = await api.me(this.accessToken);

            if (!profile.role) {
                const roleRecord = await apiRequest(`/users/${profile.id}`);
                profile.role = roleRecord.role || 'user';
            }

            sessionStorage.setItem(USER_KEY, JSON.stringify(profile));

            return profile;
        } catch (error) {
            if (error.status === 401) {
                try {
                    const token = await this.refresh();

                    let profile = await api.me(token);

                    if (!profile.role) {
                        const roleRecord = await apiRequest(`/users/${profile.id}`);
                        profile.role = roleRecord.role || 'user';
                    }

                    sessionStorage.setItem(USER_KEY, JSON.stringify(profile));

                    return profile;
                } catch {
                    this.clear();
                    location.replace('login.html');
                    return null;
                }
            }

            throw error;
        }
    },

    logout() {
        this.clear();
        location.replace('login.html');
    }
};
