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

/** Optional support for the maintainer (the same link as on truenorth242.com). */
export const SUPPORT_URL = "https://paypal.me/truenorth242";

/** Who builds the site, shown in the footer credit. */
export const AUTHOR_NAME = "Gabriel Sánchez";
export const STUDIO_NAME = "TrueNorth242";
export const STUDIO_URL = "https://truenorth242.com";
/** The maintainer's GitHub profile; it owns this site's public repository. */
export const GITHUB_URL = "https://github.com/VW602";
export const CONTACT_EMAIL = "hello@truenorth242.com";

/** Same privacy policy for both languages; Spanish readers land on its Spanish section. */
export const PRIVACY_POLICY_URL = "https://truenorth242.com/privacy/datos-de-puerto-rico";
