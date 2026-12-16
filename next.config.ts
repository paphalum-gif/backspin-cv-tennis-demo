import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Explicitly inline the public Supabase configuration into Next.js server
  // bundles, including middleware deployed as a Netlify Edge Function.
  // These values are public client credentials, not service-role secrets.
  env: {
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  },
};

export default nextConfig;
