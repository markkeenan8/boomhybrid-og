import { timingSafeEqual } from 'node:crypto';
import { formatInstagramImageText, validateInstagramDraft } from '../src/content/validate.js';

const MAX_BODY_BYTES = 32 * 1024;

function authorized(provided, expected) {
  if (typeof provided !== 'string' || !expected) return false;
  const left = Buffer.from(provided);
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ valid: false, errors: ['Use POST.'] });
  }

  const secret = process.env.BOOM_VALIDATOR_SECRET;
  if (!secret) return res.status(503).json({ valid: false, errors: ['Validator is not configured.'] });
  if (!authorized(req.headers?.['x-boom-validator-key'], secret)) {
    return res.status(401).json({ valid: false, errors: ['Unauthorized.'] });
  }

  let bytes;
  try { bytes = Buffer.byteLength(JSON.stringify(req.body ?? null)); }
  catch { return res.status(400).json({ valid: false, errors: ['Body must be JSON.'] }); }
  if (bytes > MAX_BODY_BYTES) return res.status(413).json({ valid: false, errors: ['Body is too large.'] });

  const result = validateInstagramDraft(req.body);
  if (!result.valid) return res.status(422).json({ valid: false, errors: result.errors });

  try {
    return res.status(200).json({ valid: true, image_text: formatInstagramImageText(req.body), content: req.body });
  } catch {
    return res.status(422).json({ valid: false, errors: ['The image text could not be rendered.'] });
  }
}
