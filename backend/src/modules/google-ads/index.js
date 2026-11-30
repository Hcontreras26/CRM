import router, { publicRouter } from './google-ads.routes.js';

// Google Ads (CRM#54). La vuelta del OAuth de «Conectar con Google» (#1145) va
// aparte y sin sesión del CRM.
export default {
  prefix: '/api/google-ads',
  router,
  publicMount: { prefix: '/api/google-ads/oauth', router: publicRouter },
};
