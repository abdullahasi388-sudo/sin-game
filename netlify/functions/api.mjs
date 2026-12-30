import { getStore } from '@netlify/blobs';
import { handle } from '../../server/core.mjs';

export default (req, context) => handle(req, {
  store: getStore({ name: 'ras-bras', consistency: 'strong' }),
  ip: context.ip || '',
  adminPassword: process.env.ADMIN_PASSWORD || ''
});
export const config = { path: '/api/*' };
