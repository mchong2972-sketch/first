import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    /** Recharts ������ �ٿ� dev ù �����ϡ������� �ε� �δ� ��ȭ */
    optimizePackageImports: ["recharts"],
  },
};

export default nextConfig;
