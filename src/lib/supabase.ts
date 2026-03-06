import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = 'https://zftuiajlanpjjlstajnh.supabase.co';
const supabaseAnonKey =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InpmdHVpYWpsYW5wampsc3Rham5oIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzI3MDY0MzEsImV4cCI6MjA4ODI4MjQzMX0.kK-sEO7t9z0sZhWNGErQnEyTehtcK6IAnF5qc9yX0F8';

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
    },
});
