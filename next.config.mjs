import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Pin the workspace root: a stray lockfile in $HOME otherwise misleads Next's
  // root inference for build traces.
  outputFileTracingRoot: __dirname,
};

export default nextConfig;
