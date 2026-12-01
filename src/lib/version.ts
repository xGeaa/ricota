import app from '../../app.json';

/** Read from app.json directly: the embedded Expo manifest can be stale on web builds. */
export const APP_VERSION: string = app.expo.version;
