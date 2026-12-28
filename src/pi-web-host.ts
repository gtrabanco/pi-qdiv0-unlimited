/**
 * PI WEB host detection — a one-name re-export of pi-provider-core's
 * isPiWebHost (issue #34). PI WEB's daemon deliberately shadows
 * `registerVirtualModel` on the shared model runtime, so detection must come
 * from the documented marker: `PI_WEB_SESSION=1`.
 */

import { isPiWebHost } from "pi-provider-core";

export { isPiWebHost };
