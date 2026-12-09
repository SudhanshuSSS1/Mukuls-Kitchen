export default function Robots() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/menu', '/product/'],
      disallow: ['/admin/', '/delivery/', '/api/', '/checkout', '/account'],
    },
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
