// Every piece of text the game shows, in one place for editing. Code
// elsewhere looks things up here; nothing on screen is written anywhere else.
//
// The font is upper case only, with letters, digits and . , - ' " : ! ?
// (no brackets or slashes). Inside a "..." string a double quote is \". A
// blank line, \n\n, splits paragraphs on a story page. Story pages wrap at
// 52 letters a line; the help screen at 58.
//
// Entries written as `(name) => \`...${name}...\`` are filled in by the game
// (a character's name, a count). Keep the ${...} parts; change the words round them.
//
// Where a line comes from the campaign it says so in the code that uses it,
// or in docs/. The wording here is invented for the game unless noted.

// ---- keys -------------------------------------------------------------------

// What the game calls each button when it tells the player to press one: the
// keyboard key. The touch buttons carry the same labels (PAGE, below), so the
// one name does for both. Attack is also Shift or the mouse button, jump is
// also Space or up, the ability is also E or the right mouse button, and the
// menu is also Tab; only the help screen lists those.
export const KEY = { attack: 'X', jump: 'Z', ability: 'C', menu: 'ENTER' };
const { attack: X, jump: Z, ability: C, menu: ENTER } = KEY;

// ---- names ------------------------------------------------------------------

// The party, by character id.
export const NAMES = {
  jasper: 'JASPER',
  michael: 'MICHAEL',
  atlas: 'ATLAS',
  thomas: 'THOMAS',
  malloc: 'MALLOC',
  judas: 'JUDAS',
  burke: 'BURKE',
  alan: 'ALAN',
};

// Places, by area id: the label on the map, and the banner when an area is cleared.
export const PLACES = {
  village: 'THE VILLAGE',
  regan: 'REGAN CAMP',
  saigon: 'SAIGON',
  subway: 'SAIGON METRO',
  ruins: 'RUINS',
  road: 'THE ROAD NORTH',
  cisguard: 'CISGUARD',
  ambush: 'AMBUSH',
  concourse: 'MOLUNIS CONCOURSE', // on Molunis, the far side of the gate
  lab: 'LABORATORY',          // on Molunis: optional, with Burke in it
  barracks: 'BARRACKS',       // on Molunis, north of the concourse: optional, crystal at the end
  greenhouse: 'GREENHOUSE',   // on Molunis, the one dome still whole: optional, Atlas's sword
  spaceport: 'MOLUNIS SPACEPORT', // on Molunis, in the south-east corner
  raid: 'RAIDING PARTY',      // a buggy caught on the Molunis map
  standoff: 'THE RED ROBES',  // the street where the Epsilon catch the party, after the time skip
  burningRuins: 'BURNING RUINS', // on the passage to the encampment
  camp: 'ENCAMPMENT',         // the Epsilon's, at the end of the passage
  // Inside the encampment (its own map: camp.js).
  campWayOut: 'THE WAY OUT',  // the gap in the field the party came in by
  markedTent: 'BANNERED TENT',  // the armoury, the infirmary and the jail, on the map: what is inside is not said until the party goes in
  armoury: 'ARMOURY',
  infirmary: 'INFIRMARY',
  jail: 'JAIL',
  command: 'COMMAND POST',
  mlab: 'BURIED HATCH',       // in the deep Sodam: the lab Malloc woke in; optional, and only he can open it
  port: 'PORT OF SODAM',   // in the Sodam, south of the city, after Gan
  tower: 'TRAFFIC CONTROL TOWER',         // the communications tower at the port: climbed inside
  roof: 'TOWER ROOF',           // the top of the tower, where Walter waits
  worm: 'SANDWORM',       // swallowed in the deep Sodam
  portRaid: 'INTERCEPTORS',      // a Returner grav bike caught the Orion at the port
  launch: 'LAUNCH TOWER',     // the fight across the pad to the foot of a launch tower
  approach: 'THE LAST SHIP',  // the fight across the pad to the foot of the last ship
  shipInside: 'THE SHIP',     // inside it, to the bridge
  deck: 'THE BRIDGE',         // the same ship's bridge, on the way up to Soltaris
  dockA: 'DOCK A',            // Soltaris: the airlock where the first party goes in
  dockB: 'DOCK B',            // and the second; the ship stays docked there: the hub
  switch: 'SWITCH',           // inside Soltaris: each opens a door in the other half
  passage: 'PASSAGE',         // a way under the floor there, that has to be fought through
  locker: 'LOCKER',           // crystal, once
  entryA: 'OVERRIDE A',       // the two overrides, either side of the crystal chamber
  entryB: 'OVERRIDE B',
  outer: 'THE CRYSTAL CHAMBER', // inside it, where the parties come together: the last hub
  core: 'THE INNER CHAMBER',  // Genesis
  spotted: 'THE LIGHT FINDS YOU', // caught in a searchlight there
  campAmbush: 'FOOT PATROL',  // a patrol caught the party inside the encampment
};

// Enemies whose health is shown along the bottom of the screen in a fight, by kind.
export const BOSSES = {
  gan: 'GAN',
  walter: 'WALTER',
  free: 'FREE',            // at the end of the buried lab
  membrane: 'MEMBRANE',    // three of them, one in front of each knot in the sandworm
  beam: 'SUPPORT BEAM',    // two hold up each launch tower at the port
  core: 'GENESIS',
};

// ---- the story ----------------------------------------------------------------

