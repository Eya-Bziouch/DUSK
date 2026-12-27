import type { Session } from 'electron';
import { APP_ID } from '../shared/app';

/**
 * YouTube rejects players that do not say which app embeds them ("Error 153").
 * Its rules ask desktop apps to identify themselves through the Referer header.
 */
export function identifyToYouTube(session: Session): void {
  session.webRequest.onBeforeSendHeaders(
    { urls: ['https://www.youtube.com/embed/*', 'https://www.youtube-nocookie.com/embed/*'] },
    (details, done) => done({ requestHeaders: { ...details.requestHeaders, Referer: `https://${APP_ID}.local/` } }),
  );
}
