import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    // Never let the browser cache (or bfcache-restore) authenticated pages,
    // otherwise Back after sign-out shows the stale dashboard.
    const noStore = [
      { key: "Cache-Control", value: "no-store, must-revalidate" },
    ];
    return [
      { source: "/dashboard/:path*", headers: noStore },
      { source: "/upload/:path*", headers: noStore },
    ];
  },
};

export default nextConfig;
