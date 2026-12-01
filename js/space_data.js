/* ════════════════════════════════════════════════════════════════════════════════════════════════════
   SPACE DATA LAYER (v1.0.0 — Compute in Space: Phase 1)
   Defines space organizations, launch facilities, and real-time launch API integration.
   ════════════════════════════════════════════════════════════════════════════════════════════════════ */

// Each org carries real-world flavor used by exteriors, interiors, panels and tooltips:
//   hq / founded / vehicle (flagship) / program (orbital-compute angle) /
//   milestone (latest real headline) / facts[] (panel bullets)
const SPACE_ORGS = {
    spacex: {
        name: 'SpaceX • xAI',
        ceo: 'Elon Musk',
        color: '#0033a0',
        icon: '🚀',
        region: 'us',
        hq: 'Starbase, Texas',
        founded: '2002 · merged with xAI Feb 2026',
        vehicle: 'Starship V3',
        program: 'AI1 orbital data-center constellation',
        milestone:
            "Nov 14, 2026: Starbase's tower arms caught Starship Flight 15's ship as it returned from 14 orbits and 22.5 hours in space — the first catch of a Starship upper stage — after it deployed 26 Starlink V3 satellites; the booster was lost over the Gulf.",
        facts: [
            'Feb 2, 2026: SpaceX acquired xAI in a record-setting deal valuing the pair at $1.25T',
            'AI1 satellite: 70 m solar wingspan (wider than a 747-8), ~120–150 kW of compute per node',
            'FCC filing seeks up to 1,000,000 orbital data-center sats at 500–2,000 km altitude',
            '100 Gbps laser inter-sat links, backhauled through Starlink; robot arms do on-orbit repair',
            'Starship V3 first flew May 22, 2026 (Flight 12); constellation roll-out slated for 2028',
        ],
        desc: 'The merged rocket + AI giant. Starship lifts Colossus-class GPU racks into orbit as the AI1 data-center constellation.',
    },
    blue_origin: {
        name: 'Blue Origin',
        ceo: 'Dave Limp',
        color: '#0077c8',
        icon: '🪶',
        region: 'us',
        hq: 'Kent, Washington',
        founded: '2000',
        vehicle: 'New Glenn',
        program: 'Blue Moon lunar cargo + orbital infrastructure',
        milestone:
            "Nov 4, 2026: CEO Dave Limp told staff New Glenn's return to flight moves to January 2027, about 10 days later than planned, after summer weather slowed the rebuild of LC-36 following May's static-fire explosion.",
        facts: [
            'Nov 13, 2025: became the 2nd company ever to land an orbital-class booster (at sea, 375 mi offshore)',
            'May 28, 2026: a New Glenn was lost in a static-fire anomaly that damaged LC-36 — now rebuilding under a hybrid config',
            'Blue Moon MK1 "Endurance" finished NASA vacuum-chamber testing, awaiting its lunar debut',
            "Its BE-4 methalox engines also power ULA's Vulcan Centaur",
        ],
        desc: 'Gradatim Ferociter. New Glenn heavy-lift, sea-landing boosters and the Blue Moon lunar lander program.',
    },
    nasa: {
        name: 'NASA',
        ceo: 'Jared Isaacman',
        color: '#fc3d21',
        icon: '🛸',
        region: 'us',
        hq: 'Washington, D.C.',
        founded: '1958',
        vehicle: 'SLS Block 1',
        program: 'Artemis lunar campaign + Deep Space Network',
        milestone:
            'Oct 23, 2026: Administrator Jared Isaacman set Artemis III as a crewed Earth-orbit lander test in mid-2027, with Moon landings on Artemis IV and V in 2028.',
        facts: [
            'Artemis II was the first crewed lunar flyby since Apollo 17 in 1972',
            'Apr 10, 2026: the Artemis II crew (Wiseman, Glover, Koch, Hansen) splashed down after 10 days around the Moon',
            'Artemis III targets a mid-2027 crewed lander test in Earth orbit; Moon landings follow on Artemis IV and V in 2028',
            'SLS is the most powerful operational rocket NASA has ever flown at 8.8M lbf liftoff thrust',
            'The Deep Space Network relays data for every interplanetary probe currently flying',
        ],
        desc: "America's space agency. Fresh off Artemis II's crewed Moon flyby, relaying deep-space data for the whole industry.",
    },
    cnsa: {
        name: 'CNSA',
        ceo: 'Shan Zhongde',
        color: '#de2910',
        icon: '🇨🇳',
        region: 'cn',
        hq: 'Beijing',
        founded: '1993',
        vehicle: 'Long March 10',
        program: 'Crewed Moon landing before 2030 + Tiangong station',
        milestone:
            "Nov 25, 2026: Shenzhou-24 launched from Jiuquan to Tiangong carrying Pakistan's Muhammad Zeeshan Ali — the first foreign astronaut to fly in China's crewed programme — alongside Tang Hongbo and Wu Yi.",
        facts: [
            'May 24, 2026: Shenzhou-23 crew launched to Tiangong on a year-long expedition',
            'Long March 10 is the tri-core Moon rocket for the pre-2030 crewed lunar landing',
            'Mengzhou capsule + Lanyue lander passed integrated tests in early 2026',
            'Jul 10, 2026: the reusable Long March 10B debuted — its first stage caught in a net on a sea platform, a world first',
        ],
        desc: 'China National Space Administration. Racing toward a pre-2030 crewed Moon landing with Long March 10 and Mengzhou.',
    },
    esa: {
        name: 'ESA',
        ceo: 'Josef Aschbacher',
        color: '#003399',
        icon: '🇪🇺',
        region: 'eu',
        hq: 'Paris, France',
        founded: '1975',
        vehicle: 'Ariane 64',
        program: 'Sovereign European launch + Copernicus Earth AI',
        milestone:
            'Nov 24, 2026: Ariane 6 flew its tenth mission, placing 36 Amazon Leo satellites in orbit — its fourth Leo batch, 136 satellites in all; MetOp-SG-B1 is next, on Dec 17.',
        facts: [
            'Four Amazon Leo batches flown in 2026 (Feb 12, Apr 30, Jun 17, Nov 24) — 136 satellites in all',
            'Six Ariane 6 launches now expected in 2026 from Kourou, French Guiana',
            'Jun 17, 2026: upgraded P160C boosters debuted on Ariane 64, lifting 36 Leo sats',
            "23 member states fund Europe's independent access to space",
        ],
        desc: "European Space Agency. Ariane 64 is Europe's heavy-lift workhorse, now hauling mega-constellation batches from Kourou.",
    },
    ula: {
        name: 'ULA',
        ceo: 'Mark Peller',
        color: '#1a1a2e',
        icon: '⚡',
        region: 'us',
        hq: 'Centennial, Colorado',
        founded: '2006',
        vehicle: 'Vulcan Centaur',
        program: 'National-security heavy lift (USSF)',
        milestone:
            "Nov 15, 2026: Vulcan's return to flight failed — low first-stage thrust left 40 Amazon Leo satellites short of orbit, the first launch failure in ULA's 20-year history. An FAA-overseen investigation is under way.",
        facts: [
            'Jul 2, 2026: last Atlas V satellite launch (29 Amazon Leo) — the 6 remaining Atlas Vs are all for Starliner',
            'Vulcan is powered by two Blue Origin BE-4 methalox engines',
            'A Feb 2026 solid-booster nozzle failure grounded Vulcan for nine months; its Nov 15, 2026 return flight failed to reach orbit',
            'Flew Atlas, Delta and Vulcan for 20 years before its first launch failure, on Nov 15, 2026',
        ],
        desc: 'United Launch Alliance. Vulcan Centaur was built to haul national-security payloads direct to GEO — and is grounded after its first failure, in Nov 2026.',
    },
    rocketlab: {
        name: 'Rocket Lab',
        ceo: 'Peter Beck',
        color: '#00b4d8',
        icon: '🌙',
        region: 'us',
        hq: 'Long Beach, California',
        founded: '2006',
        vehicle: 'Electron / Neutron',
        program: 'Dedicated smallsat launch + Neutron reusable medium-lift',
        milestone:
            "Nov 14, 2026: Electron flew its 100th launch, lofting an Earth-observation satellite for Japan's iQPS from New Zealand; Neutron's debut remains no earlier than 2027.",
        facts: [
            "Electron: 100 launches as of Nov 14, 2026 — the world's most active small launcher",
            'Neutron debut slipped again, to 2027, over voids in its carbon-fibre propellant domes',
            'Archimedes methalox engines power the reusable Neutron first stage',
            'Also builds spacecraft: ESCAPADE Mars probes, Photon, solar arrays',
        ],
        desc: 'The smallsat specialist. Electron flies constantly from New Zealand & Virginia while reusable Neutron preps its debut.',
    },
    isro: {
        name: 'ISRO',
        ceo: 'V. Narayanan',
        color: '#ff6b00',
        icon: '🇮🇳',
        region: 'in',
        hq: 'Bengaluru, India',
        founded: '1969',
        vehicle: 'LVM3',
        program: 'Gaganyaan human spaceflight',
        milestone:
            "Nov 24, 2026: Chairman V. Narayanan denied reports that the uncrewed Gaganyaan-1 flight with Vyommitra had slipped to 2027, saying the rocket is ready and the mission is 'in the final phase' — but gave no launch date.",
        facts: [
            '8,000+ ground tests completed for Gaganyaan by early 2026',
            'Apr 10, 2026: crew module aced an air-drop test over the Bay of Bengal',
            'Vyommitra, a humanoid robot, flies before the first crew does',
            'Chandrayaan-3 made India the first nation to land at the lunar south pole',
            'Famous for frugal engineering — Mars orbit was reached on a $74M budget',
        ],
        desc: 'Indian Space Research Organisation. Gaganyaan will make India the 4th nation to launch humans on its own rocket.',
    },
    jaxa: {
        name: 'JAXA',
        ceo: 'Hiroshi Yamakawa',
        color: '#00479d',
        icon: '🇯🇵',
        region: 'jp',
        hq: 'Tokyo, Japan',
        founded: '2003',
        vehicle: 'H3-24L',
        program: 'H3 cadence ramp + lunar precision landing',
        milestone:
            "Oct 20, 2026: an H3 launched MMX, Japan's Phobos sample-return probe, from Tanegashima — due at Mars in Sept 2027, with samples home in 2031.",
        facts: [
            'SLIM made Japan the 5th country to soft-land on the Moon — within 100 m of target',
            'Nov 2026: JAXA announced it will hand H3 launch operations over to Mitsubishi Heavy Industries',
            'HTV-X is the new ISS cargo ship, evolved from Kounotori',
            'A JAXA astronaut is slated to be the first non-American on the lunar surface',
        ],
        desc: 'Japan Aerospace Exploration Agency. Precision landers, the H3 heavy-lifter and quantum-comm satellite research.',
    },
    roscosmos: {
        name: 'Roscosmos',
        ceo: 'Dmitry Bakanov',
        color: '#cc0000',
        icon: '☭',
        region: 'eu',
        hq: 'Moscow, Russia',
        founded: '1992',
        vehicle: 'Soyuz-2.1a',
        program: 'ISS Russian segment + Angara ramp-up',
        milestone:
            "Jul 14, 2026: Soyuz MS-29 launched Pyotr Dubrov, Anna Kikina and NASA's Anil Menon from Baikonur to the ISS — extending Soyuz's unbroken crew-rotation run.",
        facts: [
            'Soyuz has flown crews since 1967 — 150+ crewed missions',
            "Baikonur Cosmodrome is the world's oldest spaceport (Sputnik, Gagarin)",
            'Angara A5 is the successor heavy-lifter, launching from Vostochny',
            'Plans its own ROS orbital station after the ISS era ends',
        ],
        desc: "Russia's space agency. Soyuz — the longest-serving crew vehicle ever — still rotates cosmonauts to the ISS.",
    },
    northrop_grumman: {
        name: 'Northrop Grumman',
        ceo: 'Kathy Warden',
        color: '#003d7a',
        icon: '⚙️',
        region: 'us',
        hq: 'Falls Church, Virginia',
        founded: '1994',
        vehicle: 'Antares 330',
        program: 'ISS cargo + in-orbit satellite servicing',
        milestone:
            'Nov 29, 2026: a Cygnus XL named for astronaut Jim Lovell launched on NG-25 with 11,000 lb of ISS cargo — on a SpaceX Falcon 9 from Cape Canaveral, while Antares 330 and its Firefly-built first stage are still in development.',
        facts: [
            'Cygnus freighters have delivered 60+ tons of cargo to the ISS',
            'Its MEV servicing vehicles were the first to dock with and extend live GEO satellites',
            'Builds the SLS solid rocket boosters and the James Webb telescope structure',
            'Antares 330 first stage is co-developed with Firefly Aerospace',
        ],
        desc: 'Defense & space prime. Cygnus ISS freighters, satellite-servicing tugs and the boosters that power SLS.',
    },
    firefly: {
        name: 'Firefly Aerospace',
        ceo: 'Jason Kim',
        color: '#f97316',
        icon: '🦋',
        region: 'us',
        hq: 'Cedar Park, Texas',
        founded: '2017',
        vehicle: 'Firefly Alpha',
        program: 'Blue Ghost lunar landers + responsive launch',
        milestone:
            "Blue Ghost Mission 2 now launches no earlier than 2027 — a far-side landing near Nassau crater, stacked on Firefly's Elytra Dark transfer vehicle.",
        facts: [
            'Mar 2025: Blue Ghost 1 made the first fully-successful commercial Moon landing',
            "Mission 2 carries ESA's Lunar Pathfinder comms satellite to lunar orbit",
            'Set the record for fastest responsive launch: 24-hr notice to orbit (VICTUS NOX)',
            'Also co-builds the Antares 330 first stage and the Eclipse launcher with Northrop',
        ],
        desc: 'Texas launch & lunar startup. First company to stick a fully successful commercial Moon landing, now aiming for the far side.',
    },
    landspace: {
        name: 'LandSpace',
        ceo: 'Zhang Changwu',
        color: '#7f1d1d',
        icon: '🐉',
        region: 'cn',
        hq: 'Beijing',
        founded: '2015',
        vehicle: 'Zhuque-3',
        program: 'Reusable stainless methalox launch',
        milestone:
            'Aug 2026: Zhuque-3 Flight 2 stuck its booster landing about 8 minutes after liftoff — the first by a Chinese commercial company — though a fire broke out in the aft section afterward.',
        facts: [
            "Zhuque-2 was the world's first methalox rocket to reach orbit (July 2023)",
            'Zhuque-3: stainless-steel, Falcon-9-class, designed for 20 reuses',
            'Named for the Vermilion Bird (朱雀) of Chinese constellations',
            'Dec 3, 2025: the debut reached orbit, but the booster crashed 17 s before touchdown',
        ],
        desc: "China's commercial methalox pioneer. Stainless-steel Zhuque-3 made China's first commercial orbital-booster landing in Aug 2026.",
    },
};

