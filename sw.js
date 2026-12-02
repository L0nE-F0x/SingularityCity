/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   SERVICE WORKER (v15 - Modular Asset Patch)
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */

const CACHE_NAME = 'singularity-city-v578';

// BUG FIX: Updated CORE_ASSETS to reflect the new modular architecture filenames!
const CORE_ASSETS = [
    '/',
    '/index.html',
    '/manifest.json',
    '/og-image.png',
    '/favicon.ico',
    '/favicon-32.png',
    '/icon-192.png',
    '/icon-512.png',
    '/js/compute_worker.js',
    '/css/styles.css',
    '/css/pixel-ui.css',
    '/css/pixel-icons.css',
    '/css/terminal.css',
    '/css/terminal-widgets.css',
    '/css/photo-mode.css',
    '/js/shared_boot.js',
    '/js/personality.js',
    '/js/benchmarks.js',
    '/js/data.js',
    '/js/api.js',
    '/js/ui.js',
    '/js/snd.js',
    '/js/soundscape.js',
    '/js/camera.js',
    '/js/pixel/core.js',
    '/js/pixel/tod.js',
    '/js/pixel/kit.js',
    '/js/pixel/sprites.js',
    '/js/pixel/fauna.js',
    '/js/pixel/seasonal.js',
    '/js/pixel/buildings.js',
    '/js/pixel/districts.js',
    '/js/pixel/districts2.js',
    '/js/pixel/districts3.js',
    '/js/pixel/facades_social.js',
    '/js/pixel/facades_civic.js',
    '/js/pixel/facades_row.js',
    '/js/pixel/facades_villas.js',
    '/js/pixel/facades_tech.js',
    '/js/pixel/facades_homes.js',
    '/js/pixel/facades_power.js',
    '/js/pixel/facades_port.js',
    '/js/pixel/facades_campus.js',
    '/js/pixel/facades_space.js',
    '/js/pixel/facades_labs.js',
    '/js/pixel/construction.js',
    '/js/pixel/sea.js',
    '/js/pixel/dress.js',
    '/js/pixel/robots.js',
    '/js/pixel/underground.js',
    '/js/pixel/interior_light.js',
    '/js/pixel/interior_zoom.js',
    '/js/pixel/sky.js',
    '/js/pixel/skyevents.js',
    '/js/pixel/backdrop.js',
    '/js/pixel/pixel_art.js',
    '/js/pixel/pixel_skin.js',
    '/js/pixel/ui_icons.js',
    '/js/environment.js',
    '/js/entities_gfx.js',
    '/js/entities.js',
    '/js/underground.js',
    '/js/city_elevator.js',
    '/js/interior_city_props.js',
    '/js/interior_city_ai.js',
    '/js/interior_avatar_states.js',
    '/js/interior_city_core.js',
    '/js/interior_res_props.js',
    '/js/interior_res_ai.js',
    '/js/interior_res_core.js',
    '/js/power_zone.js',
    '/js/power_env.js',
    '/js/power_zone_interior.js',
    '/js/port_zone.js',
    '/js/port_env.js',
    '/js/interior_dc.js',
    '/js/interior_bar.js',
    '/js/human_avatar.js',
    '/js/npc_housing.js',
    '/js/street_vendors.js',
    '/js/interior_npc.js',
    '/js/interior_legacy.js',
    '/js/interior_metro.js',
    '/js/interior_train.js',
    '/js/interior_newspaper.js',
    '/js/interior_manager.js',
    '/js/datacenter_data.js',
    '/js/space_rockets.js',
    '/js/space_data.js',
    '/js/space_environment.js',
    '/js/space_entities.js',
    '/js/space_interior.js',
    '/js/orbit_mode.js',
    '/js/seasonal.js',
    '/js/seasonal_env.js',
    '/js/aurora.js',
    '/js/conference.js',
    '/js/university.js',
    '/js/court.js',
    '/js/jail.js',
    '/js/city_park.js',
    '/js/bird_flocks.js',
    '/js/street_life.js',
    '/js/ai_index.js',
    '/js/supply_chain.js',
    '/js/black_market.js',
    '/js/interior_black_market.js',
    '/js/crowd_separation.js',
    '/js/shadows.js',
    '/js/city_ambience.js',
    '/js/vc_row.js',
    '/js/vc_row_env.js',
    '/js/interior_vcrow.js',
    '/js/embassy_row.js',
    '/js/embassy_quarter.js',
    '/js/alignment_forest.js',
    '/js/backbone_zone.js',
    '/js/backbone_env.js',
    '/js/interior_backbone.js',
    '/js/robot_models.js',
    '/js/robotics_zone.js',
    '/js/robotics_env.js',
    '/js/interior_robotics.js',
    '/js/longevity_zone.js',
    '/js/longevity_env.js',
    '/js/interior_longevity.js',
    '/js/agents_zone.js',
    '/js/agents_env.js',
    '/js/interior_agents.js',
    '/js/interior_alignment.js',
    '/js/interior_embassy.js',
    '/js/interior_ambassador_res.js',
    '/js/xray_mode.js',
    '/js/photo_mode.js',
    '/js/multiplayer.js',
    '/js/holomap.js',
    '/js/easter_eggs.js',
    '/js/persistence.js',
    '/js/quests.js',
    '/js/hn_blimps.js',
    '/js/news_reactivity.js',
    '/js/citizen_of_day.js',
    '/js/daily_briefing.js',
    '/js/macro_view.js',
    '/js/debug_overlay.js',
    '/js/bitmap_fonts.js',
    '/js/goals.js',
    '/js/auto_tour.js',
    '/js/tutorial.js',
    '/js/newspaper.js',
    '/js/kardashev.js',
    '/js/terminal_core.js',
    '/js/terminal_data.js',
    '/js/terminal_charts.js',
    '/js/terminal_views_frontier.js',
    '/js/terminal_views_world.js',
    '/js/terminal_cmd.js',
    '/js/terminal_detail.js',
    '/js/terminal.js',
    '/js/engine.js',
    '/js/sc_integrated_bridge.js'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(CORE_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.map(cacheName => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        }).then(() => self.clients.claim()) // immediately take control of all pages
    );
});

self.addEventListener('fetch', event => {
    event.respondWith(
        // ignoreSearch: the page requests js/foo.js?v=NNN but the precache stores
        // bare /js/foo.js — without this, every versioned request misses the cache
        // (app downloads twice, offline mode broken). Version safety is preserved
        // because CACHE_NAME bumps with every deploy, rebuilding the precache.
        caches.match(event.request, { ignoreSearch: true })
            .then(response => {
                if (response) {
                    return response;
                }
                return fetch(event.request);
            })
            .catch(() => {
                // Network failed and not in cache — return offline fallback
                if (event.request.mode === 'navigate') {
                    return caches.match('/index.html');
                }
                return new Response('', { status: 503, statusText: 'Offline' });
            })
    );
});
