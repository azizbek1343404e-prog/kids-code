import auth from './auth';
import common from './common';
import consent from './consent';
import dashboard from './dashboard';
import emails from './emails';
import errors from './errors';
import lab from './lab';
import landing from './landing';
import privacy from './privacy';
import projects from './projects';
import settings from './settings';

/**
 * All texts in Uzbek (Latin). To add a language, copy this folder, translate the values and
 * register it in src/lib/i18n.ts. TypeScript reports every missing text.
 */
const uz = { auth, common, consent, dashboard, emails, errors, lab, landing, privacy, projects, settings };

export default uz;
