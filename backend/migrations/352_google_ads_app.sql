-- 352 · La app de Google del CRM desde la pantalla (CRM#1273)
--
-- El cliente OAuth de Google (ID y secreto) con el que el CRM renueva el token
-- de Google Ads de cada campus, y el developer token de la MCC, solo estaban en
-- el `.env` (GOOGLE_OAUTH_CLIENT_ID / _SECRET, GOOGLE_ADS_DEVELOPER_TOKEN).
-- Ahora se ponen en Finanzas › Integraciones › Google Ads › «App de Google del
-- CRM», y se guardan como las demás credenciales (AES-256-GCM) con el servicio
-- nuevo `google_ads_app` y project_id NULL (es de todo el CRM). El `.env` queda
-- de respaldo. Como la 341 con `meta_app`.
--
-- Pedida en CRM#1283. Se puede pasar dos veces.

ALTER TYPE api_service ADD VALUE IF NOT EXISTS 'google_ads_app';