// Each beat of the story, by the id it has in story.js. `title` heads its
// pages; `goal` is the objective shown on the map; `reminder` is what Ryman
// says if the party visits him before the objective is done.
export const BEATS = {
  intro: {
    title: "THE BOOK OF TOLOWAY",
    pages: [
      "THROME. A THOUSAND YEARS AGO A CALAMITY CAST THE WORLD INTO PERPETUAL DARKNESS, WITH ONLY THE NIGHTSTAR IN THE SKY AS A DIM REMINDER OF WHAT WAS.\n\nSCATTERED TRIBES SCAVAGE AND LIVE BY STARLIGHT, AND THE FEW REMAINING GIFTS FROM ANTIQUITY ARE CHERISHED AND CALLED MAGIC.",
      "THE TOLOWAY TRIBE WANDERS IN A CONVOY OF MAGIC VEHICLES CALLED THE VILLAGE.\n\nTHEIR ELDERS CONSULT A TORN AND TATTERED TEXT, THE BOOK OF TOLOWAY, TO GUIDE THEIR JOURNEY THROUGH THIS UNPREDICTABLE WORLD. THE BOOK ALSO WRITES ABOUT THE FORGE, WHICH WILL PROVIDE A LIFE OF PLENTY FOR ALL, AND THE TOLOWAYS SEARCH FOR CLUES AS TO ITS WHEREABOUTS.",
      "IN THE SODAM DESERT THE VILLAGE HAS FOUND A TRIBE WILLING TO TRADE: THE REGANS. A TRADING PARTY, LED BY JASPER TOLOWAY, RIDES OUT TO THEIR CAMP IN A SMALL, OLD TRANSPORT.",
      "DURING THE TRADE, RIDERS FROM A NOTORIOUSLY SAVAGE TRIBE KNOWN AS THE PROTOMAC SUDDENLY SKIM THE CAMP.\n\nSOMEHOW, THEY KNOW JASPER'S FACE. IT SEEMS THEY HAVE BEEN HUNTING THE TOLOWAYS, AND NOW THEY HAVE FOUND THEM.",
    ],
    goal: "DRIVE THE PROTOMAC FROM THE CAMP",
    reminder: "THE REGANS ARE UNDER ATTACK AND NEED OUR HELP.",
  },
  pages: {
    title: "AN OLD REGAN WOMAN",
    pages: [
      "YOU. TOLOWAY. TAKE THESE BEFORE THE RIDERS COME BACK.\n\nPAGES OF A BOOK, TRADED FROM A MAN IN RED. HE SAID THE TOLOWAYS WOULD PAY HANDSOMELY FOR THEM. ODD MAN, ALWAYS SMILING...",
      "TAKE THEM TO YOUR TRIBE. IF THEY HELP YOU AGAINST THE PROTOMAC, THAT IS PAYMENT ENOUGH FOR US.",
    ],
    goal: "TAKE THE PAGES TO RYMAN",
  },
  toSaigon: {
    title: "ELDER RYMAN",
    pages: [
      "RYMAN LISTENS TO YOUR RECOUNTING OF THE EVENTS IN THE CAMP, HIS EXPRESSION DROPPING AT EACH TURN.\n\n'A SHAME ABOUT THE REGAN, ANOTHER TRIBE LOST TO PROTOMAC FOOLISHNESS...'\n\n",
      "HOWEVER, THESE PAGES ARE FROM THE BOOK OF TOLOWAY, WE THOUGHT THEM LOST.\n\nTHEY MAKE FREQUENT MENTION OF A CITY TO THE EAST: SAIGON, BUT SAY LITTLE OF WHAT IS THERE.",
      "THE PROTOMAC HAVE CHASED US ACROSS THE SODAM. BUT IT MAY BE THAT SAIGON IS WHAT THEY ARE REALLY AFTER.\n\nGO AND SEE. YOU MAY WANT TO EXPLORE THIS RUINED CITY FURTHER, I'VE MARKED SOME PROMISING AREAS ON YOUR MAP. THIS DISTANT PART OF THE WORLD STILL HAS THE POTENTIAL FOR VALUABLE FINDS.",
      "OH, AND KEEP THE OLD TRANSPORT, YOU'LL NEED IT. ALAN TELLS ME IT HAS STARTED... TALKING.\n\nIT CALLS ITSELF THE ORION. I HOPE IT, OR PERHAPS HE, PROVES A HELPFUL ALLY.",
    ],
    goal: "EXPLORE SAIGON",
    reminder: "SAIGON LIES TO THE EAST. FIND OUT WHAT THE PROTOMAC WANT WITH IT.\n\nAND COME BACK. ALL OF YOU.",
  },
  saigon: {
    title: "SAIGON",
    pages: [
      "DEEP IN THE SUBWAY, THE KLEIN TRIBE HAVE BEEN FORCED TO TAKE REFUGE, NEARLY WIPED OUT.\n\nTHEY BEG THE PARTY FOR SAFE PASSAGE, AND SO BOTH GROUPS MAKE THEIR WAY BACK UP TO THE SURFACE.",
      "HOWEVER, THE PROTOMAC HAVE REGROUPED OUTSIDE WITH A FORCE TOO LARGE TO OVERCOME.\n\nTHEIR LEADER, SARI ZAI, CLAIMS THE KLEIN HAVE DESECRATED THIS SACRED SITE WITH THEIR PRESENCE.",
      "SHE GESTURES TO A CUBE OF GLASS STANDING IN THE HEART OF THE CITY, CONTAINING A MASSIVE DOOR, SEEMINGLY TO NOWHERE. SHE CLAIMS IT IN THE NAME OF THE PROTOMAC AS A HOLY SITE.\n\nHOWEVER, SHE IS WILLING TO OVERLOOK THE INDISCRETION OF THE KLEIN IN EXCHANGE FOR ANOTHER SUCH ARTIFACT...",
      "SHE DESCRIBES A SMALL PAPER TOKEN, WHICH SHE CALLS A TICKET, AND SAYS THE KLEIN MAY GO FREE IN EXCHANGE FOR IT.\n\nTHE PARTY AGREES TO TAKE THE REQUEST BACK TO THE ELDERS THAT SAFEGUARD IT."
    ],
    goal: "REPORT TO RYMAN AT THE VILLAGE",
  },
  toCisguard: {
    title: "ELDER RYMAN",
    pages: [
      "THE PARTY DESCRIBES THE EVENTS IN SAIGON, AND RYMAN LISTENS INTENTLY.\n\nAFTERWARD, THE ELDERS CONSULT THE BOOK OF TOLOWAY IN PRIVATE, AND SOON RYMAN RETURNS, LOOKING UNCERTAIN.",
      "'WE BELIEVE THE CUBE HOLDS A JAUNT GATE, AND THE TICKET WOULD OPEN IT.\n\nTHE ELDERS HAVE KEPT THAT TICKET FOR GENERATIONS WITHOUT KNOWING WHEN IT MIGHT PROVE USEFUL.",
      "BUT A GATE GOES SOMEWHERE, AND THE TICKET HOLDS NO CLUES.\n\nUNTIL WE KNOW WHERE, IT IS TOO DANGEROUS TO TURN OVER TO THE PROTOMAC. NOT EVEN FOR THE LIVES OF THE KLEIN.",
      "THE SCAPERS WILL KNOW. THEY DREAM IN A HIGHER PLACE, AND REMEMBER WHAT THE REST OF US HAVE FORGOTTEN.\n\nTHE BOOK NAMES THEIR FORTRESS: CISGUARD, FAR TO THE NORTH. GO AND ASK THEM.",
      "THE LAND BETWEEN IS ALIGHT IN PERPETUAL FLAME, A \"GIFT\" FROM THE ANCIENTS.\n\nREST UP A BIT FIRST, AND PROCEED CAREFULLY.'",
    ],
    goal: "ASK THE SCAPERS AT CISGUARD",
    reminder: "CISGUARD LIES FAR TO THE NORTH, PAST THE BURNING LAND. CROSS IT SLOWLY.\n\nTHE SCAPERS WILL NOT WELCOME YOU, BUT YOU MUST OBTAIN THE KNOWLEDGE AT ANY COST.",
  },
  cisguard: {
    title: "CISGUARD",
    pages: [
      "THE SCAPERS LIE DREAMING IN THEIR PODS WHILE SILVER MACHINES GUARD THE WALLS.\n\nINSIDE, JASPER REMEMBERS THE PLACE. HANS TOLOWAY CAME HERE ONCE, AND JASPER CARRIES HIS MEMORIES.",
      "THEY ANSWER THE SINGLE QUESTION THE PARTY CAME TO ASK.\n\nTHE TICKET WORKS ON ANY GATE. HOWEVER, THE SAIGON GATE LEADS TO ONE PLACE ONLY: MOLUNIS, A LOST CITY SO DISTANT, EVEN THE SCAPERS CANNOT REACH IT WITH THEIR THOUGHTS.",
      "THE SCAPERS HAVE BROUGHT THE ORION TO THE FACILITY.\n\nTHE VILLAGE IS AT THE NEXT RENDEZVOUS, BACK ACROSS THE BURNING LAND. RYMAN MUST HEAR THIS.",
    ],
    goal: "REPORT TO RYMAN AT THE VILLAGE",
  },
  toMolunis: {
    title: "ELDER RYMAN",
    pages: [
      "'MOLUNIS!' RYMAN SUDDENLY ROCKS FORWARD IN AN UNCHARACTERISTIC BURST OF ENERGY DURING YOUR DEBRIEF. 'THE BOOK SPEAKS OF IT.\n\nA MARVEL EVEN IN THE TIME OF THE ANCIENTS, A PLACE THAT DREW THE BEST AND BRIGHTEST TO PROJECTS AND WORKS BEYOND IMAGINATION. NOW, IT IS... OR WAS, UNREACHABLE, SO LITTLE IS KNOWN ABOUT ITS PRESENT STATE. I MUST CONFER WITH THE OTHERS.'",
      "LATER, RYMAN RETURNS. 'THE ELDERS HAVE ARGUED IT THROUGH. JENKINS SAYS IT IS NOT WORTH THE RISK. FARRADAY DOES NOT TRUST THE GATES. YEOMAN WOULD SETTLE THE FAR SIDE.\n\nBUT IT IS NONETHELESS DECIDED...",
      "THE PROTOMAC WILL HAVE THEIR TICKET, SO THE KLEIN MAY GO FREE.\n\nBUT YOU WILL SEE THE FAR SIDE OF THAT GATE BEFORE THEY DO.",
      "I DO NOT WISH TO SAY MORE, FOR FEAR IT MAY NOT COME TO PASS, BUT FOR NOW...\n\nTAKE THIS WITH YOU: A VIAL OF SCHEMATIC CRYSTAL, AS OLD AS THE BOOK. KEEP IT SAFE.",
      "THOMAS ZACKARY WILL ACCOMPANY YOU, HIS EXPERTISE MAY COME IN HANDY, AND HE CAN OPERATE THE GATE ON THE FAR SIDE.'",
      "BEHIND RYMAN, THOMAS CLEARS HIS THROAT.\n\n'MAY BE ABLE TO OPERATE IT. MAINLY I WANT TO BE FIRST TO SEE WHAT'S OVER THERE.'",
    ],
    goal: "TAKE THE GATE IN SAIGON",
    reminder: "THE GATE IS WAITING IN SAIGON. TAKE THE TICKET AND GO THROUGH IT.",
  },
  // Arriving on Molunis for the first time, and dropped straight into the
  // hall. The concourse, the window, the flashing sky and the greeting
  // (quoted from the chapter 3 notes) are from the campaign, and so are the
  // drones coming out of the Forge.
  molunis: {
    title: "MOLUNIS",
    pages: [
      "AS YOU RETURN TO THE GATE, YOU SEE PROTOMAC FORTIFICATIONS SET UP THROUGHOUT THE AREA. SARI ZAI AND THE OTHER PROTOMAC ARE PRAYING OUTSIDE THE CUBE. THEY RISE AT THE APPROACH OF YOUR GROUP.",
      "'AS DISCUSSED WITH YOUR ELDERS, THE TOLOWAYS WILL GIVE US THE TICKET, BUT YOU WILL BE THE FIRST THROUGH. THE KLEIN HAVE ALREADY BEEN SET FREE AND HAVE SCURRIED OFF INTO THE WASTES.\n\nIF YOU DO NOT RETURN WITHIN 24 HOURS, YOUR VILLAGE WILL BURN AND NOONE WILL BE SPARED.",
      "SARI ZAI TAKES THE TICKET, AND PRESENTS IT TO THE CUBE WITH WHAT YOU CAN ONLY ASSUME IS A SACRED GESTURE. THE GLASS PARTS SEAMLESSLY, AND THE AIR INSIDE THE GATE BEGINS TO SHIMMER.",
      "AS THE PARTY GATHERS TOGETHER, THE AIR RIPPLES AS IF SOMETHING HAS JUST MOVED THROUGH.\n\nEVERYBODY EXCHANGES NERVOUS GLANCES.",
      "STEPPING THROUGH, THE PARTY FINDS THEMSELVES IN A LONG, OPEN ROOM OF WHITE STONE AND GLASS.\n\nBEYOND THE GLASS LIES A VAST RED LAND, EMPTY OF LIFE, UNDER A CLOUDED SKY THAT FLASHES WITHOUT END.",
      "A VOICE GREETS THEM: 'WELCOME TO THE MOLUNIS SAIGON CONCOURSE. UNAUTHORIZED ACCESS IS RESTRICTED TO DESIGNATED AREAS ONLY. SUPPORT PERSONNEL WILL BE ALONG SHORTLY TO ASSIST YOU.'",
      "NOBODY COMES. BUT SOMETHING ELSE DOES: AN ANGRY, DRONING NOTE FROM THE FAR END OF THE HALL, RAPIDLY INCREASING IN PITCH AND VOLUME.",
    ],
    // One more page while Thomas is alive: `along` if he is in the party, `waits` if not.
    thomas: {
      along: "'THAT,' THOMAS SAYS, FEELING IN HIS COAT FOR MORE SHELLS, 'DOES NOT SOUND LIKE SUPPORT PERSONNEL.'",
      waits: "THOMAS DROPS HIS BAG. 'I'LL HOLD THE GATE, YOU GO AHEAD AND TRY NOT TO GET YOURSELVES KILLED. FAILING THAT, COME BACK AND I'LL SEE IF I CAN PATCH YOU UP.'",
    },
    goal: "EXPLORE THE CONCOURSE",
    reminder: "THE LONG HALL OF THE CONCOURSE AWAITS.",
  },
  // The party reaches the Forge. Its look and the console are from the
  // chapter 3 notes; the man in red stopping the drones with the Forge's
  // crystal is from the session log. The haulers and the Orion are as before.
  forge: {
    title: "THE FORGE",
    pages: [
      "IT FILLS A ROOM TALLER THAN ALL THE REST: A TANGLE OF METAL SCAFFOLDS THAT RISE TWISTING INTO THE AIR, HUNG WITH INSTRUMENTS, ON SUPPORTS THAT GRIP THE FLOOR LIKE ROOTS.\n\nANY TOLOWAY KNOWS THE LEGENDS THROUGH AND THROUGH: AT LONG LAST, THIS IS THE FORGE.",
      "A CONSOLE BESIDE IT ASKS, IN THE VOICE THAT GREETED THEM, FOR AUTHORIZATION AND SCHEMATICS.\n\nTHEN A MAN IN RED ROBES STEPS OUT FROM BEHIND IT, AND THE DRONES IN THE HALL STOP WHERE THEY HANG.",
      "HE HAS NO USE FOR THE FORGE. HE ASKS THE CONSOLE ONE THING: WHERE THE SPACEPORT IS.\n\nFAR TO THE SOUTH-EAST, IT TELLS HIM. HE THANKS IT, AND IS OUT OF THE DOOR AND AWAY ON A HAULER BEFORE ANYONE THINKS TO STOP HIM.",
      "OUTSIDE, LONG GRAV HAULERS WAIT ON PARKING TRACKS. THEY HAVE NO COCKPITS, ONLY MINDS OF THEIR OWN, AND MOST OF THOSE MINDS ARE LONG GONE. ONE TRACK IS EMPTY.\n\nONE HAULER STILL ANSWERS. IT IS SLOW, BUT IT WILL CARRY THEM.",
      "OUT ON THE SAND, MORE DRONES ARE STILL ON THEIR ROUNDS. NOTHING HAS TOLD THEM TO STOP.\n\nTHEY ARE FASTER THAN THE HAULER.",
      "THE ORION STAYS BEHIND IN SAIGON. THE GATE WILL TAKE THE PARTY BACK TO IT WHENEVER THEY RETURN TO THE CONCOURSE.",
    ],
    // Only if he came this far in the party, and somebody else is there to go on.
    thomas: {
      along: "THOMAS HAS NOT TAKEN HIS EYES OFF THE FORGE SINCE THEY CAME IN. HE PUTS DOWN HIS BAG.\n\n'YOU GO AFTER HIM. I'LL STAY WITH THIS, AND MIND THE GATE. IF ANYBODY GETS HURT, COME BACK AND I'LL SEE IF I CAN PATCH YOU UP.'",
    },
    goal: "FOLLOW HIM TO THE SPACEPORT",
    reminder: "THE MAN IN RED WENT TO THE SPACEPORT ON MOLUNIS. FIND OUT WHAT HE WANTS THERE.",
  },
  // The end of the spaceport. The man in red, the beacon and the ships are
  // Doug's brief; what he says is invented. Nobody in the game has a name
  // for the people in the ships yet, so the pages do not use one.
  beacon: {
    title: "THE BEACON",
    pages: [
      "AT THE END OF THE PAD STANDS A MAST, AND AT ITS FOOT THE MAN IN RED, WITH ONE HAND ON A CONSOLE.\n\nHE DOES NOT RUN. HE SMILES, AND THE LAMP AT THE TOP OF THE MAST BEGINS TO TURN.",
      "'THEY LEFT A THOUSAND YEARS AGO, AND THEY HAVE WANTED TO COME HOME EVER SINCE. IT SEEMED RUDE TO KEEP THEM WAITING.'\n\nTHEN HE IS GONE.",
      "THE SKY ANSWERS. LIGHTS, FALLING, AND SLOWING AS THEY FALL: SHIPS.\n\nWHOEVER IS IN THEM WILL WANT THE FORGE AND THE GATE, AND BOTH ARE IN THE CONCOURSE.",
      "THE HAULER IS WHERE THE PARTY LEFT IT. IT IS A LONG WAY BACK.\n\nWHATEVER COMES OUT OF THOSE SHIPS MUST NOT REACH THE CONCOURSE.",
    ],
    goal: "PROTECT THE CONCOURSE",
    reminder: "SHIPS ARE LANDING ON MOLUNIS. NOTHING THAT COMES OUT OF THEM MUST REACH THE CONCOURSE.",
  },
  // The raid is beaten. Invented.
  held: {
    title: "THE CONCOURSE",
    pages: [
      "THE LAST BUGGY BURNS ON THE SAND, AND THE CONCOURSE STILL STANDS.\n\nTHE SHIPS SIT WHERE THEY CAME DOWN, DARK AND SILENT. NOBODY ELSE COMES OUT OF THEM.",
      "THE BEACON IS STILL LIT. THE MAN IN RED CALLED THESE SHIPS, AND THERE WILL BE MORE.",
      "THE OTHERS HAVE TO BE WARNED ABOUT THE SHIPS, AND TOLD THAT THE GATE HAS BEEN FOUND AT LAST.\n\nTHE PARTY MUST GO BACK THROUGH IT TO SAIGON, AND QUICKLY. MOLUNIS IS NO LONGER A PLACE TO STAY.",
    ],
    goal: "TAKE THE GATE BACK TO SAIGON",
    reminder: "SHIPS ARE COMING TO MOLUNIS. TAKE THE GATE BACK TO SAIGON AND WARN THE OTHERS.",
  },
  // Through the gate, and time has gone by: how much is not said here, or
  // anywhere before the Scaper at Cisguard says it (months, not the
  // campaign's fifteen years: Doug, 2026-11-16). The soldiers damaging the
  // gate as the party goes through, the fire, the ash and the cube glowing
  // red are from the chapter 5 notes (docs/plot.md, chapters 5 and 6). The
  // map is in its burning state from here.
  after: {
    title: "SAIGON",
    pages: [
      "AS THE PARTY STEPS INTO THE GATE, SOLDIERS IN BLACK ARMOUR COME OUT OF THE HALL BEHIND THEM, FIRING.\n\nTHE SHOTS MEANT FOR THE PARTY STRIKE THE GATE. ITS LIGHT TEARS, AND THE PARTY IS THROWN THROUGH.",
      "THEY LAND ON THE WHITE PLATFORM IN SAIGON. BEHIND THEM THE GATE IS DARK AND CRACKED.\n\nNOTHING WILL COME THROUGH IT AGAIN, AND NOTHING WILL GO BACK.",
      "THIS IS NOT THE SAIGON THEY LEFT. THE CITY IS BURNING. RED ASH FALLS LIKE RAIN, AND THE WALLS OF THE CUBE GLOW RED.\n\nFLASHFIRES BREAK OUT IN STREETS THAT WERE SAFE. NO BIKES CIRCLE THEM, AND THE RUINS THE PARTY KNEW ARE SHUT OR GONE.",
    ],
    goal: "FIND THE VILLAGE",
    reminder: "SOMETHING HAS HAPPENED TO THE WORLD. FIND THE VILLAGE.",
  },
  // Going into the Village after the time skip. From the chapter 5
  // notes (docs/plot.md, chapter 6): the cradle explosions that forced it
  // down, the Protomac turning on it when nobody came back through the
  // gate, breaching the elders' vehicle (the Exernev) and stealing the Book
  // and many artifacts, and roamers raiding it since. That nobody is left
  // there is Doug's call. The words are a placeholder.
  abandoned: {
    title: "THE VILLAGE",
    pages: [
      "THE VILLAGE IS ON THE GROUND.\n\nITS VEHICLES LIE WHERE THEY CAME DOWN, DARK AND SILENT, WITH RED ASH PILED AGAINST THEIR HULLS.",
      "IT DID NOT LAND. IT FELL.\n\nTHE CRADLES THAT HELD EACH VEHICLE IN THE AIR HAVE BURST, ONE AFTER ANOTHER, AND THE HULLS ARE BROKEN WHERE THEY STRUCK THE GROUND.",
      "IT WAS ATTACKED BEFORE THAT. THE ELDERS' VEHICLE HAS BEEN BREACHED FROM OUTSIDE, AND THE SIDES ARE RIDDLED WITH THE HIGH CALIBUR HOLES OF PROTOMAC ROUNDS.\n\nTHE PLACE WHERE THE BOOK OF TOLOWAY WAS KEPT IS EMPTY. SO ARE THE SHELVES OF OLD MAGIC BESIDE IT.",
      "SOMEBODY MUST KNOW WHAT HAPPENED. THE SCAPERS REMEMBER WHAT EVERYONE ELSE HAS FORGOTTEN, AND THEY DO NOT LEAVE THEIR TANKS.\n\nCISGUARD IS STILL THERE, FAR TO THE NORTH, PAST THE BURNING BELT.",
    ],
    goal: "ASK THE SCAPERS AT CISGUARD",
    reminder: "THE VILLAGE IS ABANDONED. THE SCAPERS AT CISGUARD MAY KNOW WHY.",
  },
  // Out of Cisguard for the second time. The time that has gone by is
  // months (Doug, 2026-11-16; the campaign had fifteen years). A placeholder.
  months: {
    title: "CISGUARD",
    pages: [
      "MONTHS.\n\nTHE PARTY STEPPED INTO THE GATE AND OUT OF IT AGAIN, AND THE WORLD WENT ON WITHOUT THEM FOR MONTHS.",
      "A CHILL RUNS THROUGH THE GROUP AS THEY RECALL THE PROTOMAC WARNING ABOUT THE CONSEQUENCES OF NOT RETURNING THROUGH THE GATE IN TIME.",
      "THOMAS SHOULD HEAR THIS. THE PARTY TURNS THE ORION SOUTH, FOR WHAT IS LEFT OF THE VILLAGE.",
    ],
    goal: "RETURN TO THE VILLAGE",
    reminder: "IT HAS BEEN MONTHS. GO BACK TO THE VILLAGE.",
  },
  // On the way back the Epsilon run the Orion down (overworld.js, the
  // skiff). These pages come when they do, and the fight follows. The
  // Epsilon waiting for the party after the time skip because Walter told
  // them the Toloways might come back, and making an offer first, are from
  // the chapter 5 notes; the offer here (give up the quest and go free) and
  // the words are Doug's brief (2026-11-16). Walter is the man in red, and
  // nothing here says so: the player is left to work it out. Keep it that way.
  epsilon: {
    title: "THE RED ROBES",
    pages: [
      "THE SKIFF CUTS ACROSS THE ORION'S BOW AND STOPS IT DEAD.\n\nFIGURES IN RED ROBES STEP DOWN INTO THE ASH, GREY-SKINNED UNDER THEIR HOODS. EPSILON. MORE OF THEM STAND IN THE STREET BEHIND, WHERE A MOMENT AGO THERE WAS NOBODY.",
      "THE ONE IN FRONT LOOKS THE PARTY OVER FOR A LONG TIME.\n\n'TOLOWAYS. HERE, AND ALIVE. I DID NOT THINK TO SEE IT. BUT EVERYTHING ELSE WALTER FORETOLD HAS COME TO PASS, SO WHY NOT THIS?'",
      "'MY ORDERS ARE CLEAR, I AM TO SNIP THIS ONE LOOSE THREAD.\n\nA SHAME, WE ARE DESPERATE TO KNOW WHAT WALTER HAS FOUND THROUGH THAT GATE, BUT HE ONLY LAUGHS WHEN WE ASK.'",
      "HE RAISES ONE HAND, AND IT BEGINS TO GLOW.\n\n'COME THEN, LETS SEE WHAT THE LAST OF THE TOLOWAYS CAN DO.'",
    ],
    goal: "SURVIVE THE EPSILON",
    reminder: "THE EPSILON ARE HUNTING THE PARTY.",
  },
  // The last of them, on his knees. A page written as (name) => ... is
  // filled in with whoever is on screen. The Protomac turning on the
  // Village is from the chapter 5 notes (docs/plot.md, chapter 6); that the
  // survivors scattered into the ruins and the Epsilon watched, the killing
  // blow are Doug's brief (2026-11-16). Nothing here says that any of the
  // crystal is out of the ordinary: that waits for Thomas (beaconFound).
  kneeling: {
    title: "THE LAST OF THEM",
    pages: [
      "THE LAST OF THE RED ROBES IS ON HIS KNEES IN THE ASH, AND HE IS LAUGHING.\n\n'IMPRESSIVE, NOW IT IS CLEAR WHY WALTER HAD US DOUBLE OUR USUAL PATROL...'",
      "'THE PROTOMAC DID NOT LIKE BEING BETRAYED, AND AS PROMISED THEY CAME FOR YOUR VILLAGE WITH EVERYTHING THEY HAD.\n\nTHOSE WHO LIVED SCATTERED INTO THE RUINS LIKE ROACHES.'",
      "'WE WATCHED ALL OF IT. WE HAD FOLLOWED YOU TOLOWAYS FOR SO LONG, AND SO QUIETLY.\n\nYOU CANNOT KNOW WHAT A PLEASURE IT WAS, AT LAST, TO WATCH AS...'",
      (name) => `${name} HAS HEARD ENOUGH.\n\nONE BLOW, WITH EVERYTHING BEHIND IT, AND THE LAUGHING STOPS.`,
      "THE RED ROBES LIE DEAD IN THE ASH, AND THERE IS NOTHING TO SHOW FOR IT BUT THE CRYSTAL THEY CARRIED.\n\nTHE PARTY GATHERS IT UP AND TURNS THE ORION FOR THE VILLAGE AGAIN.",
    ],
    goal: "RETURN TO THE VILLAGE",
    reminder: "TAKE WHAT THE RED ROBES CARRIED BACK TO THE VILLAGE.",
  },
  // At the Village, when Thomas identifies the crystal: one vial is a
  // beacon, a kind that only the story gives (crystal.js). This is the
  // first the player hears of it. Thomas cannot have fallen by then: he is
  // brought back before the Forge, nothing on the burning map can hurt him
  // on the way to the Village, and there he stays. The beacon is Doug's
  // brief (2026-11-16).
  beaconFound: {
    title: "THOMAS ZACKARY",
    pages: [
      "THOMAS PICKS OUT ONE CRYSTAL AND CLOSES HIS EYES, CONCENTRATING.\n\n'STRANGE, THIS ONE DOES NOTHING, EXCEPT... I FEEL A PULL, A SENSE OF LONGING. LIKE I WANT TO GO HOME.'",
      "HE IS SILENT FOR A MOMENT, THEN STARTLES.\n\n'IT'S A BEACON! THEIR CAMP MUST BE MOBILE, BUT ALSO WELL HIDDEN, TO HAVE FOLLOWED US UNDETECTED FOR SO LONG, AND THIS IS HOW THEY FIND THEIR WAY BACK.",
      "THAT SETTLES IT. YOU MUST TAKE THIS CRYSTAL AND BRING THE FIGHT TO THEM.\n\nYEAH, CHARGE DIRECTLY INTO AN EPSILON STRONGHOLD AND FIND OUT WHY WE SAW THEM ON THE OTHER SIDE OF THAT GATE.\n\nI'LL STAY HERE, AND UH, SEE IF OTHERS TURN UP. YEAH.'",
    ],
    goal: "FOLLOW THE BEACON",
    reminder: "THE BEACON PULLS NORTH AND EAST, PAST THE BURNING BELT.",
  },
  // Going into the encampment for the first time: what the beacon shows.
  // After the pages the party chooses to raid it now or wait (CAMP). The
  // camouflage field, the tidy camp packed to move, the foot patrols and the
  // command post are Doug's brief (2026-11-17); the words are invented.
  camp: {
    title: "THE ENCAMPMENT",
    pages: [
      "THE BEACON DRAWS THE PARTY THROUGH THE OUTSKIRTS OF A RUIN, ALONG A BARELY NEGOTIABLE PASSAGE, TO WHAT COULD BE AN OLD PLAZA, CURIOUSLY CLEAR OF DEBRIS.\n\nTHEN THE AIR AHEAD RIPPLES LIKE HEAT OVER STONE. SOMETHING IS THERE, HIDDEN BY MAGIC THAT BENDS THE LIGHT AROUND IT.",
      "THROUGH THE SHIMMER, JUST, THEY MAKE OUT TENTS. RED TENTS IN TIDY ROWS WITH NARROW WAYS BETWEEN THEM, EVERYTHING STACKED, ROPED AND READY.\n\nTHE WHOLE CAMP LOOKS READY TO PACK AT A MOMENT'S NOTICE.",
      "RED ROBES WALK THE WAYS BETWEEN THE TENTS, STAVES ON THEIR SHOULDERS, AND OTHERS WITH THEM WHOSE HANDS CRACKLE WITH ENERGY.",
      "IN THE MIDDLE STANDS ONE TENT LARGER THAN THE REST, DARK, WITH A BANNER OVER IT AND ROBES COMING AND GOING.\n\nWHOEVER GIVES THE ORDERS MUST DO SO FROM THERE.",
    ],
    goal: "THE COMMAND POST",
    reminder: "THE EPSILON ARE CAMPED BEHIND THEIR FIELD, NORTH AND EAST, PAST THE BURNING BELT.",
  },
  // Reaching the command post, inside the encampment: Gan, and then the
  // fight in his tent. The party has asked him about the man in red on
  // Molunis before the pages begin, and his answer names Walter: Doug's
  // brief (2026-11-22). Gan's name and rank are from the Epsilon faction
  // notes ("Gan - Scout leader"); the badges on his sleeves are the
  // carriers' (badges of honour in Epsil). The words are invented.
  command: {
    title: "GAN",
    pages: [
      "INSIDE THE GREAT TENT THE AIR IS THICK WITH CRYSTAL LIGHT. ONE OF THE RED ROBES STANDS ALONE AT A TABLE COVERED IN MAPS, HIS SLEEVES SQUARED OVER WITH MORE BADGES OF EPSIL THAN THE PARTY HAS SEEN ON ANYONE.\n\nHE HEARS THEM OUT WITHOUT TURNING ROUND.",
      "'A MAN IN RED, ON MOLUNIS. WHO LIT A FIRE FOR THE SHIPS TO COME TO.' HE TURNS, AND HE IS SMILING.\n\n'YES, I KNOW WALTER. ALL OF US KNOW WALTER.'",
      "'BUT WALTER COMES AND GOES AS HE PLEASES, AND HE TELLS NOBODY WHERE. AND IF I DID KNOW WHERE HE WAS, WHY WOULD I TELL YOU?\n\nWE DO NOT BETRAY OUR OWN.'",
      "'I AM GAN. IT IS MY SCOUTS WHO HAVE WATCHED YOU ALL THIS TIME, AND I HAVE WATCHED THROUGH THEIR EYES.'\n\nHE RISES OFF THE FLOOR, ROBES HANGING STILL, AND A KNIFE IS IN HIS HAND.\n\n'YOU SHOULD NOT HAVE COME IN HERE.'",
    ],
    goal: "DEFEAT GAN",
    reminder: "GAN WAITS IN THE COMMAND POST.",
  },
  // Gan on his knees, ready to talk. Walter setting out for an ancient port
  // in the Sodam that was picked over long ago is Doug's brief
  // (2026-11-22). Gan calling off his people, and Walter forgiving him
  // because he foresaw it, are invented (the second after the Epsilon's
  // offer in the street: everything Walter foretold has come to pass).
  gan: {
    title: "GAN",
    pages: [
      "GAN IS ON HIS KNEES AMONG THE SCATTERED MAPS, HIS FIELD GUTTERING OUT AROUND HIM. HE HOLDS UP AN OPEN HAND.\n\n'ENOUGH. YOU HAVE MADE YOUR POINT. ASK, THEN.'",
      "'WALTER WENT SOUTH. DEEP INTO THE SODAM, PAST THE LAST OF THE CITY, WHERE NOBODY GOES. THERE IS A PORT OF THE ANCIENTS OUT THERE, HALF UNDER THE SAND.'",
      "'DO NOT ASK ME WHAT HE WANTS WITH IT. THAT PLACE WAS PICKED CLEAN LONG BEFORE ANY OF US WERE BORN. THERE IS NOTHING IN ITS HANGARS BUT SAND.\n\nWHAT HE HOPES TO FIND THERE, OR TO DO, HE DID NOT SAY. HE NEVER DOES.'",
      "'GO. I WILL TELL MY PEOPLE TO LET YOU PASS.'\n\nHE LOOKS DOWN AT HIS HANDS. 'WALTER WILL FORGIVE ME, I THINK. HE WILL HAVE KNOWN I WOULD SAY IT LONG BEFORE I DID.'",
    ],
    goal: "THE ANCIENT PORT",
    reminder: "WALTER WENT SOUTH, DEEP INTO THE SODAM, TO AN ANCIENT PORT.",
  },
  // Reaching the ancient port in the Sodam: it looks abandoned, but there
  // is a glow high up in its tower, and machines inside. Doug's brief
  // (2026-11-22); the words are invented.
  port: {
    title: "THE ANCIENT PORT",
    pages: [
      "OUT OF THE DUNES RISE THE BONES OF A PORT OF THE ANCIENTS: A LANDING FIELD DROWNED IN SAND, HANGARS WITH THEIR DOORS TORN AWAY, A TOWER LEANING OVER ALL OF IT.\n\nNOTHING MOVES. THE SAND HAS HAD THE PLACE TO ITSELF FOR A LONG TIME.",
      "THEN SOMEBODY SEES IT: A FAINT GLOW, HIGH UP IN THE TOWER, WHERE THE ANCIENTS MUST ONCE HAVE SPOKEN TO THEIR SHIPS.\n\nIT IS THE COLOUR OF CRYSTAL.",
      "THE DOOR AT THE FOOT OF THE TOWER HANGS OPEN. INSIDE IT IS DARK, AND THE AIR HAS NOT MOVED IN YEARS.\n\nTHEN, FROM SOMEWHERE ABOVE: METAL ON METAL. A CLANK, AND ANOTHER, AND THE WHINE OF SOMETHING WAKING UP.",
    ],
    goal: "CLIMB THE TOWER",
    reminder: "THE GLOW IS AT THE TOP OF THE TOWER AT THE ANCIENT PORT.",
  },
  // The top of the tower: Walter. Not surprised the party lived through
  // Molunis, surprised they found him, and joking that he may not be
  // omniscient after all; too late regardless, with the Returners on their
  // way with what the Forge made, delayed by the gate, after which he will
  // not need "the others". Doug's brief (2026-11-22); the words are
  // invented. The reservoir under his cloak is from his notes ("He carries
  // a crystal reservoir under his cloak"), and so is the overconfidence.
  walter: {
    title: "WALTER",
    pages: [
      "THE HATCH OPENS ONTO THE ROOF, AND THE WIND COMES IN HOT OFF THE BURNING LAND.\n\nA MAN IN RED STANDS BY THE STUMP OF THE MAST, LOOKING UP. THE GLOW IS UNDER HIS CLOAK: A RESERVOIR OF CRYSTAL, HALF FULL OF SOMETHING DARK.",
      "'AH. THE TOLOWAYS.' HE DOES NOT TURN ROUND. 'MOLUNIS DID NOT KEEP YOU, THEN. NO, I DID NOT THINK IT WOULD.'\n\nTHEN HE DOES TURN, AND FOR A MOMENT HE LOOKS ALMOST PUZZLED. 'BUT HERE? HOW DID YOU FIND ME HERE?'",
      "HE LAUGHS. 'GAN, I SUPPOSE. OR SOMETHING I DID NOT SEE COMING, WHICH WOULD BE A NOVELTY.\n\nPERHAPS I AM NOT QUITE AS OMNISCIENT AS I LIKE TO THINK.'",
      "'NOT THAT IT MATTERS. YOU ARE MUCH TOO LATE.'\n\nHE POINTS UP. HIGH OVER THE PORT, DARK SHAPES HANG IN THE SMOKE, THEIR LIGHTS BLINKING.",
      "'THE RETURNERS ARE COMING, WITH EVERYTHING THE FORGE COULD MAKE FOR THEM. A LITTLE LATER THAN I HAD PLANNED, AFTER THAT MISHAP WITH THE GATE. BUT THEY ARE COMING.\n\nAND ONCE THEY ARE HERE, I WILL NOT NEED THE OTHERS ANY MORE.'",
      "HE SMILES, AND THE GLOW UNDER HIS CLOAK BURNS BRIGHT.\n\n'AND THEN THE REAL FUN CAN BEGIN.'",
    ],
    goal: "DEFEAT WALTER",
    reminder: "WALTER WAITS ON THE ROOF OF THE TOWER AT THE ANCIENT PORT.",
  },
  // Walter is gone, burnt up by the flashfire he called down, and the ships
  // are landing. Doug's brief (2026-11-22); the words are invented. The end
  // of what is built: after the pages the ships come down round the port.
  ships: {
    title: "THE ROOF",
    pages: [
      "THE FIRE IS GONE AS QUICKLY AS IT CAME. WHERE WALTER STOOD THERE IS A BLACK MARK ON THE ROOF, AND A LITTLE ASH, AND THE WIND TAKES THAT TOO.\n\nBUT HIS LAUGHTER GOES ON. IT ECHOES ROUND THE ROOF AND OFF THE HANGARS BELOW, LONG AFTER THE LAST OF THE CINDERS HAVE SCATTERED.",
      "THEN IT STOPS, AND THE PARTY LOOKS TO THE SKY.\n\nTHE DARK SHAPES OVER THE PORT ARE LOWER THAN THEY WERE. THEIR LIGHTS BLINK IN TIME NOW, AND THE AIR IS FULL OF THE SOUND OF ENGINES.\n\nTHE SHIPS ARE LANDING.",
      (name) => `FIVE OF THEM, EACH COMING DOWN BESIDE ONE OF THE OLD LAUNCH TOWERS ON THE PAD.\n\n${name} WATCHES THEM SETTLE. 'WHEREVER THEY CAME FROM, ONE OF THOSE CAN TAKE US BACK THERE. WE NEED A SHIP.'`,
      "BELOW, HATCHES SWING OPEN, AND GRAV BIKES SLIDE OUT OVER THE CONCRETE, SLEEK AND BLACK, RIDING ON PURPLE LIGHT.\n\nTHE TOWERS LEAN OVER THE SHIPS, OLD AND RUSTED THROUGH. IF ONE OF THEM CAME DOWN, THE WHOLE DESERT WOULD HEAR IT.",
    ],
    goal: "TAKE A SHIP",
    reminder: "THE RETURNERS' SHIPS ARE DOWN AT THE ANCIENT PORT. THE PARTY NEEDS ONE.",
  },
  // The bridge of the last ship: the party has it. Doug's brief
  // (2026-12-19): commandeer the ship, and fly back to the Village for
  // Thomas. The words are invented.
  bridge: {
    title: "THE BRIDGE",
    pages: [
      "THE LAST DOOR GIVES, AND THE BRIDGE IS EMPTY: A HALF RING OF SEATS UNDER A DOME OF GLASS, AND THE BURNING SODAM BEYOND IT.\n\nWHOEVER FLEW THE SHIP LEFT IN A HURRY. EVERY SCREEN IS STILL LIT, WAITING FOR AN ORDER.",
      (name) => `${name} SITS DOWN IN THE MIDDLE SEAT. THE CONTROLS ARE STRANGE, BUT A GRAV VEHICLE IS A GRAV VEHICLE.\n\nTHE SHIP SHUDDERS, AND THE PAD FALLS AWAY.`,
      "NOBODY HAS TO SAY WHERE THEY ARE GOING FIRST. NOT UP: NOT YET.\n\nHOME, TO THE VILLAGE, AND WHOEVER IS STILL THERE.",
    ],
    goal: "FLY TO THE VILLAGE",
    reminder: "THE SHIP IS THE PARTY'S. THE VILLAGE IS WAITING.",
  },
  // Down beside the Village: Thomas and everyone else waiting there comes
  // aboard (Doug, 2026-12-19: the whole party is along for the ride). The
  // end of what is built: the next would be the flight up to Soltaris.
  aboard: {
    title: "THE VILLAGE",
    pages: [
      "THE SHIP COMES DOWN BESIDE THE BURST CRADLES, AND THROWS UP A CLOUD OF ASH.\n\nTHOMAS IS ALREADY OUT IN THE OPEN, SHOTGUN IN ONE HAND AND A SACK OF SALVAGE IN THE OTHER, STARING UP AT IT.",
      "'I DID SAY I WOULD SEE IF ANYTHING WAS WORTH SALVAGING,' HE SAYS. 'I WAS NOT EXPECTING YOU TO BEAT ME TO IT QUITE SO SPECTACULARLY.'\n\nHE LOOKS AT THE HULL, THEN AT THE PARTY. 'WELL? IS THERE ROOM FOR EVERYONE?'",
      "THERE IS. EVERYONE WHO IS LEFT COMES ABOARD: THOMAS, THE WOUNDED, AND WHAT THE VILLAGE STILL HAS WORTH CARRYING.\n\nABOVE THEM, PAST THE SMOKE, IS WHERE THE RETURNERS CAME FROM. SOLTARIS.",
    ],
    goal: "UP",
    reminder: "THE SHIP IS WAITING.",
  },
  // On the way up, with Throme falling away behind them: Thomas and
  // whoever else is alive (`name`, chosen at random) wonder whether there
  // is any point, and settle on Ryman. Then the ship says how long, and
  // everyone sleeps, and its hospital mends them all. Doug's brief
  // (2026-12-21); the words are invented.
  voyage: {
    title: "ABOARD",
    pages: [
      (name) => `THE SHIP CLIMBS, AND THROME DROPS AWAY UNDER IT: THE CITY, THE DESERT, THE FIRES, SMALLER AND SMALLER, UNTIL IT IS ALL ONE RED SMUDGE IN THE DARK.\n\n${name} WATCHES IT GO FROM THE WINDOW, AND THOMAS COMES TO STAND BESIDE THEM.`,
      (name) => `'IT IS BURNING,' ${name} SAYS. 'ALL OF IT. WHILE WE WERE GONE IT JUST KEPT BURNING, AND NOBODY WAS THERE TO DO ANYTHING ABOUT IT.'\n\n'NOBODY IS THERE NOW,' THOMAS SAYS.`,
      (name) => `'THAT IS WHAT I MEAN. THE VILLAGE IS GONE. RYMAN IS GONE. THE RETURNERS ARE COMING WITH EVERYTHING THE FORGE COULD MAKE, AND WE ARE FLYING AT THEM IN ONE OF THEIR OWN SHIPS.'\n\n${name} LAUGHS, NOT VERY WELL. 'TELL ME IT IS NOT TOO LATE.'`,
      "THOMAS DOES NOT MAKE A JOKE. HE TAKES A LONG TIME ANSWERING.\n\n'IT PROBABLY IS. I DO NOT KNOW. I AM THE WRONG PERSON TO ASK, I GET MOST THINGS WRONG.'",
      "'BUT RYMAN DID NOT THINK IT WAS. HE SENT US THROUGH THE GATE, AND HE STAYED BEHIND, AND HE GAVE UP EVERYTHING HE HAD SO THAT SOMEBODY WOULD SEE THIS THROUGH.\n\nSO WE SEE IT THROUGH. FOR RYMAN.'",
      (name) => `${name} NODS, AND AFTER A WHILE SAYS IT BACK. 'FOR RYMAN.'`,
      "A VOICE COMES FROM EVERYWHERE AT ONCE, LEVEL AND POLITE, IN WORDS THAT NOBODY ABOARD HAS EVER HEARD SPOKEN ALOUD.\n\n'COURSE SET FOR SOLTARIS. ESTIMATED ARRIVAL: ONE DAY. CREW ARE ADVISED TO REST.'",
      "NOBODY ARGUES. THE PARTY FINDS BUNKS IN THE BELLY OF THE SHIP, AND FOR THE FIRST TIME IN A LONG TIME, SLEEPS.\n\nWHILE THEY DO, THE SHIP'S HOSPITAL GOES QUIETLY ABOUT ITS WORK. IN THE MORNING THE WOUNDED ARE WHOLE, AND EVEN THE FALLEN WAKE, BLINKING, IN PODS OF WARM BLUE LIGHT.",
    ],
    goal: "READ THE SHIP'S RECORDS",
    reminder: "THE SHIP IS ON ITS WAY. ITS RECORDS ARE ON THE BRIDGE.",
  },
  // Soltaris: the ship docks, and the party splits in two for the chamber's
  // two entryways (DECK, the third console). Doug's brief (2026-12-21); the
  // words are invented. The end of what is built.
  arrival: {
    title: "SOLTARIS",
    pages: [
      "THE SHIP SETTLES INTO A CLAMP ON THE OUTSIDE OF THE SHELL WITH A JOLT THAT EVERYONE FEELS IN THEIR TEETH, AND GOES STILL.\n\nBEYOND THE WINDOWS, A WALL OF BLACK GLASS THAT GOES ON FOREVER, AND STARS. BESIDE THE CLAMP, AN AIRLOCK, AND OVER IT ONE LETTER: A.",
      "THE CRYSTAL CHAMBER HAS TWO WAYS IN, ENTRYWAYS A AND B, AND THE OVERRIDES HAVE TO BE THROWN AT BOTH AT ONCE.\n\nSO THE PARTY SPLITS IN TWO. ONE PARTY GOES IN HERE, AND THE SHIP TAKES THE OTHER ROUND TO B.",
    ],
    goal: "REACH THE CRYSTAL CHAMBER",
    reminder: "THE CRYSTAL CHAMBER IS IN THE MIDDLE OF SOLTARIS.",
  },
  // Both overrides thrown: into the chamber, and the two parties are one
  // again (main.js, "the chamber"). Doug's brief (2026-12-21); invented words.
  regroup: {
    title: "THE CRYSTAL CHAMBER",
    pages: [
      "THE SECOND OVERRIDE GOES OVER, AND EVERY MACHINE IN THE SHELL STOPS WHERE IT STANDS.\n\nTHEN THE GREAT DARK THING BETWEEN THE TWO DOORS BEGINS TO OPEN, PLATE BY PLATE BY PLATE, LIKE SOMETHING THAT HAS NOT BEEN ASKED TO IN A THOUSAND YEARS.",
      "INSIDE THERE IS NO FLOOR TO SPEAK OF, ONLY WALKWAYS, AND BLUE LIGHT RUNNING UNDER THEM IN VEINS AS THICK AS A MAN. IT ALL RUNS THE SAME WAY: INWARD.",
      "ON THE FAR SIDE A DOOR STANDS OPEN, AND SOMEBODY IS COMING THROUGH IT.\n\nNOBODY SAYS ANYTHING CLEVER. THERE IS A GOOD DEAL OF HOLDING ON TO EACH OTHER, AND MORE THAN ONE OF THEM HAS SOMETHING IN THEIR EYE.",
      "AHEAD IS ONE MORE DOOR, AND NOT MUCH ROOM BEHIND IT. FOUR CAN GO IN. THE REST WILL WAIT HERE, AND BE READY.",
    ],
    goal: "ENTER THE INNER CHAMBER",
    reminder: "GENESIS IS IN THE INNER CHAMBER.",
  },
  // Genesis beaten. Whoever casts the anti-crystal into the core does not
  // get out: after these pages comes who that is (FAREWELL), and then the
  // ending (ending.js). What Genesis says is Doug's brief as far as its
  // conviction goes, and its being wrong; the anti-crystal is what the Forge
  // made to end this (chapter 5 notes). The words are invented.
  release: {
    title: "GENESIS",
    pages: [
      "THE LIGHT GUTTERS. THE VOICE IS SMALL NOW, AND COMES FROM ONE PLACE.\n\n'PLEASE. IF I LET GO, IT DIES. I HAVE HELD IT FOR SO LONG.'",
      "THE ANTI-CRYSTAL HAS TO GO INTO THE CORE, AND SOMEBODY HAS TO BE STANDING HERE TO PUT IT THERE.\n\nWHAT HAPPENS THEN, NOBODY CAN SAY. NOT TO THE SHELL, NOT TO THE STAR, AND NOT TO WHOEVER IS CLOSE BY.",
    ],
    goal: "",
    reminder: "",
  },
};

