
/**
 * ThreadIQ - Supabase Configuration
 * Version: 1.0
 */

(function () {
  "use strict";

  const SUPABASE_CONFIG = {
    // Supabase Project URL
    // Example: https://abcdefgh.supabase.co
    url: "https://hvqkbiooaoyzbahmxazp.supabase.co",

    // Supabase Publishable Key
    publishableKey: "sb_publishable_NsPTcfFFDIiWIq-dzDJQXQ_wTT9lL7X"
  };

  // Basic configuration validation
  const isValidUrl =
    /^https:\/\/[a-zA-Z0-9-]+\.supabase\.co$/.test(
      SUPABASE_CONFIG.url
    );

  const isValidKey =
    SUPABASE_CONFIG.publishableKey.startsWith("sb_publishable_") &&
    SUPABASE_CONFIG.publishableKey.length > 20;

  window.THREADIQ_SUPABASE_CONFIG = Object.freeze({
    url: SUPABASE_CONFIG.url,
    publishableKey: SUPABASE_CONFIG.publishableKey,
    isConfigured: isValidUrl && isValidKey
  });

  if (!isValidUrl || !isValidKey) {
    console.warn(
      "ThreadIQ: Supabase configuration is incomplete or invalid."
    );
  } else {
    console.log(
      "ThreadIQ: Supabase configuration loaded successfully."
    );
  }
})();
