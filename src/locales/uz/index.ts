import admin from './admin';
import auth from './auth';
import catalog from './catalog';
import common from './common';
import consent from './consent';
import dashboard from './dashboard';
import emails from './emails';
import errors from './errors';
import hosting from './hosting';
import lab from './lab';
import landing from './landing';
import mentor from './mentor';
import privacy from './privacy';
import projects from './projects';
import reports from './reports';
import settings from './settings';

/**
 * All texts in Uzbek (Latin). To add a language, copy this folder, translate the values and
 * register it in src/lib/i18n.ts. TypeScript reports every missing text.
 */
const uz = { admin, auth, catalog, common, consent, dashboard, emails, errors, hosting, lab, landing, mentor, privacy, projects, reports, settings };

export default uz;