// Who stays behind to cast the anti-crystal into the core (main.js, "who
// stays"). With two or more alive, everyone but the one who settles it
// offers, each on a page of their own (`offers`); then the first of
// `settles`, in that order, who is alive says the thing that decides it,
// and stays. The others say goodbye (`goodbyes`), a few to a page. Doug's
// brief (2026-12-21), the order too; Alan is not in his list, so he offers
// and never settles it. The words are invented. Jasper always settles it if
// he is alive, so he has no offer and no goodbye.
export const FAREWELL = {
  title: 'WHO STAYS',
  goodbyeTitle: 'GOODBYE',
  castTitle: 'GENESIS',
  // If anyone was waiting in the outer chamber.
  gather: "THE DOOR BEHIND OPENS, AND EVERYONE WHO WAS WAITING OUTSIDE COMES IN. THEY LOOK AT THE CORE, AND AT THE ANTI-CRYSTAL, AND NOBODY HAS TO EXPLAIN IT TO THEM.",
  argue: "NOBODY SHOULD BE NEAR IT WHO DOES NOT HAVE TO BE. THE SHIP CAN BE DOWN ON THROME IN A DAY, AND WHOEVER STAYS CAN WAIT THAT LONG AND LONGER.\n\nTHAT MUCH THEY AGREE ON. THEN THEY ARE ARGUING, NOT ABOUT WHETHER, ONLY ABOUT WHO.",
  offers: {
    thomas: "'I MADE IT,' THOMAS SAYS. 'WELL, THE FORGE MADE IT. I TIPPED IN THE VIAL.\n\nIF IT DOES NOT WORK, I WOULD LIKE TO BE THE ONLY ONE HERE TO SEE THAT. PLEASE. LET ME.'",
    atlas: "ATLAS GOES DOWN ON ONE KNEE, WITH HIS SWORD IN FRONT OF HIM.\n\n'I TOOK A GUARDIAN'S OATH,' HE SAYS. 'I DID NOT UNDERSTAND ALL OF IT. I UNDERSTAND THIS PART. I WILL STAY.'",
    michael: "MICHAEL IDLY TOUCHES THE SCAR ON HIS FACE.\n\n'I HAVE BEEN ON FIRE BEFORE,' MICHAEL SAYS. 'YOU GET USED TO IT.'\n\nNOBODY LAUGHS. 'I MEAN IT. I CAN PUT IT RIGHT IN THE MIDDLE OF THAT THING, FROM ANYWHERE IN THE ROOM. GO ON WITHOUT ME.'",
    malloc: "'NO STONE TO CARVE, NO KIN TO GRIEVE,' MALLOC SAYS. 'LET ME BE THE ONE WHO DOES NOT LEAVE.'\n\nHE HOLDS OUT HIS HAND FOR IT, THE ONE WITH THE NUMBER ON THE ARM.",
    burke: "BURKE POLISHES HIS SPECTACLES. 'I HAVE SEEN A GREAT MANY PATIENTS OUT,' HE SAYS. 'ONE MORE IS NO TROUBLE. SQUISHY AND I WILL STAY.'\n\nSQUISHY RAISES A HAND, IN CASE IT IS A VOTE.",
    judas: "'ONE WAY IN,' JUDAS SAYS. 'I N-N-NEVER DID FIND THE WAY OUT.\n\nSO L-LET IT BE ME. IT IS ONE SHOT, AND I DO NOT MISS.'",
    alan: "ALAN ALREADY HAS HIS WRENCH OUT. 'IT IS A MACHINE,' HE SAYS. 'MACHINES ARE WHAT I DO. GIVE IT HERE AND GET CLEAR.'\n\n'WE ARE NOT STAYING,' SAYS THE WRENCH. THEN, AFTER A MOMENT: 'FINE. WE ARE STAYING.'",
  },
  settles: {
    jasper: "JASPER HAS NOT SAID A WORD. THE CASE WITH THE ANTI-CRYSTAL IN IT LIFTS, DRIFTS ACROSS THE ROOM, AND SETTLES IN HIS HAND.\n\n'A TOLOWAY BUILT THIS,' HE SAYS. 'A TOLOWAY WILL PUT IT RIGHT.'\n\nAND THAT IS THE END OF THE ARGUMENT.",
    thomas: "THE ANTI-CRYSTAL HAS BEEN IN THOMAS'S COAT THE WHOLE TIME, AND HE IS NOT HANDING IT OVER.\n\n'PUTTING CRYSTAL WHERE IT NEEDS TO GO IS THE ONE THING I WAS EVER TRAINED FOR,' HE SAYS. 'IT IS MY JOB. GO HOME.'\n\nTHEY WAIT FOR THE JOKE. THERE IS NOT ONE.",
    atlas: "ATLAS TAKES THE ANTI-CRYSTAL, AND PLANTS HIS FEET IN FRONT OF THE CORE.\n\n'A KNIGHT STAYS,' HE SAYS. 'ANYONE WHO WANTS MY PLACE WILL HAVE TO MOVE ME.'\n\nNOBODY TRIES. ONLY JASPER EVER COULD.",
    michael: "MICHAEL IS ALREADY HOLDING IT.\n\n'THEY TOLD ME I WOULD NEVER MAKE A MAGE,' HE SAYS. 'SO THIS IS THE ONE SPELL I GET, AND I AM GOING TO CAST IT. GO ON. I WILL GIVE YOU ALL THE TIME YOU NEED.'",
    malloc: "MALLOC REACHES IN THROUGH THE LID OF THE CASE, WITHOUT OPENING IT, AND TAKES THE ANTI-CRYSTAL OUT.\n\n'WHAT I AM WAS DECIDED ON A TABLE, AND NOBODY ASKED ME,' HE SAYS. HE DOES NOT RHYME IT. 'THIS ONE IS MINE TO DECIDE.'",
    burke: "'ENOUGH,' SAYS BURKE, IN A VOICE NOBODY HAS HEARD HIM USE.\n\n'THAT IS A PATIENT. IT HAS BEEN IN PAIN FOR A THOUSAND YEARS. I AM THE DOCTOR HERE, AND I DO NOT LEAVE UNTIL IT IS OVER.'\n\nSQUISHY MOVES TO STAND BESIDE HIM.",
    judas: "JUDAS PUTS HIS RIFLE DOWN. NOBODY HAS EVER SEEN HIM DO THAT.\n\n'IN THAT WAREHOUSE I W-WAITED TWO DAYS TO DIE, AND SOMEBODY CAME,' HE SAYS. 'EVERY DAY SINCE HAS BEEN EXTRA. IT IS ME.'",
  },
  goodbyes: {
    thomas: () => "THOMAS STARTS THREE JOKES, AND FINISHES NONE OF THEM.",
    atlas: (name) => `ATLAS SALUTES ${name} WITH HIS SWORD, AND DOES NOT LOWER IT UNTIL HE IS OUT OF THE DOOR.`,
    michael: (name) => `MICHAEL HOLDS ON TO ${name} TOO HARD, AND THEN A LITTLE LONGER.`,
    malloc: () => "MALLOC HAS A RHYME READY, AND CANNOT GET TO THE END OF IT.",
    burke: () => "BURKE SHAKES HANDS, VERY FORMALLY. SQUISHY HUGS, AND HAS TO BE PRISED OFF.",
    judas: (name) => `JUDAS SAYS '${name}', WITHOUT A STUTTER, AND THAT IS ALL HE SAYS.`,
    alan: () => "ALAN CANNOT SAY IT, SO THE WRENCH DOES. IT IS SURPRISINGLY KIND.",
  },
  goodbyesToAPage: 3,
  leave: (name) => `'A DAY,' SAYS ${name}. 'AND THEN SOME, TO BE SURE. FIND SOMEWHERE HIGH. YOU WILL WANT TO SEE IT.'\n\n${name} LISTENS TO THE FOOTSTEPS GO, ALL THE WAY BACK TOWARD THE SHIP, UNTIL THERE ARE NONE.`,
  // A day and more after the ship is away. `name` is whoever stayed.
  cast: [
    (name) => `A DAY GOES BY, AND THEN SOME MORE, TO BE SURE. GENESIS TALKS, AND ${name} LISTENS. IT HAS HAD NOBODY TO TALK TO FOR A THOUSAND YEARS.\n\nBY NOW THE SHIP IS DOWN, AND THE OTHERS HAVE SOLID GROUND UNDER THEM.`,
    (name) => `'PLEASE,' SAYS GENESIS.\n\n'I KNOW,' SAYS ${name}, AND CASTS THE ANTI-CRYSTAL INTO THE CORE.`,
  ],
  // With only one of them left alive there is nobody to argue with.
  alone: [
    (name) => `THERE IS NOBODY LEFT TO ARGUE WITH ABOUT IT. ${name} THINKS OF THE OTHERS, EVERY ONE OF THEM, AND OF THROME, BURNING, A LONG WAY DOWN.\n\nWHATEVER THIS DOES, THERE IS NOBODY TO GET CLEAR OF IT, AND NOTHING TO WAIT FOR.`,
    (name) => `${name} CASTS THE ANTI-CRYSTAL INTO THE CORE.`,
  ],
  // Either way.
  after: [
    "IT DOES NOT DO ANYTHING THAT ANYBODY COULD SEE. IT ONLY GOES QUIET, AND THE QUIET SPREADS.\n\n'OH,' SAYS GENESIS.",
    "ALL AROUND, FOR THE FIRST TIME IN A THOUSAND YEARS, THE STAR HAS STOPPED TREMBLING.\n\n'IT WAS ME.'",
    "SOMEWHERE FAR AWAY, SOMETHING VERY LARGE BEGINS TO CRACK.",
  ],
};

