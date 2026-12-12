import { Router } from 'express';
import { asyncRoute, HttpError } from '../db.js';
import { requireAuth } from '../auth.js';

const router = Router();

/**
 * Provider integration registry.
 *
 * Playback from commercial services requires an approved developer app, OAuth
 * credentials and licensing. SONORA ships with the integration contract and the
 * connection/status UI, and reports precisely what is missing rather than
 * pretending a provider works. Set the env vars below to move a provider from
 * "not configured" to "ready to authenticate".
 */
const PROVIDERS = [
  {
    id: 'spotify',
    name: 'Spotify',
    playback: 'full',
    env: ['SPOTIFY_CLIENT_ID', 'SPOTIFY_CLIENT_SECRET', 'SPOTIFY_REDIRECT_URI'],
    scopes: ['streaming', 'user-read-email', 'user-library-read'],
    docs: 'https://developer.spotify.com/documentation/web-playback-sdk',
    note: 'Full playback requires the Spotify Web Playback SDK, a Premium listener account and an approved app.',
  },
  {
    id: 'apple-music',
    name: 'Apple Music',
    playback: 'full',
    env: ['APPLE_MUSIC_TEAM_ID', 'APPLE_MUSIC_KEY_ID', 'APPLE_MUSIC_PRIVATE_KEY'],
    scopes: ['music'],
    docs: 'https://developer.apple.com/documentation/applemusicapi',
    note: 'Playback requires MusicKit JS and an Apple Music subscriber token issued by your developer team.',
  },
  {
    id: 'deezer',
    name: 'Deezer',
    playback: 'preview',
    env: ['DEEZER_APP_ID', 'DEEZER_APP_SECRET'],
    scopes: ['basic_access', 'offline_access'],
    docs: 'https://developers.deezer.com/api',
    note: 'The public API provides 30-second previews only; full streams are not licensed for third-party playback.',
  },
];

const isConfigured = (p) => p.env.every((k) => !!process.env[k]);

router.get('/providers', asyncRoute((_req, res) => {
  res.json({
    providers: PROVIDERS.map((p) => ({
      id: p.id,
      name: p.name,
      playback: p.playback,
      configured: isConfigured(p),
      missing: p.env.filter((k) => !process.env[k]),
      scopes: p.scopes,
      docs: p.docs,
      note: p.note,
    })),
  });
}));

router.get('/providers/:id/status', requireAuth, asyncRoute((req, res) => {
  const p = PROVIDERS.find((x) => x.id === req.params.id);
  if (!p) throw new HttpError(404, 'Unknown provider', 'not_found');
  const row = req.app.locals.db.prepare('SELECT status, expires_at FROM provider_connections WHERE user_id = ? AND provider = ?')
    .get(req.user.id, p.id);
  res.json({
    provider: p.id,
    configured: isConfigured(p),
    connected: row?.status === 'connected',
    expiresAt: row?.expires_at || null,
    missing: p.env.filter((k) => !process.env[k]),
    note: p.note,
  });
}));

router.post('/providers/:id/connect', requireAuth, asyncRoute((req, res) => {
  const p = PROVIDERS.find((x) => x.id === req.params.id);
  if (!p) throw new HttpError(404, 'Unknown provider', 'not_found');
  const missing = p.env.filter((k) => !process.env[k]);
  if (missing.length) {
    throw new HttpError(501, `${p.name} is not configured on this server. Missing: ${missing.join(', ')}.`, 'provider_not_configured');
  }
  // Credentials exist but a full OAuth exchange is provider-specific and must be
  // completed against the provider's authorize endpoint.
  throw new HttpError(501, `${p.name} credentials are present, but the OAuth callback flow must be completed for this deployment. See ${p.docs}.`, 'provider_oauth_pending');
}));

router.delete('/providers/:id', requireAuth, asyncRoute((req, res) => {
  req.app.locals.db.prepare('DELETE FROM provider_connections WHERE user_id = ? AND provider = ?').run(req.user.id, req.params.id);
  res.json({ ok: true });
}));

export default router;
