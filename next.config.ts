import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@react-pdf/renderer"],
  // These pages are now sections of the landing.
  redirects: async () => [
    { source: "/faq", destination: "/#faq", permanent: true },
    { source: "/motivation", destination: "/#motivacion", permanent: true },
    { source: "/contact", destination: "/#equipo", permanent: true },
  ],
};

export default nextConfig;