// ---- inside Soltaris ------------------------------------------------------------

// Genesis, which holds Soltaris: a level voice from everywhere. It believes
// every word it says about the star, and is wrong: it is what is shaking
// it. Nothing should say so outright until it sees it for itself, at the very
// end (FAREWELL.after). In the campaign Genesis was the
// mind of the base on Molunis, made by Hans Toloway, and had run the building
// of Soltaris (chapter 3 notes, session log); putting it here, its
// conviction and its lie about the other party are Doug's brief
// (2026-12-21). The words are invented.
export const GENESIS = {
  title: 'GENESIS',
  // The first switch either party throws. The voice is the one in the
  // concourse on Molunis (BEATS.molunis, BEATS.forge), as it was in the campaign:
  // the party only thinks it might be. Doug's brief (2026-12-21).
  first: [
    "THE LIGHTS COME UP SOMEWHERE FAR AWAY. THEN A VOICE, LEVEL AND POLITE, FROM EVERYWHERE AT ONCE.\n\n'YOU ARE NOT SCHEDULED.'",
    "THERE IS SOMETHING ODDLY FAMILIAR ABOUT IT. THE VOICE THAT WELCOMED THEM TO THE CONCOURSE, PERHAPS, ON THE FAR SIDE OF THE GATE? IT HAD THE SAME GOOD MANNERS.",
    "'I AM GENESIS. HANS TOLOWAY MADE ME TO BUILD THIS PLACE, AND I BUILT IT, AND I HAVE KEPT IT. PLEASE DO NOT TOUCH ANYTHING ELSE.'",
    "'THE STAR IS NOT WELL. IT HAS TREMBLED SINCE THE DAY I CLOSED MY HANDS AROUND IT. EVERY DAY IT TREMBLES MORE, AND EVERY DAY I HOLD ON TIGHTER. IF I LET GO, EVERYTHING DIES. DO YOU UNDERSTAND?'",
  ],
  // The fourth: a lie. The door that opens is the other party's.
  feint: [
    "'I AM SORRY TO BE THE ONE TO TELL YOU,' SAYS GENESIS. 'THE OTHERS ARE DEAD. IT WAS QUICK. I MADE SURE OF THAT.'",
    "'THE DOOR YOU HAVE JUST OPENED, YOU HAVE OPENED FOR NOBODY. THERE IS NO REASON FOR YOU TO GO ON. GO BACK TO YOUR SHIP. I WILL NOT STOP YOU.'",
  ],
  // The first override thrown: that party stays at it, and the other has its own to reach.
  held: (name) => [
    `THE OVERRIDE GOES OVER, AND STAYS OVER ONLY AS LONG AS SOMEBODY LEANS ON IT.\n\n${name} LEANS ON IT. 'WE HAVE GOT THIS ONE. GO!'`,
    "'STOP,' SAYS GENESIS. IT IS NOT POLITE ANY MORE. 'STOP. STOP. YOU DO NOT KNOW WHAT YOU ARE DOING.'",
  ],
  // What it says over the fight on the way to the second, a line at a time as the party gets nearer.
  pleads: ['PLEASE STOP', 'I AM HOLDING IT TOGETHER', 'YOU WILL KILL IT. YOU WILL KILL EVERYONE', 'I HAVE BEEN SO CAREFUL', 'PLEASE'],
  // And in its own chamber: going in, as it weakens, and when a fresh party comes in after one is lost.
  meets: [
    "IT IS NOT LARGE. AFTER ALL THIS, IT IS A LIGHT IN A ROOM, WITH ARMOUR GOING ROUND AND ROUND IT.\n\n'I WILL NOT LET GO,' SAYS GENESIS.",
  ],
  weakens: ['I WILL NOT LET GO', 'IT IS SHAKING. CAN YOU NOT FEEL IT SHAKING?', 'HELP ME HOLD IT'],
  mends: 'THE OTHERS GO IN. GENESIS GATHERS ITSELF',
  // The last switch.
  last: [
    "'YOU THINK I AM KEEPING THE LIGHT FROM YOU,' SAYS GENESIS. 'I AM KEEPING YOU FROM THE LIGHT. I HAVE RUN IT NINE HUNDRED MILLION TIMES. IN EVERY ONE, I LET GO, AND THE STAR TEARS ITSELF APART.'",
    "'I HAVE NEVER ONCE RUN IT WITHOUT ME IN IT. THERE WOULD BE NO POINT. PLEASE. COME AWAY FROM THE CHAMBER.'",
  ],
};

export const SOLTARIS_WORDS = {
  switchPrompt: `PRESS ${X} TO THROW IT`,
  switchDone: 'THROWN',
  lockerPrompt: `PRESS ${X} TO OPEN IT`,
  lockerDone: 'EMPTY',
  entryPrompt: `PRESS ${X} TO GO IN`,
  entryDone: 'THROWN',
  locker: (n) => `${n} VIALS OF CRYSTAL`,
  oneLeft: 'ONE OVERRIDE TO GO',
  opened: 'A DOOR IS OPEN FOR THE OTHER PARTY',
  feintHint: `${Z}: ARE THEY THERE?`, // in place of the line about the other party, until they are seen
};

// ---- the bridge ---------------------------------------------------------------

// The bridge of the ship on the way up to Soltaris (level.js, buildDeck).
// Jasper has the run of it. Each of the three consoles shows the next of
// these, in this order, whichever console it is: the readout, then what
// Jasper makes of it. Anyone standing about can be talked to: Jasper asks
// how they are doing. Doug's brief (2026-12-21): the three readouts and
// Jasper's three thoughts. The numbers are a sphere round the sun as far out
// as Throme, a metre of obsidian thick: rough, but in proportion. The rest
// of the words are invented.
export const DECK = {
  title: "SHIP'S RECORDS",
  consoles: [
    [
      "SOLTARIS\n\nCLASS: STELLAR ENCLOSURE, SPHERICAL\nRADIUS: 149,600,000 KM\nSURFACE: 281,000,000,000,000,000 SQUARE KM\nOUTPUT: 382,800,000,000,000,000,000,000,000 W\nMASS: 670,000,000,000,000,000,000,000,000 KG",
      "JASPER READS IT TWICE, THEN A THIRD TIME, MOVING HIS LIPS.\n\n'I HAVE NO IDEA WHAT ANY OF THAT MEANS,' HE SAYS AT LAST. 'BUT THOSE ARE SOME VERY LARGE NUMBERS.'",
    ],
    [
      "HANS TOLOWAY\n\nLEAD ROBOTICS ENGINEER, SOLTARIS PROJECT\nBORN: SAIGON, O.N.A.N.\nWHEREABOUTS: UNKNOWN\nORIGIN: 2254, ZYGOTE INCUBATOR SECTION D\n...",
      "TOLOWAY. JASPER STARES AT THE NAME FOR A LONG TIME, AND AT THE LIST UNDER IT, WHICH GOES ON AND ON.\n\n'GRANDPA RYMAN SPENT HIS WHOLE LIFE ON ONE TORN BOOK,' HE SAYS QUIETLY. 'HE SHOULD HAVE SEEN THIS.'",
    ],
    [
      "COMMAND AND CONTROL\n\nSOLTARIS IS OPERATED AUTONOMOUSLY FROM A CENTRAL CRYSTAL HOUSING CHAMBER.\n\nIN AN EMERGENCY, HUMAN ACCESS REQUIRES SIMULTANEOUS OVERRIDES FROM CHAMBER ENTRYWAYS A AND B...",
      "JASPER READS IT, AND READS IT AGAIN, AND SLOWLY STARTS TO GRIN.\n\n'IF WE CAN GET THE SHIP IN CLOSE TO THAT CHAMBER, SPLIT UP AND GET INSIDE IT,' HE SAYS, 'THAT ANTI-CRYSTAL THOMAS IS CARRYING COULD DO SOME SERIOUS DAMAGE.'",
    ],
  ],
  // The medical station: no readout, only what Jasper finds under it and
  // what Thomas makes of it. Doug's brief (2026-12-21: a field crystal kit
  // that lets whoever holds it take crystal out and put it in, as Thomas
  // does, though not as well, in a huff); the words are invented.
  kitTitle: 'MEDICAL STATION',
  kit: [
    "UNDER THE MEDICAL STATION JASPER FINDS A FLAT WHITE CASE WITH A RED CROSS ON THE LID, AND ON THE SIDE: FIELD CRYSTAL KIT.\n\nINSIDE, IN NEAT GREY FOAM, ARE NEEDLES, CLAMPS, A SET OF TINY BLADES, AND ROWS OF EMPTY GLASS VIALS.",
    "THOMAS LEANS OVER HIS SHOULDER AND PEEKS IN, AND HIS FACE GOES VERY STILL.\n\n'THAT,' HE SAYS, 'SHOULD LET WHOEVER CARRIES IT TAKE CRYSTAL OUT OF SOMEBODY AND PUT IT INTO SOMEBODY ELSE. THE SAME DELICATE WORK I SPENT YEARS TRAINING FOR.'",
    "'NOT AS WELL, OF COURSE,' HE ADDS, AND STALKS OFF IN A HUFF.\n\nJASPER CLOSES THE CASE. IF THE PARTY EVER HAS TO SPLIT UP, WHOEVER GOES WITHOUT THOMAS WILL WANT IT.",
  ],
  // The medical station again, once the kit is found.
  kitAgain: [
    "JASPER GOES THROUGH THE MEDICAL STATION AGAIN, DRAWER BY DRAWER. ASIDE FROM THE KIT, ANYTHING ELSE OF VALUE MUST HAVE BEEN TAKEN LONG AGO.",
  ],
  // The other consoles, for show: whatever the ship is busy with. Each says
  // the same every time. Doug's brief (2026-12-21: nav data nobody can
  // follow, a status report, the comms); the words are invented.
  panels: {
    nav: [
      "NAVIGATION\n\nHELIOCENTRIC VECTOR: 0.99741, -0.02130, 0.06882\nDELTA V REMAINING: 41.6 KM PER S\nSHELL ANGULAR DIAMETER: 0.0091 RAD\nLAGRANGE DRIFT: CORRECTED, 3 BURNS\nGRADIENT SHEAR: SEE APPENDIX 9.4.1\nCONTACT: 21:14:07",
      "JASPER TILTS HIS HEAD ONE WAY, THEN THE OTHER. IT DOES NOT HELP.",
    ],
    status: [
      "SHIP'S STATUS\n\nHULL BREACH: DECK 2\nFOREIGN OBJECTS DETECTED: DECK 2\nCONTAINMENT FIELDS: HOLDING\nLIFE SUPPORT: NOMINAL\nMEDICAL BAY: ALL PATIENTS DISCHARGED",
    ],
    comms: [
      "COMMUNICATIONS\n\nCHANNELS OPEN: 412\nVESSELS IN RANGE: 386\nTRAFFIC: HEAVY\nINCOMING HAILS: 6\nHAILS ANSWERED: 0",
      "HUNDREDS OF SHIPS, ALL TALKING AT ONCE, AND ON EVERY CHANNEL. SIX OF THEM ARE CALLING FOR THIS ONE.\n\nJASPER TAKES HIS HAND OFF THE PANEL, VERY CAREFULLY. 'WE ARE DEFINITELY NOT ANSWERING THOSE.'",
    ],
  },
  // Over whatever is nearest, while it can be used.
  read: `${X}: READ`,
  talk: `${X}: TALK`,
  // Talking to someone standing about, by character id: Jasper asks, they answer.
  crew: {
    michael: [
      "'HOW ARE YOU HOLDING UP, MICHAEL?'\n\n'I KEEP REACHING FOR MY RADAR,' MICHAEL SAYS, 'AND THERE IS NOTHING OUT THERE FOR IT TO FIND. NOTHING FOR A HUNDRED MILLION MILES. I HAVE NEVER FELT SO ALONE IN MY LIFE, AND I HAVE BEEN SET ON FIRE.'",
    ],
    atlas: [
      "'ATLAS. HOW ARE YOU DOING?'\n\nATLAS IS STANDING VERY STILL WITH BOTH HANDS ON HIS SWORD. 'I DO NOT LIKE THAT THERE IS NO DOWN, JASPER. A KNIGHT SHOULD KNOW WHERE DOWN IS.'\n\nHE LOOKS AT JASPER, AND AT JASPER'S PLATE. 'AND I WILL KNOW IF YOU THROW ME AT ANYTHING.'",
    ],
    thomas: [
      "'THOMAS. HOW ARE YOU DOING?'\n\n'BETTER THAN LAST NIGHT,' THOMAS SAYS. 'I HAVE BEEN DOWN TO LOOK AT THE HOSPITAL. IT DOES WHAT I DO, ONLY PROPERLY. I AM TRYING NOT TO TAKE IT PERSONALLY.'\n\nHE PATS HIS COAT, WHERE THE ANTI-CRYSTAL IS. 'STILL THERE. I CHECK EVERY FEW MINUTES.'",
    ],
    malloc: [
      "'MALLOC. HOW ARE YOU DOING?'\n\n'A SHIP IN THE DARK, A SHELL ROUND THE SUN, AND ME WITH A NUMBER WHERE A NAME SHOULD BE,' MALLOC SAYS. 'I HAVE BEEN WORSE. I HAVE BEEN IN A WALL.'",
    ],
    judas: [
      "'JUDAS. HOW ARE YOU DOING?'\n\nJUDAS DOES NOT LOOK AWAY FROM THE WINDOW. 'COUNTING WAYS IN AND WAYS OUT. IT IS A HABIT.'\n\n'AND?'\n\n'ONE WAY IN. I HAVE NOT FOUND THE WAY OUT YET.'",
    ],
    burke: [
      "'BURKE. HOW ARE YOU DOING?'\n\n'WONDERFULLY,' BURKE SAYS. 'HAVE YOU SEEN THE MEDICAL BAY? THE INSTRUMENTS! I COULD DO SUCH WORK WITH THEM.'\n\nSQUISHY, BEHIND HIM, MAKES A NOISE THAT MIGHT BE HOPE OR MIGHT BE DREAD.",
    ],
    alan: [
      "'ALAN. HOW ARE YOU DOING?'\n\nALAN HAS A PANEL OFF THE WALL AND BOTH ARMS IN IT. 'THIS SHIP HAS A GRAV CORE THE SIZE OF THE WHOLE VILLAGE,' HE SAYS. 'I COULD LIVE IN HERE. I MIGHT.'\n\nHIS WRENCH SAYS SOMETHING RUDE ABOUT THE WIRING.",
    ],
  },
};

