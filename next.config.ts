import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  experimental: {
    // Permite subir fotos de comprobantes desde el celular
    serverActions: { bodySizeLimit: "12mb" },
  },
};

export default nextConfig;
