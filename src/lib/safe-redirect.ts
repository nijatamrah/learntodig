// Open-redirect qorunması: yalnız saytın daxili yollarına icazə verir.
// "/dashboard" ✔   "//evil.com" ✘   "https://evil.com" ✘   "/\evil.com" ✘
export function safeRedirectPath(value: string | null | undefined, fallback = "/"): string {
  if (!value) return fallback;
  if (!value.startsWith("/")) return fallback;
  if (value.startsWith("//") || value.startsWith("/\\")) return fallback;
  if (/[\\\u0000-\u001f]/.test(value)) return fallback;
  return value;
}