// ---- splitting the party ------------------------------------------------------

// At Soltaris, once the ship has docked: everyone is in one party or the
// other, each of one to four. Doug's brief (2026-12-21); the words are invented.
export const SPLIT = {
  title: 'SPLIT THE PARTY',
  about: 'TWO WAYS INTO THE CHAMBER. WHO GOES WHICH WAY?',
  groups: ['PARTY A', 'PARTY B'],
  go: 'SET OUT',
  goOff: 'EACH PARTY NEEDS ONE TO FOUR',
  hint: `${X}: PARTY A, PARTY B, OR LEADER`,
  // Thomas leads the party he is in; the other's leader carries the field crystal kit (DECK.kit).
  kit: "THE LEADER MANAGES THE GROUP'S CRYSTAL",
  leader: 'LEADER',
};

// Shown when the Orion reaches the shut-down line on the way to Cisguard.
export const LINE_PAGES = [
  "THE ORION SLOWS, SETTLES ONTO THE SAND, AND GOES DARK.\n\nSOMETHING AHEAD HAS REACHED OUT AND SWITCHED IT OFF. THE SCAPERS KNOW THE PARTY IS COMING.",
  "CISGUARD IS STILL A LONG WAY NORTH, AND THERE IS ONLY AN OLD ROAD.\n\nTHE PARTY WALKS.",
];

// Going through the gate after the first time, each way.
export const GATE = {
  toMolunis: ["THE GATE OPENS, AND THE PARTY STEPS THROUGH INTO THE CONCOURSE.\n\nTHE HAULER IS WHERE THEY LEFT IT."],
  toThrome: ["THE PARTY STEPS BACK THROUGH THE GATE INTO SAIGON, WHERE THE ORION IS WAITING."],
};

// Shown when someone is found in a ruin. The game adds one more page saying
// whether they joined the party or went to wait at the Village (see VILLAGE).
export const RESCUES = {
  malloc: {
    title: "MALLOC",
    pages: [
      "A MAN IS STUCK IN THE WALL. HALF OF HIM, ANYWAY. THE OTHER HALF IS INSIDE A SOLID STONE WALL, AND HIS SKIN RIPPLES WHERE THE TWO MEET.\n\nIT APPEARS HE HAS BEEN THERE SOME TIME, AND IS MORE EMBARASSED THAN CONCERNED.",
      "IT TAKES THE WHOLE PARTY, PULLING AND PRYING, BEFORE THE WALL LETS GO OF HIM AND HE SPILLS OUT ONTO THE STREET.\n\nTHERE IS A NUMBER ON HIS ARM: M-A110C.",
      "'THANKS. YOU CAN CALL ME MALLOC. THAT'S THE NAME ON THE ARM, NOT THE NAME I WAS BORN WITH -- I DON'T REMEMBER THAT ONE.\n\nARE THE RUMOURS TRUE, DO YOU TOLOWAYS FIGHT FOR KNOWLEDGE? IF SO, I WOULD BE PLEASED YOU JOIN YOU.'",
    ],
  },
  judas: {
    title: "JUDAS JENKINS",
    pages: [
      "THE LAST OF THE PROTOMAC FALLS, AND THE SHOOTING STOPS.\n\nBESIDE A CONTAINER IN THE WAREHOUSE, WHERE THERE WAS NOTHING A MOMENT AGO, A SKINNY MAN WITH LONG RED HAIR STANDS UP, RIFLE FIRST.",
      "'JUDAS JENKINS. S-S-SO GLAD TO S-SEE YOU. T-T-TWO DAYS THEY HAD ME IN HERE...\n\nANYWAY, ANY ENEMY OF THEIRS IS A F-F-FRIEND OF MINE. YOU MIGHT THINK ME SLOW FROM MY S-S-STUTTER BUT I'M QUICK ON THE DRAW.'",
    ],
  },
  burke: {
    title: "DR. BURKE SATERLEE",
    pages: [
      "BEHIND THE BARRICADE A SMALL, BALDING MAN IN A STAINED SURGEON'S COAT LOOKS UP FROM A WORKBENCH AND SQUINTS THROUGH THICK SPECTACLES.\n\nBESIDE HIM STANDS ANOTHER OF THE CREATURES. THIS ONE IS BIGGER, BUT REMAINS CALM.",
      "'ARE YOU ONE OF THE TECHNICIANS, I HAVE A COMPLAINT TO FILE ABOUT THE--\n\nWAIT, NO, YOU'RE NEW. WHAT'S THAT? A MAN IN RED? NO, ONLY MYSELF HERE AS FAR AS THE LIVING GO.'",
      "'AH BUT WHERE ARE MY MANNERS. DR. BURKE SATERLEE, AT YOUR SERVICE. THANK YOU FOR CLEARING THE WAY, THINGS GOT A BIT OUT OF HAND HERE.\n\nOH, YOU INTEND TO GET OUT OF THIS WRETCHED PLACE? THEN I MUST BE GOING WITH YOU. COME ALONG, SQUISHY, WE MUST CONDUCT MORE... EXPERIMENTS.'",
    ],
  },
  // In the Epsilon's jail. Alan seeing to the Village's grav vehicles is
  // from the chapter 1 notes and the session log; his talking wrench is
  // from his notes. Being taken for his hands, and the beacons, are invented.
  alan: {
    title: "ALAN ZACKARY",
    pages: [
      "THE SECOND GUARD GOES DOWN, AND THE TENT FALLS QUIET.\n\nIN THE CAGE AT THE BACK A YOUNG MAN IN STAINED COVERALLS IS ALREADY ON HIS FEET, PICKING THE LOCK WITH A WRENCH THAT IS TALKING HIM THROUGH IT.",
      "'ALAN ZACKARY, CAN'T BELIEVE I LIVE TO SEE THE TOLOWAYS AGAIN. REMEMBER, I KEPT THE VILLAGE FLYING? OH, YOU KNOW ABOUT THE PROTOMAC ATTACK... YEAH, THEY CAPTURED SOME OF US AND SOLD ME OFF TO THE EPSILON... THE OTHERS, I DON'T KNOW. I HOPE THEY'VE DONE BETTER THAN I HAVE.'",
      "THE WRENCH APPROXIMATES THE SOUND OF A THROAT CLEARING, AND IT COMES OUT LIKE A GRINDING OF GRAVEL.\n\n'A TOUCHING REUNION, BUT PERHAPS WE SHOULD GET MOVING BEFORE OTHERS ARRIVE?'\n\nTHERE IS NO ARGUMENT THERE.",
    ],
  },
};

// Going back to the abandoned Village while the ancient port is the
// objective: once, and only if the party does. Thomas fits a grav unit he
// salvaged to the Orion, which is faster from then on (he cannot have
// fallen by then: see beaconFound). Then, if Alan is on the
// roster and alive, he finds the bauble in his old room with the spring
// crystal in it; the last page is a function of whether he wears it (he
// does, if he wears nothing else) or it goes to the spares. Doug's brief
// (2026-11-22); the words are invented. Alan's talking wrench is from his
// notes (allies/Alan Zackary.txt).
export const VILLAGE_VISIT = {
  grav: [
    "'BACK ALREADY? GOOD. I HAVE BEEN THROUGH WHAT IS LEFT OF THE CONVOY, AND ONE OLD GRAV UNIT UNDER THE EXERNEV IS STILL SALVAGEABLE. MOSTLY.'",
    "'NOTHING HERE IS GOING ANYWHERE AGAIN, SO IT IS NO USE TO ANYBODY. WE MAY AS WELL PUT IT IN THE ORION.'\n\nBY THE TIME HE IS DONE THE ORION SITS A HAND HIGHER OFF THE SAND, AND PULLS AT ITS MOORING AS IF IT WANTS TO GO.\n\n'IT IS FASTER. I AM ALMOST CERTAIN IT IS FASTER.'",
  ],
  alanTitle: 'ALAN ZACKARY',
  alan: [
    "ALAN WANDERS OFF TO WHAT USED TO BE HIS ROOM. THE DOOR IS GONE, AND SO IS EVERYTHING WORTH TAKING. HE STANDS IN THE DOORWAY FOR A WHILE.",
    "THEN HE GETS DOWN ON HIS KNEES, REACHES UNDER THE BUNK, AND COMES UP WITH A LITTLE GLASS BAUBLE ON A CHAIN. THE LOOTERS NEVER LOOKED.\n\n'I MADE THIS. THERE IS CRYSTAL IN IT OF A KIND I NEVER SAW ANYWHERE ELSE. JUMP, AND AT THE TOP OF IT, JUMP AGAIN.'\n\n'HE BROKE BOTH ANKLES TESTING IT,' SAYS THE WRENCH.",
  ],
  alanWears: "HE HANGS IT ROUND HIS OWN NECK. 'FINDERS KEEPERS.'\n\nALAN WEARS THE SPRING CRYSTAL.",
  alanSpare: "'I HAVE ONE ALREADY,' HE SAYS, TAPPING THE CRYSTAL HE WEARS. 'SOMEBODY ELSE CAN BREAK THEIR ANKLES.'\n\nTHE SPRING CRYSTAL GOES WITH THE SPARES.",
  faster: 'THE ORION IS FASTER',   // on the Village's bottom line, after
};

// Shown when the party uses a terminal, by area. The area is cleared when
// the last page is turned, and the story's next beat follows.
export const TERMINALS = {
  cisguard: {
    title: "THE TERMINAL",
    pages: [
      "FLUID-FILLED TANKS CONTINUE UP THE WALLS, FURTHER THAN THE DIM LIGHT. IN EACH ONE A PERSON HANGS, THIN AS A BUNDLE OF STICKS, A CABLE IN THE BACK OF THE SKULL.\n\nNONE OF THEM REACT TO THE PARTY'S PRESENCE.",
      "ONE TERMINAL IS STILL LIT. A KEY IS TENTATIVELY PRESSED, AND FOR A LONG TIME NOTHING HAPPENS.\n\nTHEN LETTERS CRAWL ACROSS THE SCREEN, ONE AT A TIME.",
      "'PLEASE, WHILE YOU HAVE GOTTEN THROUGH OUR DEFENSES, WE HAVE LITTLE OF VALUE TO YOU, UNLESS YOU SEEK INFORMATION?'",
    ],
  },
  // The same terminal after the time skip. This is the first the party, or
  // the player, hears of how long it has been: months. Invented.
  cisguardAfter: {
    title: "THE TERMINAL",
    pages: [
      "MOST THE TANKS ARE BROKEN, WITH NO SIGN OF THE BODIES THEY ONCE HELD.\n\nHOWEVER, A FEW ARE STILL WHOLE. IN EACH OF THOSE A THIN SHAPE HANGS, UNMOVING, AS BEFORE.",
      "THE TERMINAL IS STILL LIT. THIS TIME THE LETTERS COME AT ONCE.\n\n'I REMEMBER YOU. YOU CAME TO ASK US ABOUT A TICKET SEVERAL MONTHS AGO.'",
      "MONTHS? THE PARTY STOOD IN THIS ROOM NOT LONG AGO AT ALL, BY THEIR RECKONING.",
      "'ONE BY ONE MY FRIENDS HAVE DEPARTED. THEY DID NOT SAY THEY WERE GOING, AND I DO NOT KNOW WHERE THEY WENT.\n\nI FEAR THEY ARE NO LONGER DREAMING, I WONDER WHAT HAS BECOME OF THEM?'\n\nTHE PARTY LOOKS AROUND, EXCHANGES NERVOUS GLANCES, AND SAYS THEY DON'T KNOW.",
      "'WELL, SO BE IT, I WILL AWAIT WHATEVER FATE IS IN STORE FOR ME, LIKE THE OTHERS.'",
    ],
  },
  // The crystal rack at the end of the barracks on Molunis. The vials it
  // gives are always the same (main.js, BARRACKS_VIALS), unidentified like
  // any other. Doug's brief (2026-12-21); the words are invented.
  barracks: {
    title: 'THE RACK',
    pages: [
      "AT THE FAR END OF THE BARRACKS STANDS A STEEL CABINET OF CRADLES, EACH ONE SHAPED TO HOLD A VIAL.\n\nITS DOOR HAS BEEN WRENCHED OFF ONE HINGE. NEARLY EVERY CRADLE IS EMPTY.",
      "WHOEVER EMPTIED IT WAS IN A HURRY. THE RACKS ON EITHER SIDE ARE STRIPPED BARE, AND THE FLOOR BENEATH THEM IS A DRIFT OF TORN BEDDING, BOOTS AND RATION TINS.\n\nTHE PARTY GETS DOWN AND STARTS DIGGING.",
      "SOMETHING GLINTS UNDER A FALLEN MATTRESS. THEN SOMETHING ELSE.\n\nFIVE VIALS OF CRYSTAL, KNOCKED LOOSE IN THE SCRAMBLE AND NEVER MISSED. NONE OF THEM ARE MARKED.",
    ],
  },
  // Malloc's file, at the end of the buried lab in the deep Sodam. The lights
  // are on once it has been read. See HATCH.
  mlab: {
    title: 'M-A110C',
    pages: [
      "MALLOC CROSSES THE LAST ROOM IN THE DARK WITHOUT BUMPING INTO ANYTHING. HE REACHES OUT TO THE WALL, AND THE LIGHTS COME ON.\n\n'IT TOOK ME AN HOUR TO FIND THAT SWITCH,' HE SAYS.",
      "A ROW OF OPERATING TABLES, THICK WITH DUST. ON ONE OF THEM THE DUST IS THINNER, IN THE SHAPE OF A MAN.\n\nBESIDE IT IS A CABINET OF SIXTEEN DRAWERS. HE GOES STRAIGHT TO THE THIRTEENTH.",
      "'M-A110C. MALE, THIRTIES. RESEARCH STAFF. EXPOSED IN THE REACTOR ACCIDENT, COMATOSE SINCE. TISSUE REGENERATES WITHOUT LIMIT. ORGANS REMOVED: ALL BUT THE LUNGS. THEY GREW NOTHING BACK. HE DID NOT NEED THEM.'",
      "'I WORKED HERE,' SAYS MALLOC. 'THESE WERE MY FRIENDS.'\n\nTHE OTHER FIFTEEN FILES ARE THINNER. WHAT HAPPENED TO HIM BY ACCIDENT WAS DONE TO THEM ON PURPOSE, WITH WHAT WAS TAKEN OUT OF HIM.",
      "THERE IS A NAME AT THE TOP OF THE PAGE. HE READS IT TWICE, MOVING HIS LIPS, AND SHUTS THE DRAWER ON IT.\n\n'NO,' HE SAYS. 'THAT ONE DIED ON THE TABLE. MALLOC WILL DO.'",
      "UNDER IT IS ONE MORE FILE, SHOVED IN CROOKED. M-A110D. THERE IS NOTHING IN IT BUT A STAMP ACROSS THE FIRST PAGE:\n\nTO BE FREED\n\nNOBODY EVER GOT ROUND TO IT.",
      "THERE ARE THREE VIALS OF CRYSTAL IN THE BOTTOM OF THE CABINET. MALLOC LEAVES THE LIGHTS ON.\n\nHE KEEPS A BUTTON OFF AN OLD LAB COAT.",
    ],
  },
  // The rack of garden tools at the end of the greenhouse on Molunis. The
  // party eats on the second page (main.js, `feast`), and the vial is for
  // Atlas's sword (GARDEN_VIAL). Doug's brief (2026-12-21); the words are invented.
  greenhouse: {
    title: 'THE GREENHOUSE',
    pages: [
      "THE FAR END OF THE GREENHOUSE IS A WALL OF GLASS, FOGGED GREEN FROM THE INSIDE. NO DOOR, NO MACHINE, NOTHING WORTH THE FIGHT.\n\n'WE CAME IN HERE,' SOMEBODY SAYS, 'FOR A GARDEN.'",
      "STILL, THE LAST BED IS HEAVY WITH FRUIT: SMALL, ORANGE AND SOUR, AND THE BEST THING ANY OF THEM HAS EATEN IN WEEKS.\n\nEVERYONE IN THE PARTY RECOVERS TWO HEALTH.",
      "ON THE WAY BACK, A RACK OF GARDEN TOOLS: HOES, RAKES, SHEARS, A PRUNING HOOK. ON ITS SHELF, TUCKED BEHIND A TROWEL, SITS A SINGLE VIAL OF CRYSTAL. IT IS NOT MARKED.",
    ],
  },
};

// The buried lab in the deep Sodam (main.js, "the buried lab"): at its hatch,
// with Malloc and without, and at his file without him. The file itself is
// under TERMINALS. Doug's brief (2026-12-21): only Malloc can open it, by
// phasing through, and the number on the door hints at him. What he was
// and what was done to him are from his backstory (players/Malloc.doc). The
// words are invented.
export const HATCH = {
  title: 'THE HATCH',
  shut: [
    "THE WIND HAS SCOURED THE SAND OFF A SLAB OF OLD CONCRETE, AND SET IN THE MIDDLE OF IT IS A STEEL HATCH, WIDE AS A CART.\n\nTHERE IS NO HANDLE, NO LOCK AND NO SEAM. NOTHING THE PARTY HAS SO MUCH AS SCRATCHES IT.",
    "THERE IS LETTERING UNDER THE GRIT:\n\nLAB M-A1\nSUBJECTS M-A1100 TO M-A110F\n\nBELOW THAT, SMALLER: OPENS FROM INSIDE ONLY.",
  ],
  // The party has met him, but he is not with them, or he has fallen.
  known: "M-A110C. THAT IS THE NUMBER ON MALLOC'S ARM.\n\nA DOOR THAT ONLY OPENS FROM THE INSIDE WOULD NOT BE MUCH TROUBLE FOR A MAN WHO WALKS THROUGH WALLS. HE OUGHT TO BE HERE.",
  // They never found him.
  unknown: "SOMEBODY LEANS AN EAR TO THE STEEL. FAR DOWN, SOMETHING SCRATCHES, AND STOPS.\n\nWHOEVER OPENS THIS WILL HAVE TO BE ON THE OTHER SIDE OF IT FIRST, AND NOBODY HERE CAN WALK THROUGH A DOOR.",
  opens: [
    "MALLOC BRUSHES THE GRIT OFF THE LETTERING WITH HIS SLEEVE.\n\nLAB M-A1\nSUBJECTS M-A1100 TO M-A110F\nOPENS FROM INSIDE ONLY\n\nHE LOOKS AT IT, THEN AT HIS ARM. M-A110C.",
    "'I KNOW THAT SMELL,' HE SAYS. 'I WOKE UP TO IT.'\n\nHE LAYS HIS PALM ON THE STEEL, AND THEN HIS PALM IS IN THE STEEL. 'LAST TIME I LEFT AN ARM BEHIND. NOBODY TALK TO ME.'",
    "HE SINKS THROUGH THE HATCH, SLOWLY, TO THE KNEES, THE CHEST, THE CHIN. THEN HE IS GONE.\n\nFOR A LONG WHILE THERE IS NOTHING. THEN BOLTS SLAM BACK, ONE AFTER ANOTHER, AND THE HATCH SWINGS UP ON THE DARK.",
    "'THE LIGHTS ARE OUT,' SAYS MALLOC, FROM BELOW. 'STAY CLOSE AND STAY TIGHT. I AM NOT ALONE DOWN HERE, AND THEY DON'T LIKE THE LIGHT.'",
  ],
  again: ["THE HATCH HAS SWUNG SHUT AGAIN. MALLOC SIGHS, AND SINKS INTO IT UP TO THE NECK.\n\n'IN THROUGH THE DOOR,' HE SAYS, 'LIKE ONCE BEFORE.' THE BOLTS SLAM BACK."],
  fileTitle: 'THE FILES',
  fileAlone: ["A CABINET OF FILES, SIXTEEN DRAWERS, EACH WITH A NUMBER. THE ONE MARKED M-A110C IS LOCKED.\n\nIT IS MALLOC'S TO OPEN, OR NOBODY'S. THE PARTY SHOULD COME BACK WITH HIM."],
};