const SPACE_BLDS = [
    // Launch pads — each org gets a pad + mission control
    {
        id: 'pad_spacex',
        name: 'Starbase Pad 2',
        w: 180,
        fl: 1,
        org: 'spacex',
        type: 'launchpad',
        desc: 'Starship V3 launch mount with Mechazilla catch tower. Starship first reached orbit in Sept 2026 and a ship was first caught back at Starbase in Nov 2026; AI1 data-center sats are slated to follow from 2028.',
    },
    {
        id: 'pad_blue_origin',
        name: 'LC-36',
        w: 160,
        fl: 1,
        org: 'blue_origin',
        type: 'launchpad',
        desc: "Cape Canaveral Launch Complex 36 — New Glenn's home pad, being rebuilt after the May 2026 static-fire anomaly. Booster reflights land downrange on the barge Jacklyn.",
    },
    {
        id: 'pad_nasa',
        name: 'LC-39B',
        w: 180,
        fl: 1,
        org: 'nasa',
        type: 'launchpad',
        desc: 'Kennedy Space Center Pad 39B — the Artemis pad. SLS launched the Artemis II crew around the Moon from here in 2026.',
    },
    {
        id: 'pad_cnsa',
        name: 'Wenchang LC-2',
        w: 160,
        fl: 1,
        org: 'cnsa',
        type: 'launchpad',
        desc: 'Wenchang Spacecraft Launch Site, Hainan. Long March 10 Moon-rocket flights and Tiangong station logistics.',
    },
    {
        id: 'pad_esa',
        name: 'ELA-4',
        w: 140,
        fl: 1,
        org: 'esa',
        type: 'launchpad',
        desc: "Europe's Spaceport, Kourou. Ariane 64 flies with four boosters here, hauling 32–36-satellite Amazon Leo batches to LEO.",
    },
    {
        id: 'pad_ula',
        name: 'SLC-41',
        w: 150,
        fl: 1,
        org: 'ula',
        type: 'launchpad',
        desc: 'Cape Canaveral Space Launch Complex 41. Vulcan Centaur flies national-security missions direct to GEO — grounded again after its Nov 2026 return-to-flight launch failed to reach orbit.',
    },
    {
        id: 'pad_rocketlab',
        name: 'LC-1A',
        w: 120,
        fl: 1,
        org: 'rocketlab',
        type: 'launchpad',
        desc: "Launch Complex 1, Māhia Peninsula, New Zealand — the world's only private orbital launch site. Electron flies here; Neutron now debuts in 2027.",
    },
    {
        id: 'pad_northrop_grumman',
        name: 'MARS Pad-0A',
        w: 140,
        fl: 1,
        org: 'northrop_grumman',
        type: 'launchpad',
        desc: 'Mid-Atlantic Regional Spaceport Pad 0A, Wallops Island. Antares 330, still in development, is being built to launch Cygnus cargo freighters to the ISS.',
    },
    {
        id: 'pad_firefly',
        name: 'SLC-2W',
        w: 120,
        fl: 1,
        org: 'firefly',
        type: 'launchpad',
        desc: "Vandenberg SLC-2 West. Firefly Alpha responsive launches fly from here; Blue Ghost Mission 1 left for the Moon on a SpaceX Falcon 9 from Kennedy's LC-39A.",
    },
    {
        id: 'pad_landspace',
        name: 'JSLC LC-96',
        w: 130,
        fl: 1,
        org: 'landspace',
        type: 'launchpad',
        desc: 'Jiuquan Satellite Launch Centre, Gobi Desert. Stainless-steel Zhuque-3 launches and landing-recovery attempts.',
    },
    {
        id: 'pad_isro',
        name: 'SDSC SLP',
        w: 140,
        fl: 1,
        org: 'isro',
        type: 'launchpad',
        desc: 'Satish Dhawan Space Centre Second Launch Pad, Sriharikota. LVM3 and the human-rated Gaganyaan stack fly from here.',
    },
    {
        id: 'pad_jaxa',
        name: 'Tanegashima LP-2',
        w: 140,
        fl: 1,
        org: 'jaxa',
        type: 'launchpad',
        desc: "Tanegashima Space Center — often called the world's most beautiful launch site. H3 heavy-lift, operated with Mitsubishi Heavy Industries.",
    },
    {
        id: 'pad_roscosmos',
        name: 'Baikonur LC-31/6',
        w: 150,
        fl: 1,
        org: 'roscosmos',
        type: 'launchpad',
        desc: "Baikonur Cosmodrome Site 31, Kazakhstan. Soyuz crew rotations to the ISS — flying from the world's oldest spaceport.",
    },

    // Shared infrastructure
    {
        id: 'mission_control',
        name: 'Deep Space Network',
        w: 200,
        fl: 3,
        org: null,
        type: 'mission_control',
        desc: "Modeled on NASA's DSN — three 70 m dish complexes in Goldstone, Madrid and Canberra keep contact with every probe beyond Earth orbit.",
    },
    {
        id: 'space_assembly',
        name: 'Vehicle Assembly',
        w: 220,
        fl: 4,
        org: null,
        type: 'assembly',
        desc: "Homage to KSC's Vehicle Assembly Building — the largest single-story building on Earth, so big it has its own weather. Rockets are stacked and mated to payloads here.",
    },
    {
        id: 'tracking_station',
        name: 'Orbital Tracking',
        w: 160,
        fl: 2,
        org: null,
        type: 'tracking',
        desc: 'Space-domain awareness station. Tracks 12,000+ active satellites — including the growing orbital data-center fleets — and issues conjunction warnings.',
    },
];

