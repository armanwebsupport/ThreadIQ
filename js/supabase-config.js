
/* ThreadIQ - Supabase Configuration */

(function () {
  "use strict";

  const config = {
    url: "https://hvqkbiooaoyzbahmxazp.supabase.co",
    publishableKey: "sb_publishable_NsPTcfFFDIiWIq-dzDJQXQ_wTT9lL7X"
  };

  const validUrl =
    /^https:\/\/[a-zA-Z0-9-]+\.supabase\.co$/.test(config.url);

  const validKey =
    config.publishableKey.startsWith("sb_publishable_");

  window.THREADIQ_SUPABASE_CONFIG = Object.freeze({
    url: config.url,
    publishableKey: config.publishableKey,
    isConfigured: validUrl && validKey
  });

  if (!validUrl || !validKey) {
    console.error("ThreadIQ: Invalid Supabase configuration.");
  } else {
    console.log("ThreadIQ: Supabase configuration loaded.");
  }
})();
