import { SITE_MESSAGES } from "@/i18n/messages/site";
import { SITE_ORIGIN } from "./paths";

/**
 * Public identity of the site. SITE_URL is the production address of the
 * Spanish (default) page; the English page is SITE_URL + "en/".
 */
export const SITE_NAME = "Datos de Puerto Rico";
export { SITE_ORIGIN } from "./paths";
export const SITE_URL = `${SITE_ORIGIN}/`;
export const SITE_DESCRIPTION = SITE_MESSAGES.es.description;

/** Same privacy policy for both languages; Spanish readers land on its Spanish section. */
/** Optional support for the maintainer (the same link as on truenorth242.com). */
export const SUPPORT_URL = "https://paypal.me/truenorth242";

export const PRIVACY_POLICY_URL = "https://truenorth242.com/privacy/datos-de-puerto-rico";
