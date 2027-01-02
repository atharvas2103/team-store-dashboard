
import { supabase } from './supabase.js';

const USER_KEY = 'teamstore_profile';

function createProfile(user) {
    const metadata = user.user_metadata || {};

    return {
        id: user.id,
        email: user.email || '',
        username: metadata.username || user.email?.split('@')[0] || 'user',
        firstName: metadata.firstName || metadata.first_name || '',
        lastName: metadata.lastName || metadata.last_name || '',
        role: metadata.role || 'user',
        phone: metadata.phone || ''
    };
}

export const auth = {
    get user() {
        try {
            return JSON.parse(
                sessionStorage.getItem(USER_KEY) || 'null'
            );
        } catch {
            return null;
        }
    },

    async hasSession() {
        const { data, error } = await supabase.auth.getSession();

        if (error) {
            return false;
        }

        return !!data.session;
    },

    async login(email, password) {
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            throw new Error(error.message);
        }

        const profile = createProfile(data.user);

        // Remove old DummyJSON authentication data
        sessionStorage.removeItem('teamstore_access');
        sessionStorage.removeItem('teamstore_refresh');

        sessionStorage.setItem(
            USER_KEY,
            JSON.stringify(profile)
        );

        return profile;
    },

    async ensureSession() {
        const { data, error } = await supabase.auth.getSession();

        if (error || !data.session) {
            this.clear();

            location.replace('login.html');

            return null;
        }

        const { data: userData, error: userError } =
            await supabase.auth.getUser();

        if (userError || !userData.user) {
            this.clear();

            location.replace('login.html');

            return null;
        }

        const profile = createProfile(userData.user);

        sessionStorage.setItem(
            USER_KEY,
            JSON.stringify(profile)
        );

        return profile;
    },

    async changePassword(currentPassword, newPassword) {
        const { data, error } = await supabase.auth.getUser();

        if (error || !data.user?.email) {
            throw new Error('Unable to verify your account. Please sign in again.');
        }

        // Verify the current password
        const { error: loginError } =
            await supabase.auth.signInWithPassword({
                email: data.user.email,
                password: currentPassword
            });

        if (loginError) {
            throw new Error('Your current password is incorrect.');
        }

        // Permanently update the password in Supabase
        const { error: updateError } =
            await supabase.auth.updateUser({
                password: newPassword
            });

        if (updateError) {
            throw new Error(updateError.message);
        }

        return true;
    },

    clear() {
        sessionStorage.removeItem(USER_KEY);
        sessionStorage.removeItem('teamstore_access');
        sessionStorage.removeItem('teamstore_refresh');
    },

    async logout() {
        await supabase.auth.signOut();

        this.clear();

        location.replace('login.html');
    }
};
