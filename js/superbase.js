
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://ffcosfxnjyogcplnfkhx.supabase.co';

const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_P3ilBM471jJNUB4NKyJDjA_IiD0ia4c';

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY,
    {
        auth: {
            autoRefreshToken: true,
            persistSession: true,
            detectSessionInUrl: true
        }
    }
);