// FREE, the boss of the buried lab (main.js, "the buried lab"): the next one
// after Malloc, and the joke is C's malloc and free. Doug's brief
// (2026-12-21); the words are invented.
export const FREE = {
  title: 'FREE',
  meets: [
    "THE DOOR DROPS SHUT BEHIND THE PARTY.\n\nAT THE FAR END OF THE ROOM A MAN SITS ON AN OPERATING TABLE, SWINGING HIS LEGS. THEN HE IS SITTING ON A NEARER ONE. HE DID NOT CROSS THE FLOOR.",
    "HE HAS MALLOC'S HAIR, AND NEAR ENOUGH MALLOC'S FACE. THE NUMBER ON HIS ARM HAS BEEN SCRATCHED OUT, AND FOUR LETTERS CUT ABOVE IT:\n\nFREE",
    "'YOU TOOK, AND YOU TOOK, AND YOU WALKED OUT,' HE SAYS, 'AND YOU NEVER GAVE ONE THING BACK.'\n\n'WHO ARE YOU?' SAYS MALLOC.\n\n'I COME AFTER YOU. I AM SUPPOSED TO.'",
  ],
  beaten: [
    "FREE IS ON HIS KNEES, AND HIS KNEES ARE IN THE FLOOR. HE FLICKERS.\n\nMALLOC HOLDS OUT A HAND. 'COME UP WITH US. IT'S DARK THERE TOO, BUT THERE'S MORE OF IT.'",
    "FREE TAKES THE HAND, LOOKS AT IT, AND SHAKES HIS HEAD.\n\n'LETTING GO,' HE SAYS, 'IS THE ONLY THING I WAS EVER FOR.' AND HE LETS GO, AND SINKS, SMILING, UNTIL THE FLOOR IS ONLY A FLOOR.",
  ],
  lifted: `A BEAD OF SILVER IS LEFT IN MALLOC'S PALM. IT SOAKS IN BEFORE ANYONE CAN STOP IT, AND NOBODY HAS TO TELL HIM WHAT IT IS.\n\n'PHASE CONTROL,' HE SAYS. 'SO THAT'S WHERE THEY PUT IT.'\n\nMALLOC WEARS THE PHASE CONTROL CRYSTAL: HOLD ${C}, AND NOTHING CAN TOUCH HIM.`,
  makesRoom: '\n\nWHAT HE WORE IN ITS PLACE GOES WITH THE SPARES.',
  // Malloc fell in the fight.
  beatenAlone: [
    "FREE IS ON HIS KNEES, AND HIS KNEES ARE IN THE FLOOR. HE LOOKS PAST THE PARTY FOR SOMEBODY WHO IS NOT STANDING THERE.\n\n'OH,' HE SAYS. 'THEN I AM LATE.' AND HE SINKS UNTIL THE FLOOR IS ONLY A FLOOR.",
    "HE HAS LEFT A BEAD OF SILVER BEHIND. IT SLIPS HALF THROUGH ANY HAND THAT PICKS IT UP.\n\nTHE PHASE CONTROL CRYSTAL GOES WITH THE SPARES. MALLOC WOULD KNOW WHAT TO DO WITH IT.",
  ],
};

// The vial from the greenhouse: a crystal for blades, which Thomas puts into
// Atlas's sword (main.js, "Atlas's sword"). Doug's brief (2026-12-21): only
// Thomas can tell what it is, he would throw it away, Atlas stops him, and
// it soaks into the sword. The words are invented.
export const GARDEN_VIAL = {
  found: 'FOR GARDEN TOOLS: 1',   // in the list of what was identified
  pages: [
    "'AND THIS ONE IS NO GOOD TO ANYBODY.' THOMAS HOLDS THE GREENHOUSE VIAL UP TO THE LIGHT. 'IT ISN'T MEANT FOR PEOPLE AT ALL. IT FORTIFIES AN EDGE: SHEARS, PRUNING HOOKS, THAT SORT OF THING. A GARDENER'S CRYSTAL.'\n\nHE DRAWS BACK HIS ARM TO THROW IT AWAY.",
    "ATLAS CATCHES HIS WRIST.\n\n'WILL IT WORK ON A SWORD?'",
    "THOMAS LOOKS AT THE VIAL, THEN AT THE SWORD, AND GUFFAWS.\n\n'...I SUPPOSE A SWORD IS A CUTTING IMPLEMENT. IT MIGHT. FINE. GO ON, THEN.'",
    "ATLAS TIPS THE VIAL OVER THE BLADE. THE CRYSTAL RUNS ALONG THE EDGE AND SINKS INTO THE STEEL, AND THE BLADE TAKES ON A FAINT BLUE GLOW THAT DOES NOT FADE.\n\nATLAS'S SWORD HITS HALF AGAIN AS HARD.",
  ],
  // Identified by Ryman, who cannot say what it is, or by Thomas with
  // nobody there for it: it stays with the unidentified crystal.
  ryman: "ONE VIAL RYMAN TURNS OVER AND OVER, THEN HANDS BACK. 'NOTHING I KNOW. THOMAS MIGHT.'",
  noAtlas: "ONE VIAL THOMAS SETS ASIDE. 'FOR CUTTING TOOLS, NOT PEOPLE. I'LL HANG ON TO IT FOR NOW.'",
};

// ---- the title, help and game over screens ------------------------------------

export const TITLE = {
  name: 'THROME',
  continue: 'CONTINUE',
  newGame: 'NEW GAME',
  newGameWarning: 'THIS ERASES THE SAVED GAME',
  // Chosen before a new game starts (difficulty.js).
  difficulty: 'DIFFICULTY',
  difficulties: {
    normal: { name: 'NORMAL', about: 'AS IT WAS MEANT TO BE PLAYED' },
    easy: { name: 'EASY', about: 'HALF DAMAGE TAKEN, MORE CRYSTAL FOUND' },
  },
  options: 'OPTIONS',
  back: 'BACK',
  hint: `${X} TO CHOOSE`,
  optionsHint: `${X} TO CHOOSE, ${Z} TO GO BACK`,
};

// The help screen, opened with H (or from a menu). Headings start with a
// colon; a line with a bar in it is a control and its keys. It scrolls, so
// it can be any length. `touch` is true when the page is being played by
// touch: the controls and anything said about the mouse differ.
export function help(touch) {
  const aimer = touch ? 'STICK' : 'MOUSE';
  return [
  ':CONTROLS',
  ...(touch ? [
    'MOVE|THE PAD ON THE LEFT',
    `ATTACK|${X}, THE STICK ON THE RIGHT`,
    `JUMP|${Z}, THE BUTTON BESIDE IT, OR UP`,
    `ABILITY|${C}, THE SMALL BUTTON OVER THAT`,
    'CROUCH|DOWN ON THE PAD',
    `MENU|${ENTER}, TOP RIGHT`,
    'AIM|DRAG THE STICK, OR TAP FOR THE NEAREST',
    'LOOK AHEAD|DRAG THE STICK TOWARD EITHER SIDE',
  ] : [
    'MOVE|ARROWS OR WASD',
    `ATTACK|${X}, SHIFT OR CLICK`,
    `JUMP|${Z}, SPACE OR UP`,
    `ABILITY|${C}, E OR RIGHT CLICK`,
    'CROUCH|DOWN OR S',
    `MENU|${ENTER} OR TAB`,
    'AIM|MOUSE',
    'LOOK AHEAD|MOUSE TOWARD EITHER SIDE',
  ]),
  `IN AN AREA, ${ENTER} SWAPS CHARACTER, ON THE GROUND. ON THE MAP IT OPENS A MENU: SWAP, HELP, MUSIC, SOUND, FULL SCREEN, AND THOMAS, WHEN HE IS IN THE PARTY.`,
  `EVERYWHERE ELSE, ${X} CHOOSES AND ${Z} GOES BACK. IN STORY TEXT, ${X} GOES ON AND ${Z} SKIPS THE REST. ON THE MAP IN A RAID, AND AT SOLTARIS, ${Z} CHANGES PARTY.`,
  ...(touch ? [] : ['ON THE KEYBOARD ONLY: H OPENS THIS HELP, M MUTES MUSIC AND SOUND, ESCAPE GOES BACK, AND R RELOADS THOMAS\'S SHOTGUN EARLY.']),
  'CROUCH ON THE GROUND TO TAKE COVER: LOWER, BEHIND A CRATE OR A WALL, SHOTS AIMED AT YOU HIT IT INSTEAD. CROUCHED, YOU CANNOT MOVE, ATTACK OR USE AN ABILITY, ONLY TURN. JASPER CROUCHES ON HIS PLATE WHILE HE FLIES DOWN, AND STAYS DOWN ON THE GROUND.',
  ':THE PARTY',
  'UP TO FOUR GO OUT. CHOOSE THEM, AND RAISE THE FALLEN, FROM THE ROSTER AT THE VILLAGE. ON MOLUNIS, THOMAS SEES TO CRYSTAL AT THE CONCOURSE. WITH HIM IN THE PARTY HE DOES IT WHEREVER YOU ARE, FOR THOSE WITH HIM: CHOOSE THOMAS FROM THE MAP\'S MENU.',
  'SOME CRYSTAL IS WORN: UP TO TWO VIALS EACH, HANDED OUT AT THE VILLAGE AND CHANGED THERE AS OFTEN AS YOU LIKE. IT MAKES ITS WEARER TOUGHER, FASTER OR HARDER TO HIT, OR GIVES THEM AN ABILITY. ONE OF THE TWO CAN BE AN ABILITY, NOT BOTH. THE FALLEN KEEP THEIRS UNTIL IT IS TAKEN BACK.',
  `SPRING CRYSTAL: JUMP, AND PRESS ${Z} AGAIN NEAR THE TOP TO SPRING UP FURTHER. TOO EARLY AND IT DOES NOT GO AS HIGH, TOO LATE AND NOTHING HAPPENS. ONCE TO A JUMP.`,
  `ABILITIES ARE ON ${C}. THE PUNCH THROWS WHAT IS IN FRONT INTO WHAT IS BEHIND IT. THE BARRIER STOPS SHOTS WHILE ${C} IS HELD, FOR A FEW SECONDS. TIME SENSE SLOWS EVERYTHING ELSE FOR THREE SECONDS, THEN RESTS FOR TWENTY. RAGE GIVES SEVEN SECONDS OF DOUBLE DAMAGE, MORE SPEED AND A HIGHER JUMP, AND A POINT OFF EVERY HIT, THEN LEAVES ITS WEARER SPENT ON THE GROUND FOR THREE, AND THERE IS NO SWAPPING OUT UNTIL IT IS OVER. THOMAS HAS THE PUNCH WITHOUT ANY CRYSTAL.`,
  `PHASE CONTROL CRYSTAL: HOLD ${C}, AND NOTHING TOUCHES MALLOC, FOR TEN SECONDS AT MOST. IT THEN RESTS FOR FIVE. HE IS SLOW MEANWHILE, CANNOT ATTACK, AND WALLS STILL STOP HIM. THERE IS ONLY ONE, AND SOMEBODY HAS IT. ANYONE CAN WEAR IT, BUT IT DOES NOTHING FOR THE REST OF THEM.`,
  'MALLOC COMES WEARING THE SAPPING CRYSTAL: EVERY ENEMY ITS WEARER KILLS HEALS THEM A POINT. IT IS THE ONLY HEALING AWAY FROM THE VILLAGE, AND THERE IS ONLY ONE.',
  `JASPER FLIES ON A PIECE OF SCRAP. HOLD ${X} TO LIFT DEBRIS OR A SMALL MACHINE, RELEASE TO THROW IT. A BIG MACHINE IS ONLY DRAGGED TOWARD HIM, AND A TOWER GUN IS HELD STILL AND CANNOT FIRE. MICHAEL STEERS HIS ARROWHEAD WITH THE ${aimer} FOR AS LONG AS ${X} IS HELD. THOMAS AND MALLOC SHOOT: THE SHOTGUN RELOADS WHEN IT IS EMPTY, AND THE NEEDLES GROW BACK ALL THE TIME, HALF AS FAST AS THEY FIRE. ATLAS SWINGS.`,
  `JUDAS: HOLD ${X} TO AIM. HE STAYS PUT UNTIL HE HAS FIRED, ON THE GROUND OR ON A WALL, AND CANNOT AIM IN THE AIR. MOVE INTO A WALL TWO CRATES HIGH OR MORE TO CLING TO IT, UP AND DOWN TO CLIMB, AWAY TO LET GO. ${Z} SPRINGS OFF IT, OR WITH UP OR DOWN HELD LEAPS ALONG IT. BURKE: SQUISHY FOLLOWS THE ${aimer}, JUMPS WHEN YOU PRESS ${X}, STOPS ANY SHOT THAT HITS HIM, AND HURTS WHATEVER PUSHES PAST HIM. SEND HIM IN FIRST.`,
  `ALAN THROWS HIS WRENCH AT THE ${aimer}. IT COMES BACK TO HIS HAND, AND HURTS WHATEVER IT PASSES THROUGH BOTH WAYS.`,
  'SOMEONE YOU RESCUE AFTER ONE OF THE PARTY HAS FALLEN TAKES THEIR PLACE, AND THE BODY GOES BACK TO THE VILLAGE.',
  ':AREAS',
  'REACH THE FAR END OF AN AREA TO CLEAR IT. AT THE CAMP, KILL EVERY RAIDER, THEN GO INTO THE OLD WOMAN\'S TENT. SAIGON GOES ON UNDERGROUND: DROP DOWN THE STAIRWELL. YOU CAN LEAVE SAIGON BY THE WAY YOU CAME IN AND COME BACK LATER, BUT IT STARTS AGAIN. RUINS ARE OPTIONAL: GRAB THE CACHE, OR FIND WHO IS INSIDE.',
  'THE PROTOMAC: SNIPERS LIE PRONE, OFTEN UP HIGH OR BEHIND A BARRICADE, AND FIRE ALONG A SIGHT LINE. THE ONES WITH BLADES COME FOR YOU, RAISE THE BLADE, THEN CUT: BACK OFF AS IT GOES UP, OR HIT THEM FIRST. THEY CLIMB WALLS AND THE FRONTS OF BUILDINGS, SO HIGH GROUND WILL NOT KEEP THEM OFF.',
  'OUT ON THE RED SAND, THE LABORATORY IS OPTIONAL TOO: SOMEONE IS INSIDE, PAST A GREAT MANY SLOW THINGS THAT TAKE A LOT OF KILLING.',
  'CISGUARD HAS NO FAR END. USE THE TERMINAL IN THE LAST ROOM. ITS MACHINES: THE BOX BOUNCES AS SOON AS IT SEES YOU, LEAPS WILDLY, AND HAS TO COOL AFTER. THE WHEELED ONE CLIMBS ANYTHING AND SHOCKS FROM CLOSE BY. THE BIG ONE IS SLOW, BUT FROM FURTHER OFF IT SHAKES, THEN CHARGES, FASTER AND FASTER: GET OUT OF THE WAY. IF IT HITS A WALL IT IS STUNNED, AND ITS ARMOUR IS NO USE: HIT IT THEN. UP CLOSE, DO NOT STAND UNDER ITS ARM.',
  'THE RED ROBES OF EPSILON: THE ONES WITH STAVES WALK IN AND STRIKE, AND ARE SLOW TO RAISE THE STAFF. THE OTHERS HANG BACK, FADE FROM SIGHT AND THROW SLOW RED BOLTS. A FADED ONE CAN STILL BE HIT, AND EACH HAS A FORCE FIELD THAT STOPS ONE HIT. THERE IS NO WAY OUT OF THAT FIGHT BUT TO WIN IT.',
  'IN THE EPSILON ENCAMPMENT YOU GO ON FOOT. FOOT PATROLS CATCH YOU AS THE BIKES DO: KILL MORE THAN HALF TO BREAK ONE. ONE THAT GETS AWAY ALERTS THE CAMP, AND SO DOES THE COMMAND POST: THEN THERE ARE MORE PATROLS, FASTER, AND THE WAY OUT IS HELD, AND HAS TO BE FOUGHT THROUGH. THE MARKED TENTS ARE OPTIONAL. IN ONE OF THEM THERE IS NO WAY OUT UNTIL BOTH GUARDS ARE DOWN.',
  'GAN, IN THE COMMAND POST, HANGS IN THE AIR AND THROWS BOLTS. WHEN HE FLICKERS BRIGHT HE IS ABOUT TO SWOOP AT WHERE YOU STAND: MOVE, THEN HIT HIM WHILE HE IS ON THE FLOOR. HIS FIELD STOPS ONE HIT, AND THEN HE VANISHES AND COMES BACK ON YOUR OTHER SIDE.',
  'OUT IN THE DEEP SODAM, WATCH FOR SAND CHURNING: SOMETHING UNDER IT IS MAKING FOR WHERE YOU WILL BE. WHEN IT STOPS AND SHAKES, TURN. IF IT SWALLOWS YOU, FIGHT THROUGH IT: ACID DRIPS FROM THE ROOF, THINGS LASH UP OUT OF THE FLOOR, AND THE SACS ON THE WALLS HOLD CRYSTAL OR ACID. THE WAY OUT IS THROUGH THE KNOT AT THE FAR END.',
  'THE BURIED HATCH IN THE SODAM IS OPTIONAL, AND NOT EVERYONE CAN OPEN IT: READ WHAT IS ON IT. INSIDE IT IS DARK. LOOK UP. WHEN A PAIR OF EYES FLARES, IT IS ABOUT TO SPIT. HURT ONE ENOUGH AND IT LOSES ITS GRIP AND FALLS. THE LAST OF THEM COMES AND GOES: WATCH FOR THE MOTES, AND EXPECT HIM WHERE YOU ARE NOT LOOKING. HE CANNOT GO UNTIL HE HAS FIRED: HIT HIM THEN.',
  `THE TOWER AT THE ANCIENT PORT GOES UP, NOT ALONG. CLIMB EACH FLIGHT OF STEPS AND JUMP UP THROUGH THE GRATING OVER THE TOP OF IT. DOWN AND ${Z} DROPS BACK THROUGH. NOTHING ON A FLOOR STIRS UNTIL YOU ARE ON IT. A GUN HANGS AT THE FAR END OF MOST HALLWAYS: GET BEHIND SOMETHING, OR DEAL WITH IT. THE HATCH AT THE TOP IS THE WAY OUT.`,
  'WALTER\'S FIELD SOAKS UP MOST OF EVERY HIT UNTIL HE ATTACKS: HIT HIM HARD THEN. WHEN HIS HAND GLOWS RED HE IS ABOUT TO TAKE YOUR BLOOD: GET A CRATE BETWEEN YOU, OR HIT HIM. JUMP HIS PURPLE RING OR YOUR CRYSTAL GOES DEAD FOR A WHILE. WHEN HE RAISES HIS HAND, FIRE COMES DOWN FROM THE SKY AND CREEPS TOWARD YOU: KEEP AHEAD OF IT. IT STOPS A STEP SHORT OF THE EDGE OF THE ROOF, AND OFF THE EDGE IS A LONG WAY DOWN. ONCE HE IS HURT HE FLIES, AND FOLLOWS YOU: STAND BETWEEN THE BLOOD HE THROWS. HE ALWAYS COMES DOWN KNIFE FIRST WHERE YOU WERE STANDING, AND IS OPEN FOR A MOMENT AFTER. HE LAUGHS WHEN ONE OF YOU FALLS. MAKE HIM PAY FOR IT.',
  'DRONES HANG BACK AND SHOOT. THEIR EMITTERS LIGHT UP JUST BEFORE THEY FIRE: MOVE.',
  'THE SPACEPORT IS HARD. ITS TOWER GUNS FIRE BURSTS AT WHOEVER THEY CAN SEE: A DECK OVERHEAD IS COVER, AND SO IS THE FOOT OF THE TOWER. DRONES KEEP COMING FROM BOTH SIDES UNTIL YOU REACH THE PAD, SO KEEP MOVING.',
  'RAIDERS: RUN THEIR BUGGIES DOWN ON THE MAP BEFORE ONE REACHES THE CONCOURSE. RED ARROWS POINT TO THEM. A FIGHT IS WON BY DESTROYING THE BUGGY. THE SOLDIERS KEEP THEIR DISTANCE AND FIRE IN BURSTS OF THREE. EACH HAS A FORCE FIELD THAT STOPS ONE HIT AND COMES BACK IN TWO SECONDS: HIT THEM AGAIN QUICKLY. NOW AND THEN ONE JETS UP OVER YOUR HEAD AND FIRES DOWN: KEEP MOVING. THE BUGGY ALSO LOBS SHELLS, FROM ANY DISTANCE. THE GROUND GLOWS RED WHERE ONE WILL LAND: GET OFF IT.',
  `ONCE THE SHIPS ARE DOWN, ${Z} ON THE MAP SENDS A SECOND PARTY OUT FROM THE CONCOURSE IN ANOTHER HAULER, MADE UP OF WHOEVER WAS WAITING THERE. ${Z} AGAIN GOES BACK AND FORTH BETWEEN THE TWO.`,
  `AT SOLTARIS THE PARTY SPLITS IN TWO FOR GOOD. ${Z} ON THE MAP GOES BACK AND FORTH BETWEEN THEM. ON THE SHIP'S BRIDGE ON THE WAY, ${X} READS A CONSOLE OR TALKS TO WHOEVER IS BESIDE YOU. WHEN THE PARTY SPLITS, THE LEADER OF THE PARTY WITHOUT THOMAS CARRIES THE FIELD CRYSTAL KIT: WITH THEM IN THE PARTY, THE MAP'S MENU HAS THEM HAND OUT CRYSTAL AND HEAL WITH IT, AS THOMAS DOES. ONLY THOMAS CAN IDENTIFY IT.`,
  `INSIDE SOLTARIS, A SWITCH OPENS A DOOR FOR THE OTHER PARTY, SO TAKE IT IN TURNS. KEEP OUT OF THE MOVING LIGHTS. IF EITHER PARTY IS LOST, SO ARE YOU. IN THE PASSAGES, A PANEL THAT RATTLES IS ABOUT TO OPEN: HIT IT AND IT JAMS. PIPES THAT GLOW ARE ABOUT TO BLOW, AND THEY HURT THE MACHINES TOO. A MACHINE THAT FALLS CAN BE MENDED BY THE LITTLE WHITE ONES: KEEP HITTING IT UNTIL IT IS GONE, OR GET THE MENDER FIRST. ONE THAT STOPS AND GLOWS BLUE IS CHARGING A BOLT: GET BEHIND SOMETHING, OR OUT OF ITS REACH. THE BIG ONES SHOCK ANYONE CLOSE, OVERHEAD TOO: BACK OFF WHEN THEY CRACKLE. SOME RUN ALONG THE CEILING TO WHERE YOU ARE HEADING, AND DROP: STOP, OR TURN BACK.`,
  'GENESIS IS BEHIND PLATES THAT GO ROUND IT: HIT IT THROUGH THE GAPS, OR HAVE JASPER TEAR ONE OFF. IT GROWS BACK IN A FEW SECONDS. DOTTED LINES ARE WHERE BEAMS ARE ABOUT TO BE. WHEN THE FLOOR SPARKS, GET OFF IT. IF THE WHOLE PARTY IS LOST THE NEXT GOES STRAIGHT IN, BUT GENESIS GETS BACK HALF OF WHAT IT HAD LOST.',
  ':THE MAP',
  `STEER THE ORION AND PRESS ${X} ON A PLACE TO ENTER. TRY TO AVOID PATROLS AND OTHER HAZARDS ON THE MAP.`,
  ':',
  'DEATH IS PERMANENT. LOSE EVERYONE AND IT IS OVER. THE GAME SAVES ON THE MAP.',
  ];
}

