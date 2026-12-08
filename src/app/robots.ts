import type { MetadataRoute } from "next";

const BASE = "https://learntodig.org";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Login tələb edən və ya şəxsi səhifələr indekslənməsin
        disallow: [
          "/api/",
          "/learn",
          "/game",
          "/progress",
          "/profile",
          "/u/",
          "/messages",
          "/reset-password",
          "/forgot-password",
          "/auth/",
        ],
      },
    ],
    sitemap: `${BASE}/sitemap.xml`,
  };
}
