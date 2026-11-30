export default [
  {
    name: "strapi::security",
    config: {
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          "connect-src": ["'self'", "https:"],
          "img-src": [
            "'self'",
            "data:",
            "blob:",
            "market-assets.strapi.io",
            process.env.AWS_CDN_URL,
          ],
          "media-src": [
            "'self'",
            "data:",
            "blob:",
            "market-assets.strapi.io",
            process.env.AWS_CDN_URL,
          ],
          upgradeInsecureRequests: null,
        },
      },
    },
  },
  "strapi::logger",
  "strapi::errors",
  "strapi::cors",
  "strapi::poweredBy",
  // Strapi 5.63+ returns 400 for REST lists over arrayLimit (default 100); the
  // frontend sends whole groups' member and droplet ids in `$in` filters.
  { name: "strapi::query", config: { arrayLimit: 1000 } },
  "strapi::body",
  "strapi::session",
  "strapi::favicon",
  "strapi::public",
];
