// First script of the page: the dictionary of the language, then the app. Were a file missing or refused, the page says so
// (index.html).
import { ready } from './i18n.js';

ready.then(() => import('./app.js')).catch((error) => window.starosFailed(error));