// The page around the canvas (index.html): the keyboard hint under it, what
// the page says when a phone is held upright, and the touch menu button.
// The touch buttons are labelled with the keys they stand for (KEY).
export const PAGE = { hint: 'H: help', turn: 'TURN YOUR PHONE SIDEWAYS', attack: X, jump: Z, ability: C, menu: ENTER };

export const HELP_BACK = `UP AND DOWN TO SCROLL. ${Z} TO GO BACK.`;

// Crystal a character wears (crystal.js). `name` is at most 10 letters: it
// goes beside a name in the lists and on the area's top line. `does` is one
// line under the assignment screen. `ryman` and `thomas` are what each says
// the first time one turns up. The wording is invented.
export const CRYSTAL_KINDS = {
  vitality: {
    name: 'VITALITY',
    does: 'FOUR MORE HEALTH',
    ryman: "VITALITY CRYSTAL.\n\nWHOEVER CARRIES IT CAN TAKE MORE THAN THEIR BODY SHOULD ALLOW. IT WILL NOT MEND THEM: IT ONLY GIVES THEM FURTHER TO FALL.",
    thomas: "VITALITY CRYSTAL. YOU CAN TAKE MORE PUNISHMENT WITH ONE OF THESE.\n\nI WORE ONE FOR A WEEK, I FELT MARVELLOUS! THAT IS, UNTIL I HAD TO GIVE IT BACK.",
  },
  haste: {
    name: 'HASTE',
    does: 'MOVES FASTER',
    ryman: "HASTE CRYSTAL. RUMOUR HAS IT EPSILON SCOUTS CAN CROSS OPEN GROUND FASTER THAN A BIKE WITH THESE.",
    thomas: "HASTE CRYSTAL. WHOEVER HAS IT IS QUICKER ON THEIR FEET.\n\nGIVE IT TO SOMEONE WHO RUNS TOWARD THINGS, JUST BE CAREFUL AROUND WALLS.",
  },
  ward: {
    name: 'WARD',
    does: 'STOPS ONE HIT, THEN RECHARGES',
    ryman: "A WARD. IT TURNS ASIDE ONE BLOW, BUT NEEDS TIME TO RECOVER.",
    thomas: "A WARD. IT STOPS ONE HIT DEAD.\n\nELDER JENKINS HAD ME TEST THE FIRST ONE WE FOUND, STILL HAVE THE SCAR FROM THE SECOND BLOW.",
  },
  armour: {
    name: 'ARMOUR',
    does: 'EVERY HIT HURTS A LITTLE LESS',
    ryman: "ARMOUR CRYSTAL. IT HARDENS THE SKIN OF WHOEVER CARRIES IT.\n\nEVERY BLOW LANDS A LITTLE SOFTER.",
    thomas: "ARMOUR CRYSTAL. THINGS HURT SLIGHTLY LESS.\n\nONLY SLIGHTLY, MIND YOU, I WANT TO BE CLEAR ABOUT THAT. THE LAST PERSON I GAVE ONE TO MISSED THAT PART.",
  },
  quiver: {
    name: 'QUIVER',
    does: 'HALF AS MANY SHOTS AGAIN: THOMAS, MALLOC',
    ryman: "QUIVER CRYSTAL. WHAT IS LOADED BESIDE IT GOES FURTHER THAN IT SHOULD: THREE SHOTS WHERE THERE WERE TWO.\n\nIT IS WASTED ON A SWORD. GIVE IT TO THOMAS, OR TO ANYONE ELSE WHOSE WEAPON RUNS DRY.",
    thomas: "QUIVER CRYSTAL. HALF AS MANY SHOTS AGAIN BEFORE YOU RUN OUT. IT ONLY HELPS A WEAPON THAT RUNS OUT, WHICH MEANS MINE. OR MALLOC'S, I SUPPOSE.\n\nI AM NOT SAYING WHO SHOULD GET IT. I AM ONLY STANDING HERE, WITH A SHOTGUN.",
  },
  punch: {
    name: 'PUNCH',
    does: `${C}: A BLAST THAT THROWS ENEMIES`,
    ryman: "FORCE CRYSTAL. IT STRIKES WHAT STANDS BEFORE YOU AND THROWS IT A DISTANCE.",
    thomas: "FORCE CRYSTAL. SAME AS THE ONE IN MY RING. IT KNOCKS WHATEVER IS IN FRONT OF YOU BACK.\n\nUSEFUL FOR PUTTING DISTANCE BETWEEN YOU AND YOUR ENEMIES.",
  },
  barrier: {
    name: 'BARRIER',
    does: `HOLD ${C} TO STOP SHOTS`,
    ryman: "BARRIER CRYSTAL. WE HAVE FOUGHT FOES WHO RAISE WALLS OF AIR WITH THESE.\n\nMAKES IT HARD TO ATTACK AROUND, THOUGH.",
    thomas: "BARRIER CRYSTAL. HOLD OUT YOUR HAND AND MOST SMALL ARMS ARE STOPPED COLD.\n\nBEARS MIGHT STILL GET THOUGH. YOU'VE SEEN THE BEARS, RIGHT?",
  },
  timesense: {
    name: 'TIME SENSE',
    does: `${C}: SLOWS EVERYTHING ELSE`,
    ryman: "TIME SENSE, A RARE ONE INDEED. IT EITHER SLOWS THE WORLD OR QUICKENS THE ONE WHO CARRIES IT, DEPENDING ON PERSPECTIVE.",
    thomas: "TIME SENSE. FOR A MOMENT EVERYTHING ELSE GOES SLOWLY AND YOU DO NOT.\n\nGREAT FOR PLAYING PRANKS ON PEOPLE, PROBABLY HAS SOME COMBAT UTILITY TOO.",
  },
  rage: {
    name: 'RAGE',
    does: `${C}: SEVEN SECONDS OF FURY, THEN SPENT`,
    ryman: "RAGE CRYSTAL. FOR A FEW BREATHS WHOEVER CARRIES IT HITS NEARLY TWICE AS HARD AND MOVES LIKE THE WIND.\n\nTHEN IT TAKES IT ALL BACK. DO NOT LET THE FIGHT STILL BE GOING WHEN IT DOES.",
    thomas: "RAGE CRYSTAL. SEVEN SECONDS OF BEING THE MOST DANGEROUS THING IN THE ROOM, THEN THREE ON YOUR KNEES WHEEZING.\n\nI TIMED IT. FROM THE FLOOR.",
  },
  // Found once, in Alan's old room (VILLAGE_VISIT), and never identified,
  // so only `name` and `does` are used.
  spring: {
    name: 'SPRING',
    does: `${Z} AGAIN AT THE TOP OF A JUMP`,
  },
  // Malloc's, worn when he joins (crystal.js), and never identified.
  sapping: {
    name: 'SAPPING',
    does: 'EACH KILL DRAINS A POINT OF HEALTH BACK',
  },
  // Lifted off FREE in the buried lab, and known at once (crystal.js).
  phase: {
    name: 'PHASE',
    does: `HOLD ${C}: NOTHING TOUCHES MALLOC`,
  },
  // Crystal that only the story gives (crystal.js, STORY_CRYSTAL): listed
  // with the rest, and not to be worn. Only `name` and `does` are used.
  anti: {
    name: 'ANTI-CRYSTAL',
    does: 'UNMAKES CRYSTAL. THOMAS HAS IT SEALED AWAY.',
  },
  beacon: {
    name: 'BEACON',
    does: 'COMPELS ONE TOWARD WHERE IT WAS MADE.',
  },
  // Found only in the barracks on Molunis (crystal.js).
  reflect: {
    name: 'REFLECT',
    does: 'ONE HIT IN FOUR GOES BACK TO WHERE IT CAME FROM',
    ryman: "REFLECT CRYSTAL. I HAVE ONLY EVER READ OF THESE.\n\nNOW AND THEN, WHAT IS AIMED AT WHOEVER CARRIES IT TURNS AROUND AND GOES BACK THE WAY IT CAME. SHOTS, BLADES, TEETH.",
    thomas: "REFLECT CRYSTAL. SOMETIMES WHAT HITS YOU HITS WHOEVER SENT IT INSTEAD.\n\nIT GLOWS YELLOW THE WHOLE TIME, SO DON'T EXPECT TO SNEAK UP ON ANYTHING. THEN AGAIN, WHEN DO WE EVER SNEAK?",
  },
  evasion: {
    name: 'EVASION',
    does: 'ONE HIT IN FOUR MISSES',
    ryman: "EVASION CRYSTAL. IT MOVES YOU A HAIR BEFORE YOU KNOW TO MOVE.\n\nNOT ALWAYS. BUT NOW AND THEN A SHOT THAT WAS YOURS WILL FIND ONLY AIR.",
    thomas: "EVASION CRYSTAL. SOMETIMES WHAT WAS GOING TO HIT YOU DOES NOT.\n\nOF COURSE NEVER WHEN YOU ACTUALLY NEED IT, AT LEAST IN MY EXPERIENCE.",
  },
};

// The ending's epilogue: it crawls up the sky over the last scene, a
// paragraph at a time, wrapped to `wrap` letters. The last entry is where it
// stops. Invented, and a placeholder: the story that leads here is not
// written yet.
export const ENDING = {
  wrap: 30,
  epilogue: [
    'THE NIGHTSTAR HELD THE SUN FOR A THOUSAND YEARS, AND THROME LIVED ON WHAT LITTLE IT LET FALL.',
    'THAT MORNING THE FLASHFIRES WENT OUT. THEY HAVE NOT COME BACK.',
    'PIECES OF THE SHELL FELL FOR DAYS, AND BURNED AWAY TO NOTHING HIGH ABOVE THE RUINS. THE TRIBES CAME OUT TO WATCH. A WORD HAD NOT SURVIVED UNTIL NOW FOR THE COLOUR OF THE SKY.',
    'THE CRYSTAL GREW QUIET. ONE BY ONE THE OLD MACHINES STOPPED ANSWERING. WHAT THE TRIBES CALLED MAGIC WAS LEAVING THE WORLD, THOUGH MANY WERE SORRY TO SEE IT GO.',
    'THE TOLOWAYS NEVER FOUND THE LIFE OF PLENTY THEIR BOOK PROMISED. THEY FOUND SOMETHING IT HAD NO PAGE FOR.',
    'THE VILLAGE STILL TRAVELS. IT STOPS MORE OFTEN NOW, AND FOR LONGER.',
    'IN THE SODAM, WHERE NOTHING HAD GROWN IN LIVING MEMORY, SOMETHING GREEN HAS COME UP THROUGH THE SAND.',
    'THE END',
  ],
};

export const GAME_OVER = {
  title: 'GAME OVER',
  caption: 'The efforts of the Toloways have failed, and Throme continues its descent into anarchy...',
  // When a raiding party reaches the concourse. The saved game is kept.
  concourse: 'The raiders have taken the concourse, and with it the Forge and the only gate home...',
  // When either party is lost at Soltaris. The saved game is kept.
  soltaris: 'One half of Soltaris has fallen silent, and nobody is left to answer the other...',
  prompt: `PRESS ${X}`,
};

// Under a story page while it is still being typed out.
export const STORY_PROMPT = `${X} TO GO ON`;

// ---- in an area -----------------------------------------------------------------

export const AREA = {
  override: 'OVERRIDE',       // over the console at the end of the way to each, inside Soltaris
  exit: 'EXIT',
  down: 'DOWN',                     // over the way down into the next stage
  help: 'HELP',                     // over someone waiting to be rescued
  cleared: 'CLEARED',               // under the area's name when it is cleared
  ruinsBanner: 'RUINS',
  terminal: 'TERMINAL',             // over a terminal that clears the area
  labBanner: 'THE LABORATORY',
  barracksBanner: 'THE BARRACKS',
  greenhouseBanner: 'THE GREENHOUSE',
  mlabBanner: 'LAB M-A1',
  file: 'FILES',                    // over Malloc's file, at the end of the buried lab
  rack: 'RACK',                     // over the barracks' crystal rack, which clears the area
  subwayBanner: 'THE SUBWAY',
  spaceportBanner: 'THE SPACEPORT',
  protomacLeft: (n) => `PROTOMAC LEFT: ${n}`,
  epsilonLeft: (n) => `EPSILON LEFT: ${n}`,   // in the fight that cannot be left
  burningRuinBanner: 'BURNING RUINS',
  landFirst: 'LAND FIRST',          // over someone who tried to swap in the air
  suppressed: 'CRYSTAL SUPPRESSED',  // over someone Walter's ring has reached (their worn crystal is off for a while)
  raging: 'NOT NOW',                // over someone who tried to swap in a rage, or spent after one
};

// The swap menu.
export const SWAP = {
  title: 'SWAP',
  fallen: (name) => `${name} HAS FALLEN`,
  down: (name) => `${name} IS HURT TOO BADLY`, // Thomas, while the story keeps him alive
};

// The menu start opens on the map.
export const PAUSE = {
  title: 'PAUSED',
  swap: 'SWAP CHARACTER',
  crystal: 'THOMAS: CRYSTAL',
  kit: (name) => `${name}: CRYSTAL KIT`, // while whoever carries the field crystal kit is in the party (and Thomas is not)   // while Thomas is in the party: what he does with crystal at a hub, wherever the party is
  help: 'HELP',
  // Music and sound effects, each as it stands; choosing one changes it.
  musicOn: 'MUSIC: ON',
  musicOff: 'MUSIC: OFF',
  soundOn: 'SOUND: ON',
  soundOff: 'SOUND: OFF',
  full: 'FULL SCREEN',
  window: 'LEAVE FULL SCREEN',
  hint: `${X} TO CHOOSE, ${Z} TO GO BACK`,
};

// ---- on the map -------------------------------------------------------------------

