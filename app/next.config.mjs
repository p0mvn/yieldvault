/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack: (config, { isServer }) => {
    config.resolve.fallback = {
      fs: false,
      path: false,
      os: false,
      crypto: false,
    };
    
    // Fix for pako ESM issue
    config.resolve.alias = {
      ...config.resolve.alias,
      'pako': 'pako/dist/pako.min.js',
    };

    // Ignore problematic modules in client bundle
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        net: false,
        tls: false,
        dns: false,
      };
    }

    return config;
  },
  // Suppress hydration warnings from wallet adapter
  reactStrictMode: false,
};

export default nextConfig;

