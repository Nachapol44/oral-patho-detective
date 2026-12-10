/** @type {import('next').NextConfig} */
const nextConfig = {
  // the image optimizer (lib/img.js) may fetch from Supabase public storage
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "**.supabase.co", pathname: "/storage/v1/object/public/**" },
    ],
  },
};

export default nextConfig;