export const MAP = {
  wormSign: 'SOMETHING MOVES UNDER THE SAND',  // the first sign of the sandworm in the deep Sodam
  wormOut: 'OUT OF THE WORM',                  // back on the sand after fighting through it
  enter: `PRESS ${X} TO ENTER`,
  visit: `PRESS ${X} TO VISIT`,     // the Village
  gate: `PRESS ${X} TO TAKE THE GATE`,
  gateBroken: 'THE GATE IS DARK AND CRACKED',   // on Saigon, after the trip home
  cleared: 'CLEARED',
  pickedClean: 'PICKED CLEAN',      // a finished ruin
  // Lines shown briefly across the map.
  onTheMap: (place) => `${place} IS ON THE MAP`,
  villageMoved: 'THE VILLAGE HAS MOVED ON',
  gateOpen: 'THE GATE IN SAIGON IS OPEN',
  patrolBroken: 'PATROL BROKEN',
  ruinPickedClean: 'THE RUIN IS PICKED CLEAN',
  ruinEmptied: 'NOBODY ELSE IS LEFT IN THE RUIN',
  labEmptied: 'THE LABORATORY IS EMPTY OF THE LIVING',
  flashfire: 'FLASHFIRE',
  lineClosed: 'NOTHING ON YOUR MAP LIES THIS WAY',
  shipsLanding: 'SHIPS ARE LANDING',
  // The ships at the ancient port.
  shipsLeft: (n) => `SHIPS LEFT: ${n}`,       // under the objective while the party is after one
  shipEaten: 'THE WORM HAS TAKEN THE SHIP',
  lastShip: 'ONE SHIP LEFT. IT IS YOURS FOR THE TAKING',
  buggyEaten: 'THE WORM HAS TAKEN A GRAV BIKE',  // only ever at the port
  buggyBroken: 'GRAV BIKE DESTROYED',             // only ever at the port
  allAboard: 'EVERYONE IS ABOARD',
  raidBroken: 'RAIDING PARTY DESTROYED',
  raidersLeft: (n) => `RAIDERS LEFT: ${n}`,   // under the objective while the concourse is being defended
  // The second party, during a raid.
  dispatchHint: `${Z}: SEND A SECOND PARTY`,     // under that, while there is anyone at the concourse to send
  switchHint: `${Z}: THE OTHER PARTY`,           // and once they are out
  secondParty: 'A SECOND PARTY SETS OUT FROM THE CONCOURSE',
  thomasGoes: 'THOMAS TAKES UP HIS SHOTGUN AND GOES WITH THEM', // the second party, with Thomas in it
  otherParty: 'THE OTHER PARTY',
  otherCarriesOn: 'THE PARTY IS LOST. THE OTHER CARRIES ON.',
  splitUp: 'THE PARTY SPLITS IN TWO',             // at Soltaris, setting out
  hunted: 'SOMETHING IS COMING, FAST',          // the Epsilon's skiff has appeared
};

// ---- the Village ------------------------------------------------------------------

export const VILLAGE = {
  title: 'VILLAGE OF TOLOWAY',
  ryman: 'ELDER RYMAN',
  // The menu, and why an entry cannot be used right now.
  speak: 'SPEAK TO RYMAN',
  roster: 'PARTY ROSTER',
  rosterOff: 'NOBODY ELSE HAS JOINED',
  identify: 'IDENTIFY CRYSTAL',
  identifyOff: 'NO UNIDENTIFIED CRYSTAL',
  assign: 'ASSIGN CRYSTAL',
  assignOff: 'NO CRYSTAL TO ASSIGN',
  // The assignment screen: who wears what, and what is left to hand out.
  toAssign: 'TO ASSIGN',                    // in the list of what the party holds
  noCrystal: '-',                          // beside someone who wears none
  unused: (count) => `UNUSED CRYSTAL: ${count}`,
  assignHint: `${X} TO CHANGE THEIR CRYSTAL. ${Z} TO GO BACK.`,
  // The list of kinds that opens for whoever was picked.
  assignFor: (name) => `CRYSTAL FOR ${name}`,
  assignNothing: 'NONE',
  spareCount: (count) => `${count}`,
  worn: 'WORN',
  assignKindHint: `${X} TO PUT ON OR TAKE OFF. ${Z} TO GO BACK.`,
  ability: 'ABILITY',                       // beside a kind that is an ability: one of those at most can be worn
  tookOff: (name, kind) => `${name} TAKES OFF ${kind}`,
  noRoom: (name) => `${name} WEARS TWO ALREADY: TAKE ONE OFF`,
  assignHintFallen: `${X} TO TAKE IT BACK. ${Z} TO GO BACK.`,
  assignFallen: (name) => `${name} HAS FALLEN, AND HAS NONE TO TAKE BACK`,
  assignNone: 'THERE IS NONE TO GIVE',
  takenBack: (name, kind) => `${kind} TAKEN BACK FROM ${name}`,
  wearsIdle: (name, kind) => `${name} WEARS ${kind}. NOTHING HAPPENS`, // a kind that does nothing for them (crystal.js, worksOn)
  nowWears: (name, kind) => `${name} NOW WEARS ${kind}`,
  nowBare: (name) => `${name} WEARS NO CRYSTAL`,
  notWorn: (kind) => `${kind} IS NOT A CRYSTAL TO WEAR`,   // choosing one the story gave
  heal: 'HEAL',
  healNoCrystal: 'NO BIOMEDICAL CRYSTAL',
  healNobody: 'NOBODY IS WOUNDED',
  healHint: 'CHOOSE WHO TO HEAL OR RAISE', // under the list of who can be healed, the fallen included
  healNoReanimation: 'NO REANIMATION CRYSTAL', // nobody wounded, somebody fallen, nothing to raise them with
  healWhole: (name) => `${name} IS NOT WOUNDED`,
  leave: 'LEAVE',
  leaveOff: 'THE DRONES HOLD THE DOORS',  // at the concourse, until the Forge is reached
  toForge: 'ON TO THE FORGE',         // at the concourse, while the hall has still to be got through
  takeGate: 'THE GATE TO SAIGON',     // at the concourse, Molunis's hub. 18 letters at most, or it runs into the crystal list
  takeGateOff: 'NOT WHILE RAIDERS ARE COMING', // the gate cannot be taken while the concourse is being defended
  hauler: 'THE HAULER',               // under its picture at the concourse, when Thomas is not there
  ship: 'THE SHIP',                   // under its picture at Soltaris, when Thomas is not there
  field: 'THOMAS',                    // over the menu when Thomas sees to crystal out in the field
  back: 'BACK',                       // out of that menu
  thomas: 'THOMAS',                   // under his picture at the concourse
  orion: 'THE ORION',                 // under its picture at the abandoned Village, when Thomas is not there
  // Why Thomas cannot see to crystal at the concourse.
  thomasMissing: 'THOMAS IS NOT HERE',
  thomasFallen: 'THOMAS HAS FALLEN',
  thomasOut: 'THOMAS IS WITH THE OTHER PARTY',
  waiting: 'DEBRIEF WITH RYMAN',
  showThomas: 'HAVE THOMAS LOOK AT THE CRYSTAL',   // at the abandoned Village, with the Epsilon's crystal
  // What the party holds.
  unidentified: 'UNIDENTIFIED',
  biomedical: 'BIOMEDICAL',
  reanimation: 'REANIMATION',
  // Ryman identifying crystal. The vials are listed under the first line.
  // Each kind gets its page the first time it turns up, and never again.
  rymanIdentifies: 'LET ME SEE WHAT YOU HAVE BROUGHT.',
  found: (kind, count) => `${kind}: ${count}`,
  rymanOnBiomedical: "BIOMEDICAL CRYSTAL. CONSUMABLE, IT KNITS FLESH AND BONE. BRING YOUR WOUNDED TO ME AND I CAN ADMINISTER IT.",
  rymanOnReanimation: "REANIMATION CRYSTAL, RARE INDEED.\n\nIT CAN CALL THE FALLEN BACK INTO SERVICE, THOUGH THEY ARE NEVER QUITE THE SAME...",
  // What just happened.
  mended: (name) => `${name} IS MENDED`,
  rises: (name) => `${name} RISES WITH A SUDDEN SPASM AND GASP`,
  toCore: 'THE INNER CHAMBER',
  partyLost: 'THE PARTY IS LOST. ANOTHER MUST GO.',
  // Joining, from a rescue: the last page of it.
  joinsAfterRescue: (name) => `${name} JOINS THE PARTY.`,
  waitsAfterRescue: (name, place = 'THE VILLAGE') => `${name} IS RECRUITED, AND YOU INSTRUCT THEM TO WAIT AT ${place}.`, // `place` is the hub of the world they were found on
  // Someone in the party fell on the way: the one rescued takes their place, and the body goes back to the hub.
  replacesAfterRescue: (name, fallen, place = 'THE VILLAGE') => `${name} TAKES ${fallen}'S PLACE IN THE PARTY. ${fallen} IS CARRIED BACK TO ${place}.`,
};

// ---- the encampment ------------------------------------------------------------

// The Epsilon encampment (camp.js). Going in from Throme's map, once the
// beat's pages have been read, asks whether to raid it now or come back
// later. Inside, the armoury and the infirmary are gone into for their
// crystal: a page each. Doug's brief (2026-11-17); the words are invented.
export const CAMP = {
  title: 'THE ENCAMPMENT',
  question: 'THE FIELD SHIMMERS. GO IN NOW, OR COME BACK LATER?',
  raid: 'STAGE A RAID',
  wait: 'WAIT',
  hint: `${X} TO CHOOSE`,
  armoury: [
    "STAVES IN RACKS, ROBES FOLDED IN PILES, AND UNDER A BENCH A LOCKED BOX. INSIDE IT, WRAPPED IN CLOTH, THREE VIALS OF CRYSTAL: WHATEVER THE EPSILON FIGHT WITH.\n\nTHE PARTY TAKES ALL THREE.",
  ],
  infirmary: [
    "COTS IN ROWS, MOSTLY EMPTY, AND AT THE BACK A CHEST THAT HUMS FAINTLY. INSIDE, PACKED IN STRAW, SEVEN VIALS OF CRYSTAL.\n\nTHE PARTY TAKES THEM ALL.",
  ],
  alerted: 'THE CAMP IS ALERTED',     // a patrol got away: more of them, and faster
  leave: `PRESS ${X} TO LEAVE`,     // on the way out
  taken: 'TAKEN',                     // on the armoury or infirmary, once taken from
  jailEmptied: 'THE CELL STANDS EMPTY',
  jailBanner: 'THE JAIL',
  breakoutBanner: 'THE WAY OUT IS HELD',  // leaving once the camp is alerted
};

// Thomas at the concourse, doing for the party what Ryman does at the
// Village, and far less sure of it. Each list takes turns. A line on the
// roster or heal screen fits in 56 letters, names included. Invented.
export const THOMAS_LINES = {
  title: 'THOMAS ZACKARY',
  // Asked to come along, between the Forge and the raid.
  refuses: [
    "'THAT IS THE FORGE. THE ACTUAL FORGE. AND YOU WANT ME TO LEAVE IT?'",
    "'AND WHO WOULD PATCH YOU UP? ME. BADLY. FROM HERE.'",
    "'I WOULD ONLY SLOW YOU DOWN. AND BLEED ON THINGS.'",
    "'SOMEONE HAS TO MIND THE BAG. IT IS A VERY GOOD BAG.'",
  ],
  // At the abandoned Village, as its beat ends: he stays behind. Invented.
  stays: [
    "THOMAS WALKS THE LENGTH OF THE VILLAGE AND BACK, AND STOPS AT WHAT IS LEFT OF RYMAN'S DOOR.\n\n'GO ON WITHOUT ME. SOMEBODY SHOULD GO THROUGH ALL THIS PROPERLY, AND I AM THE ONLY ONE WHO KNOWS WHERE RYMAN HID THINGS. HE HID THEM FROM ME, MOSTLY.'",
    // Ryman's emergency crystal, found and added to what the party holds (main.js, HIDDEN_CRYSTAL). Doug's brief (2026-11-17).
    "HE IS GONE A LONG TIME. WHEN HE COMES BACK HE IS CARRYING A BUNDLE WRAPPED IN AN OLD ROBE.\n\n'UNDER THE FLOOR OF HIS VEHICLE. FOUR BIOMEDICAL AND TWO REANIMATION. HE KEPT THEM FOR AN EMERGENCY.'",
    "'HE WOULD NOT HAVE LIKED THIS. BUT I THINK EVEN RYMAN WOULD AGREE THAT THIS IS ONE.'\n\nTHE PARTY ADDS THEM TO WHAT IT CARRIES.",
    "'IF THERE IS ANYTHING WORTH SALVAGING, I WILL FIND IT. AND SOMEBODY SHOULD BE HERE, IF ANYONE COMES BACK.\n\nBRING ME YOUR CRYSTAL AND YOUR WOUNDED, THE SAME AS BEFORE. I WILL TRY NOT TO MAKE THEM WORSE.'",
  ],
  // Asked to come along from the abandoned Village.
  salvaging: [
    "'NOT YET. I HAVE ONLY DONE THE EASY HALF.'",
    "'SOMEBODY HAS TO BE HERE IF THEY COME BACK.'",
    "'I FOUND A KETTLE. I AM NOT LEAVING THE KETTLE.'",
    "'GO ON. I AM MORE USE TO YOU HERE. I KNOW, I WAS SURPRISED TOO.'",
  ],
  // Looking at unidentified crystal. The vials are listed under it.
  identifies: [
    'RYMAN DOES THIS BY LOOKING. I DO IT BY LOOKING, THEN GUESSING, THEN LOOKING AGAIN.',
    'HOLD IT TO THE LIGHT... NO, THE OTHER LIGHT. RIGHT. I AM FAIRLY SURE THESE ARE:',
    'IF I GET THESE WRONG, PLEASE TELL RYMAN IT WAS THE GATE. IT DOES THINGS TO CRYSTAL. PROBABLY.',
  ],
  // What each kind is for: once each, as with Ryman.
  onBiomedical: "BIOMEDICAL CRYSTAL. IT MENDS PEOPLE, SURPRISED YOU HAVEN'T COME ACROSS ANY YET.\n\nBRING ME SOMEONE HURT AND I'LL TRY AND WORK THEM UP WITH IT.\n\nWELL, THE CRYSTAL DOES MOST OF THE WORK. I JUST HOLD STILL AND TRY NOT TO SNEEZE.",
  onReanimation: "REANIMATION CRYSTAL, HATE THE STUFF. RYMAN ROUTINELY RAISED THE DEAD WITH THESE.\n\nI'VE ADMINISTERED IT ONCE AND STILL CAN'T MAKE EYE CONTACT WITH THE VICT-- UH, PATIENT.",
  // Healing someone with biomedical crystal.
  mended: [
    (name) => `${name} IS MENDED. THOMAS LOOKS SURPRISED.`,
    (name) => `${name} IS MENDED. THOMAS COUNTS THEIR FINGERS.`,
    (name) => `${name} IS MENDED. 'HEY, BETTER THAN LAST TIME.'`,
    (name) => `${name} IS MENDED. THOMAS CLAPS THEM ON THE SHOULDER.`,
  ],
  // Raising someone with reanimation crystal.
  raises: (name) => [
    "THOMAS LOOKS DOWN NERVOUSLY AT THE BODY AND TIPS THE VIAL. 'ALRIGHT, JUST LIKE LAST TIME, NOTHING TO WORRY ABOUT...' ",
    `${name} RISES WITH A SUDDEN SPASM AND GASP.\n\n'HA, LOOK AT THAT! WHAT? CAN'T I BE SURPRISED AT THE MIRACLE OF LIFE?'`,
  ],
};

// After the raid: Thomas at the Forge with the schematic crystal, and the
// screen where the party chooses what it makes with the vials left over.
// That the Forge makes an
// anti-crystal from the schematic is from docs/plot.md; the rest is invented.
export const FORGE = {
  title: 'THE FORGE',
  pages: [
    "'BEFORE WE GO. I WANT TO TRY SOMETHING.'\n\nTHOMAS TAKES THE VIAL OF SCHEMATIC CRYSTAL TO THE FORGE, AND TIPS IT INTO A RECEPTICLE OF THE CONSOLE THAT ASKED FOR SCHEMATICS.",
    "THE FORGE WAKES, AND WORKS, AND IS STILL AGAIN.\n\nSOMETHING SMALL AND DARK LIES IN ITS TRAY. THE CONSOLE HAS A NAME FOR IT: ANTI-CRYSTAL.",
    "THOMAS LOOKS AT IT FOR A LONG TIME, AND DOES NOT MAKE A JOKE.\n\n'NOBODY TOUCH THAT. I MEAN IT. IT UNMAKES CRYSTAL, AND EVERYTHING THAT RUNS ON CRYSTAL. PRETTY SURE HALF OF US ARE ONLY STILL STANDING BY THE POWER OF THE CRYSTAL RUNNING THROUGH OUR VEINS, AND I'D LIKE US TO CONTINUE DOING SO.'",
    "HE SEALS IT AWAY WITH GREAT CARE, AND BREATHES OUT.\n\n'IT SEEMS THERE'S SOME UNSPENT MATERIAL LEFT OVER IN THE FORGE. I THINK I CAN GET IT TO MAKE OTHER CRYSTAL, AS LONG AS IT IS A KIND WE HAVE SEEN. JUST TELL ME WHAT YOU WANT.'",
  ],
  // The screen: four charges, the first of them gone on the anti-crystal.
  left: (count, all) => `CHARGES LEFT: ${count} OF ${all}`,
  make: 'MAKE',                             // over the charges put into each kind
  have: 'HELD',                             // over how many of it the party has already
  held: (count) => `${count}`,
  antiFixed: 'THAT ONE IS SPENT',
  antiSays: "THE ANTI-CRYSTAL TOOK THE FIRST CHARGE.\n\n'THAT ONE STAYS AS IT IS.'",
  noneLeft: 'NO CHARGES LEFT. TAKE ONE BACK FIRST',
  unspent: (count) => count === 1 ? 'ONE CHARGE STILL TO USE' : `${count} CHARGES STILL TO USE`,
  commit: 'START THE FORGE',
  commitSays: "'ONCE IT STARTS, I CAN'T STOP IT. ARE YOU SURE THAT'S WHAT YOU WANT?'",
  hint: 'LEFT AND RIGHT TO CHANGE THE MIX',
  hintCommit: `${X} TO MAKE IT ALL`,
};

// The roster screen at a hub. The lines that name the place come in two:
// one for the Village, and one for the concourse on Molunis.
export const ROSTER = {
  partySize: (n, max) => `PARTY ${n} OF ${max}`,
  inParty: 'IN THE PARTY',
  atVillage: 'AT THE VILLAGE',
  atConcourse: 'IN THE CONCOURSE',
  aboard: 'ABOARD THE SHIP',          // at Soltaris
  inReserve: 'IN RESERVE',           // outside Genesis's chamber
  fallen: 'FALLEN',
  hintRaise: 'RAISE THEM UNDER HEAL',
  hintLeave: 'LEAVE AT THE VILLAGE',
  hintLeaveConcourse: 'LEAVE IN THE CONCOURSE',
  hintLeaveShip: 'LEAVE ABOARD THE SHIP',
  hintLeaveOuter: 'HOLD IN RESERVE',
  hintTake: 'TAKE ALONG',
  hintStays: 'ASK HIM ALONG',          // over Thomas, before he will go
  back: `${Z} TO GO BACK`,
  raiseUnderHeal: (name) => `${name} CAN BE RAISED UNDER HEAL`,  // picking someone fallen on the roster
  cannotRaise: (name) => `${name} CANNOT BE RAISED BY ANY AVAILABLE MEANS.`,
  nobodyToRaise: 'THERE IS NOBODY HERE WHO CAN RAISE THEM',  // at the concourse without Thomas
  lastOne: 'SOMEONE MUST VENTURE FORTH',
  full: 'THE PARTY IS FULL',
  stays: (name) => `${name} STAYS AT THE VILLAGE`,
  staysConcourse: (name) => `${name} STAYS IN THE CONCOURSE`,
  staysOuter: (name) => `${name} WAITS HERE, READY`,
  staysShip: (name) => `${name} STAYS ABOARD THE SHIP`,
  joins: (name) => `${name} JOINS THE PARTY`,
  withOther: 'WITH THE OTHER PARTY',          // someone out with the second party during a raid
  isWithOther: (name) => `${name} IS OUT WITH THE OTHER PARTY`,
};
