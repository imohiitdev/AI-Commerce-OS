import { Router } from 'express';
import { registry } from './metrics.service.js';

/**
 * metrics.routes.js
 *
 * Deliberately unauthenticated, matching standard Prometheus scraping
 * conventions (a scraper typically has no JWT to present). In a real
 * deployment this endpoint should be restricted at the network/ingress
 * level (a private scrape network, an IP allowlist, etc.) rather than
 * with application-level auth — the standard, expected practice for
 * this kind of endpoint, not an oversight.
 */

const router = Router();

router.get('/', async (req, res) => {
  res.set('Content-Type', registry.contentType);
  res.end(await registry.metrics());
});

export default router;