// Separation forest between space zone and residential
const SPACE_FOREST = {
    id: 'forest_space',
    name: 'Frontier Pines',
    w: 350,
    fl: 1,
    emoji: '🌲',
    lab: null,
    desc: 'A rugged treeline marking the boundary between the space frontier and the city.',
};

const SpaceData = {
    launches: [],
    nextFetchTick: 0,

    init() {
        // Inject space buildings into BLDS if not already present
        if (!BLDS.find((b) => b.id === 'pad_spacex')) {
            SPACE_BLDS.forEach((sb) => {
                const bld = { ...sb, x: 0 }; // x will be set by recalculateZoning
                BLDS.push(bld);
                G.bldById[bld.id] = bld;
            });
        }

        // Inject separation forest
        if (!BLDS.find((b) => b.id === 'forest_space')) {
            const f = { ...SPACE_FOREST, x: 0 };
            BLDS.push(f);
            G.bldById[f.id] = f;
        }
    },

    async fetchLaunches(force) {
        // Cache in localStorage to avoid 429 rate limits (15-min TTL)
        const CACHE_KEY = 'sc_launches',
            TTL = 15 * 60 * 1000;
        if (!force) {
            try {
                const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
                if (cached && Date.now() - cached.ts < TTL) {
                    this.launches = cached.data;
                    return;
                }
            } catch (_) {}
        }
        try {
            // mode=list strips launch_service_provider — we need normal/detailed mode
            // to extract the provider name for pad matching.
            const r = await fetch('https://ll.thespacedevs.com/2.2.0/launch/upcoming/?limit=20', {
                signal: AbortSignal.timeout(10000),
            });
            if (!r.ok) {
                if (r.status === 429) {
                    console.warn('[Space API] Rate limited (429). Using cached data if available.');
                    return;
                }
                return;
            }
            const d = await r.json();
            if (d.results) {
                this.launches = d.results.map((l) => ({
                    id: l.id,
                    name: l.name,
                    net: l.net, // NET = No Earlier Than (ISO date)
                    status: l.status?.abbrev || 'TBD',
                    provider: l.launch_service_provider?.name || 'Unknown',
                    rocket: l.rocket?.configuration?.name || 'Unknown',
                    pad: l.pad?.name || 'Unknown',
                    mission: l.mission?.name || null,
                    image: l.image || null,
                }));
                try {
                    localStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), data: this.launches }));
                } catch (_) {}
                if (typeof UI !== 'undefined') {
                    UI.addToast(`🚀 ${this.launches.length} upcoming launches tracked`);
                }
            }
        } catch (e) {
            console.warn('[Space API] Failed to fetch launches:', e.message);
        }
    },

    getNextLaunch() {
        if (!this.launches.length) return null;
        const now = new Date();
        return this.launches.find((l) => new Date(l.net) > now) || this.launches[0];
    },

    getCountdown(launch) {
        if (!launch || !launch.net) return null;
        const diff = new Date(launch.net) - new Date();
        if (diff < 0) return 'LAUNCHED';
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        if (d > 0) return `T-${d}d ${h}h ${m}m`;
        if (h > 0) return `T-${h}h ${m}m ${s}s`;
        return `T-${m}m ${s}s`;
    },

    getOrgForProvider(providerName) {
        const n = providerName.toLowerCase();
        // Specific commercial providers first (more specific than country-level fallthroughs).
        if (n.includes('spacex')) return 'spacex';
        if (n.includes('blue origin')) return 'blue_origin';
        if (n.includes('rocket lab')) return 'rocketlab';
        if (n.includes('northrop grumman')) return 'northrop_grumman';
        if (n.includes('firefly')) return 'firefly';
        if (n.includes('landspace')) return 'landspace';
        if (n.includes('ula') || n.includes('united launch')) return 'ula';
        // National agencies and their commercial operators.
        if (n.includes('nasa')) return 'nasa';
        if (n.includes('isro') || n.includes('indian space')) return 'isro';
        if (n.includes('jaxa') || n.includes('mitsubishi')) return 'jaxa';
        if (n.includes('roscosmos') || n.includes('russian federal')) return 'roscosmos';
        // European cluster — Arianespace, Avio (Vega), Isar, Rocket Factory Augsburg etc.
        if (
            n.includes('arianespace') ||
            n.includes('esa') ||
            n.includes('european space') ||
            n.includes('avio') ||
            n.includes('isar') ||
            n.includes('rocket factory')
        )
            return 'esa';
        // Chinese state + commercial — CASC, Galactic Energy, ExPace, Deep Blue, iSpace, Orienspace.
        if (
            n.includes('casc') ||
            n.includes('china') ||
            n.includes('galactic energy') ||
            n.includes('expace') ||
            n.includes('deep blue') ||
            n.includes('ispace') ||
            n.includes('orienspace')
        )
            return 'cnsa';
        return null;
    },
};
