/**
 * Browser-side protections sent with every response. Each header here only narrows what a
 * browser may do with Fina's pages; none of them changes what the app itself loads or calls.
 */
import type { NextFunction, Request, Response } from 'express';

/**
 * The policy stops short of listing allowed script and network sources. Google sign-in loads
 * scripts and frames from several Google domains, and a list that misses one locks both
 * members out. What is set here cannot affect sign-in.
 */
const CONTENT_SECURITY_POLICY = [
  "frame-ancestors 'self'", // no other site may show Fina inside a frame (clickjacking)
  "object-src 'none'", // no plugins
  "base-uri 'self'", // an injected <base> cannot redirect relative links
  "form-action 'self'", // forms cannot post to another site
].join('; ');

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': CONTENT_SECURITY_POLICY,
  // A file is treated as the type the server says, never guessed from its content.
  'X-Content-Type-Options': 'nosniff',
  // Other sites learn only Fina's address, not which page a link was followed from.
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  // Browsers keep using HTTPS for a year. Ignored on plain-http localhost.
  'Strict-Transport-Security': 'max-age=31536000',
  // The microphone is for voice input, the camera for receipts. Nothing else is needed.
  'Permissions-Policy': 'camera=(self), microphone=(self), geolocation=(), payment=(), usb=()',
};

export function securityHeaders(_req: Request, res: Response, next: NextFunction) {
  res.set(SECURITY_HEADERS);
  next();
}
