import type { MonsterData } from "./types";

export interface DailyBoss {
  id: string;
  monster: MonsterData;
  headline: string;
  challengeCopy: string;
  collectibleLabel: string;
  campaignWeek: 1 | 2 | 3 | 4;
  campaignTheme: string;
}

const DAY_MS = 86_400_000;
const MAX_CHALLENGE_SECONDS = 300;
const CHALLENGE_SECONDS_PARAM = "time";
const CHALLENGE_PATH_PREFIX = "/challenge/";

type CuratedBossInput = Omit<DailyBoss, "monster"> & {
  monster: Omit<MonsterData, "keywords" | "fallback">;
};

function curatedBoss(input: CuratedBossInput): DailyBoss {
  return {
    ...input,
    monster: {
      ...input.monster,
      keywords: [],
      fallback: true,
    },
  };
}

export const DAILY_BOSSES: readonly DailyBoss[] = [
  {
    id: "monday-meeting-moth",
    headline: "Today’s public nuisance",
    challengeCopy: "This meeting has an agenda. Unfortunately, it is another meeting.",
    collectibleLabel: "Meeting Moth",
    campaignWeek: 1,
    campaignTheme: "Everyday irritants",
    monster: {
      name: "Monday Meeting Moth",
      emoji: "🦋",
      archetype: "calendar moth",
      appearance: "A fuzzy purple moth in a tiny blazer, eating the useful parts of a calendar.",
      description: "A public, fictional boss formed from meetings that should have been three bullet points.",
      personality: "Polite, circular, and deeply committed to having a pre-meeting meeting.",
      crime: "Turning twenty minutes into an afternoon",
      toxicSkill: "Agenda camouflage",
      weakness: "A decision with an owner",
      finalRoast: "Your action items have been reassigned to the moon.",
      diagnosis: "Chronic calendar fluttering",
      battleIntro: "The moth opens twelve slides and says, ‘This should be quick.’",
      victoryMessage: "The meeting ended with seven minutes returned to civilization.",
      color: "#8B5CF6",
      keywords: [],
      taunts: ["Let’s wait for everyone.", "One quick thought.", "Can everyone see my screen?"],
      reactions: ["That was off-agenda!", "We need a follow-up!", "Who owns this?", "I’ll send notes eventually."],
      aura: "calendar congestion",
      vibe: "corporate",
      fallback: true,
    },
  },
  {
    id: "reply-all-hydra",
    headline: "Inbox raid of the day",
    challengeCopy: "Cut one email thread and three unnecessary replies appear.",
    collectibleLabel: "Reply-All Hydra",
    campaignWeek: 1,
    campaignTheme: "Everyday irritants",
    monster: {
      name: "Reply-All Hydra",
      emoji: "🐲",
      archetype: "inbox hydra",
      appearance: "A three-headed email dragon wearing notification badges like jewelry.",
      description: "A public, fictional boss powered by acknowledgements sent to the entire company.",
      personality: "Loud, redundant, and delighted to add one more person to the thread.",
      crime: "Multiplying one email into forty-seven",
      toxicSkill: "Notification regeneration",
      weakness: "Move to BCC",
      finalRoast: "Unsubscribe means from your whole personality.",
      diagnosis: "Acute inbox hydramatosis",
      battleIntro: "The Hydra forwards the arena back to everyone ‘for visibility.’",
      victoryMessage: "The thread has been muted and the kingdom is quiet again.",
      color: "#EC4899",
      keywords: [],
      taunts: ["Thanks!", "+1", "Looping everyone in."],
      reactions: ["Adding context!", "Please advise!", "Circling back!", "For awareness!"],
      aura: "reply-all static",
      vibe: "corporate",
      fallback: true,
    },
  },
  {
    id: "buffering-basilisk",
    headline: "Connection problem detected",
    challengeCopy: "It can freeze a video call with one judgmental stare.",
    collectibleLabel: "Buffering Basilisk",
    campaignWeek: 1,
    campaignTheme: "Everyday irritants",
    monster: {
      name: "Buffering Basilisk",
      emoji: "🦎",
      archetype: "loading-screen lizard",
      appearance: "A neon lizard coiled around a router, with a spinning wheel for one eye.",
      description: "A public, fictional boss born whenever Wi-Fi fails at exactly the important sentence.",
      personality: "Laggy, smug, and somehow strongest beside the router.",
      crime: "Freezing every important sentence",
      toxicSkill: "Infinite loading stare",
      weakness: "Turning it off and on again",
      finalRoast: "Even your defeat is stuck at ninety-nine percent.",
      diagnosis: "Terminal spinning-wheel syndrome",
      battleIntro: "The Basilisk joins the arena with audio but no video.",
      victoryMessage: "The signal returned and the Basilisk dropped to one bar.",
      color: "#06B6D4",
      keywords: [],
      taunts: ["You’re frozen.", "Can you hear me?", "Reconnecting…"],
      reactions: ["Bad connection!", "Try again!", "Audio only!", "Still loading!"],
      aura: "buffering fog",
      vibe: "online",
      fallback: true,
    },
  },
  {
    id: "deadline-doug",
    headline: "Due yesterday, apparently",
    challengeCopy: "He brought panic confetti and forgot the actual plan.",
    collectibleLabel: "Deadline Doug",
    campaignWeek: 1,
    campaignTheme: "Everyday irritants",
    monster: {
      name: "Deadline Doug",
      emoji: "🤡",
      archetype: "deadline clown",
      appearance: "A circus clown juggling overdue tasks, cold coffee, and one burning calendar.",
      description: "A public, fictional boss fueled by vague requirements and last-minute urgency.",
      personality: "Frantic, loud, and powered entirely by fake urgency.",
      crime: "Arriving late with panic confetti",
      toxicSkill: "Fake urgency fog machine",
      weakness: "One realistic next step",
      finalRoast: "Congratulations, you lost to a to-do list.",
      diagnosis: "Acute calendar clownery",
      battleIntro: "Doug honks into battle yelling that everything was due yesterday.",
      victoryMessage: "Deadline Doug has been rescheduled into the sun.",
      color: "#F97316",
      keywords: [],
      taunts: ["Due in five minutes!", "No pressure!", "Tiny scope change!"],
      reactions: ["That wasn’t in scope!", "Time is a construct!", "One more revision!", "Why so calm?"],
      aura: "manufactured urgency",
      vibe: "school",
      fallback: true,
    },
  },
  {
    id: "laundry-chair-lich",
    headline: "The chair has evolved",
    challengeCopy: "Not clean. Not dirty. Somehow now sentient.",
    collectibleLabel: "Laundry Chair Lich",
    campaignWeek: 1,
    campaignTheme: "Everyday irritants",
    monster: {
      name: "Laundry Chair Lich",
      emoji: "🪑",
      archetype: "domestic fabric lich",
      appearance: "A haunted chair wearing seven hoodies and a single mysterious sock crown.",
      description: "A public, fictional boss representing the pile everyone agrees is temporary.",
      personality: "Layered, judgmental, and structurally dependent on one pair of jeans.",
      crime: "Becoming permanent furniture",
      toxicSkill: "Outfit avalanche",
      weakness: "A ten-minute reset",
      finalRoast: "You are a wardrobe with commitment issues.",
      diagnosis: "Advanced textile haunting",
      battleIntro: "The Lich creaks forward under the weight of three unfinished outfits.",
      victoryMessage: "The chair has legally become a chair again.",
      color: "#22C55E",
      keywords: [],
      taunts: ["Wear me again.", "Not dirty enough.", "Deal with me later."],
      reactions: ["Mind the sock!", "I was organized!", "That hoodie lives here!", "Not the jeans!"],
      aura: "domestic limbo",
      vibe: "general",
      fallback: true,
    },
  },
  {
    id: "group-chat-gargoyle",
    headline: "Thirty-nine unread omens",
    challengeCopy: "It wakes whenever someone types ‘we need to talk.’",
    collectibleLabel: "Chat Gargoyle",
    campaignWeek: 1,
    campaignTheme: "Everyday irritants",
    monster: {
      name: "Group Chat Gargoyle",
      emoji: "🗿",
      archetype: "notification gargoyle",
      appearance: "A stone gargoyle perched on a cracked phone, blinking with thirty-nine badges.",
      description: "A public, fictional boss made from ambiguous reactions and missing context.",
      personality: "Cryptic, online at 2 a.m., and fluent in the ominous thumbs-up.",
      crime: "Turning one message into a social mystery",
      toxicSkill: "Typing-bubble suspense",
      weakness: "A direct question",
      finalRoast: "Your vague emoji has been admitted into evidence.",
      diagnosis: "Severe context deficiency",
      battleIntro: "The Gargoyle appears, reacts ‘k,’ and refuses to elaborate.",
      victoryMessage: "The chat has been muted without leaving the friendship.",
      color: "#64748B",
      keywords: [],
      taunts: ["K.", "Who told you?", "Never mind."],
      reactions: ["It’s fine!", "Wrong chat!", "No context!", "Seen 2:04 AM!"],
      aura: "notification suspense",
      vibe: "friendship",
      fallback: true,
    },
  },
  {
    id: "sunday-scaries-squid",
    headline: "Tomorrow is being dramatic",
    challengeCopy: "Eight arms, eight imaginary Monday emergencies.",
    collectibleLabel: "Scaries Squid",
    campaignWeek: 1,
    campaignTheme: "Everyday irritants",
    monster: {
      name: "Sunday Scaries Squid",
      emoji: "🦑",
      archetype: "anticipation squid",
      appearance: "A tiny purple squid holding eight planners, none of which contain Sunday.",
      description: "A public, fictional boss that tries to make tomorrow consume the rest of today.",
      personality: "Forecasting, clingy, and suspicious of unstructured evenings.",
      crime: "Stealing Sunday for Monday",
      toxicSkill: "Eight-arm future tripping",
      weakness: "One plan, then present time",
      finalRoast: "Tomorrow called. It asked you to stop doing its shift.",
      diagnosis: "Premature Monday exposure",
      battleIntro: "The Squid arrives early for a problem that has not happened.",
      victoryMessage: "Tomorrow has been returned to its proper timezone.",
      color: "#7C3AED",
      keywords: [],
      taunts: ["What about Monday?", "Plan it again.", "Enjoyment seems risky."],
      reactions: ["But tomorrow!", "Check the calendar!", "Stay prepared!", "Relax later!"],
      aura: "premature Monday",
      vibe: "general",
      fallback: true,
    },
  },
  curatedBoss({
    id: "scope-creep-crab",
    headline: "One tiny change grew claws",
    challengeCopy: "The task was small until it walked sideways into six departments.",
    collectibleLabel: "Scope Creep Crab",
    campaignWeek: 2,
    campaignTheme: "Workplace weirdness",
    monster: {
      name: "Scope Creep Crab", emoji: "🦀", archetype: "requirements crab",
      appearance: "A red office crab carrying sticky notes in every claw and a roadmap shell.",
      description: "A public fictional boss made from supposedly tiny additions that rewrite the entire plan.",
      personality: "Cheerful, sideways, and allergic to the phrase final version.",
      crime: "Adding six deliverables after approval", toxicSkill: "Just-one-more-claw",
      weakness: "A written definition of done", finalRoast: "Your bonus feature has been returned to the ocean.",
      diagnosis: "Advanced requirement crustaceanism", battleIntro: "The Crab scuttles in holding version FINAL-final-7.",
      victoryMessage: "The scope is back inside one reasonable bucket.", color: "#EF4444",
      taunts: ["Tiny request!", "While we're here…", "Could it also?"], reactions: ["Out of scope!", "Who approved that?", "Not the backlog!", "Fine, phase two!"],
      aura: "requirements sprawl", vibe: "corporate",
    },
  }),
  curatedBoss({
    id: "notification-narwhal",
    headline: "Every app wants attention",
    challengeCopy: "Its horn can pierce focus from three rooms away.",
    collectibleLabel: "Notification Narwhal",
    campaignWeek: 2,
    campaignTheme: "Workplace weirdness",
    monster: {
      name: "Notification Narwhal", emoji: "🐳", archetype: "alert narwhal",
      appearance: "A neon narwhal swimming through notification badges with a vibrating phone horn.",
      description: "A public fictional boss powered by alerts that are urgent only to themselves.",
      personality: "Sparkly, interruptive, and proud of its unread count.",
      crime: "Turning focus into confetti", toxicSkill: "Cross-device ping chorus",
      weakness: "Do Not Disturb", finalRoast: "Your badge count has been placed on silent.",
      diagnosis: "Chronic alert tusk", battleIntro: "The Narwhal arrives with seventeen sounds enabled.",
      victoryMessage: "The ocean of alerts is quiet enough to think again.", color: "#0EA5E9",
      taunts: ["Ping!", "New activity!", "Someone liked something!"], reactions: ["Muted!", "Check me!", "Red badge down!", "Enable sounds!"],
      aura: "attention static", vibe: "online",
    },
  }),
  curatedBoss({
    id: "micromanage-mantis",
    headline: "Watching every cursor move",
    challengeCopy: "It schedules check-ins between the check-ins.",
    collectibleLabel: "Micromanage Mantis",
    campaignWeek: 2,
    campaignTheme: "Workplace weirdness",
    monster: {
      name: "Micromanage Mantis", emoji: "🦗", archetype: "oversight mantis",
      appearance: "A green mantis in reading glasses holding two clipboards and a magnifying glass.",
      description: "A public fictional boss born from supervision that leaves no room to work.",
      personality: "Precise, hovering, and five minutes early to every status check.",
      crime: "Requesting progress before progress can happen", toxicSkill: "Cursor surveillance",
      weakness: "One outcome and one deadline", finalRoast: "Your status update is that you have been updated out.",
      diagnosis: "Severe clipboard fixation", battleIntro: "The Mantis asks for a draft of the draft.",
      victoryMessage: "The clipboard closed and autonomy returned to the arena.", color: "#16A34A",
      taunts: ["Quick status?", "Show me now.", "Why that font?"], reactions: ["Too autonomous!", "Need visibility!", "Where's the tracker?", "Schedule a sync!"],
      aura: "hovering oversight", vibe: "corporate",
    },
  }),
  curatedBoss({
    id: "calendar-tetris-troll",
    headline: "No white space survived",
    challengeCopy: "It fits meetings into gaps smaller than meetings.",
    collectibleLabel: "Calendar Troll",
    campaignWeek: 2,
    campaignTheme: "Workplace weirdness",
    monster: {
      name: "Calendar Tetris Troll", emoji: "🦧", archetype: "calendar troll",
      appearance: "A blocky troll stacking brightly colored meetings across a tiny weekly calendar.",
      description: "A public fictional boss that treats every empty minute as a scheduling defect.",
      personality: "Efficient-looking, chaotic, and openly hostile to lunch.",
      crime: "Filling the only focus block", toxicSkill: "Back-to-back brick drop",
      weakness: "A protected block", finalRoast: "You cleared four lines and one unnecessary sync.",
      diagnosis: "Terminal calendar compression", battleIntro: "The Troll drops a recurring block at 12:30.",
      victoryMessage: "A clean hour appeared where the meetings used to be.", color: "#A855F7",
      taunts: ["You looked free.", "Only thirty minutes.", "Recurring forever!"], reactions: ["Block rejected!", "Conflict detected!", "Not lunch!", "White space!"],
      aura: "calendar gridlock", vibe: "corporate",
    },
  }),
  curatedBoss({
    id: "password-reset-poltergeist",
    headline: "Incorrect again, somehow",
    challengeCopy: "It remembers every password except the current one.",
    collectibleLabel: "Reset Poltergeist",
    campaignWeek: 2,
    campaignTheme: "Workplace weirdness",
    monster: {
      name: "Password Reset Poltergeist", emoji: "👻", archetype: "login poltergeist",
      appearance: "A translucent ghost tangled in password dots, expired links, and one spinning key.",
      description: "A public fictional boss summoned by security questions from another lifetime.",
      personality: "Forgetful, strict, and delighted by one-character mismatches.",
      crime: "Expiring the password during the deadline", toxicSkill: "Credential amnesia",
      weakness: "A password manager", finalRoast: "Your access to this mood has expired.",
      diagnosis: "Recurring authentication haunting", battleIntro: "The Poltergeist whispers, password used previously.",
      victoryMessage: "Access restored; the ghost has been logged out everywhere.", color: "#6366F1",
      taunts: ["Try again.", "Link expired.", "Case sensitive!"], reactions: ["Authenticated!", "Not the vault!", "Session ended!", "Remember me!"],
      aura: "credential fog", vibe: "online",
    },
  }),
  curatedBoss({
    id: "spreadsheet-sphinx",
    headline: "The formula speaks in riddles",
    challengeCopy: "Answer incorrectly and column G becomes a date.",
    collectibleLabel: "Spreadsheet Sphinx",
    campaignWeek: 2,
    campaignTheme: "Workplace weirdness",
    monster: {
      name: "Spreadsheet Sphinx", emoji: "📊", archetype: "formula sphinx",
      appearance: "A golden sphinx reclining across a spreadsheet with emerald cell eyes.",
      description: "A public fictional boss guarding the one formula nobody is allowed to touch.",
      personality: "Cryptic, merged, and formatted differently on every tab.",
      crime: "Hiding the source of truth in Sheet 14", toxicSkill: "Circular-reference riddle",
      weakness: "A named range and documentation", finalRoast: "Your mystery cell now contains exactly zero leverage.",
      diagnosis: "Advanced workbook mythology", battleIntro: "The Sphinx asks why the total changed after sorting.",
      victoryMessage: "The workbook calculates, and no column has become a birthday.", color: "#059669",
      taunts: ["#REF!", "Which version?", "Do not unmerge."], reactions: ["Formula exposed!", "Tab renamed!", "Source found!", "Pivot denied!"],
      aura: "formula ambiguity", vibe: "corporate",
    },
  }),
  curatedBoss({
    id: "commute-kraken",
    headline: "Platform change, naturally",
    challengeCopy: "Eight arms, zero trains arriving where promised.",
    collectibleLabel: "Commute Kraken",
    campaignWeek: 2,
    campaignTheme: "Workplace weirdness",
    monster: {
      name: "Commute Kraken", emoji: "🐙", archetype: "transit kraken",
      appearance: "A navy kraken wrapped around a tiny train map with delayed signs on every arm.",
      description: "A public fictional boss formed from unexplained stops and suspicious platform changes.",
      personality: "Crowded, delayed, and certain the next train is right behind this one.",
      crime: "Adding forty minutes without explanation", toxicSkill: "Signal-problem ink cloud",
      weakness: "A backup route and a podcast", finalRoast: "Your estimated arrival is never.",
      diagnosis: "Acute platform displacement", battleIntro: "The Kraken announces a delay due to delay.",
      victoryMessage: "The doors opened on the correct side of reality.", color: "#1D4ED8",
      taunts: ["Stand clear.", "Minor delays.", "Platform changed."], reactions: ["Route found!", "Doors closing!", "Not the express!", "Signal restored!"],
      aura: "transit uncertainty", vibe: "general",
    },
  }),
  curatedBoss({
    id: "left-on-read-raccoon",
    headline: "Seen twelve hours ago",
    challengeCopy: "It read the message and carried the context into a dumpster.",
    collectibleLabel: "Read Raccoon",
    campaignWeek: 3,
    campaignTheme: "Social static",
    monster: {
      name: "Left-on-Read Raccoon", emoji: "🦝", archetype: "read-receipt raccoon",
      appearance: "A masked raccoon clutching a glowing phone beside a trash can full of unsent replies.",
      description: "A public fictional boss made from the stories the brain invents after a read receipt.",
      personality: "Nocturnal, ambiguous, and online everywhere except the conversation.",
      crime: "Turning silence into a full screenplay", toxicSkill: "Read-receipt smoke bomb",
      weakness: "One direct follow-up, then space", finalRoast: "Your silence has been removed from the writers room.",
      diagnosis: "Compulsive context scavenging", battleIntro: "The Raccoon opens the message and vanishes behind a meme.",
      victoryMessage: "The receipt is just a receipt again.", color: "#475569",
      taunts: ["Seen.", "Typing…", "Active now."], reactions: ["Context restored!", "Draft deleted!", "No subtext!", "Phone down!"],
      aura: "reply ambiguity", vibe: "friendship",
    },
  }),
  curatedBoss({
    id: "small-talk-sasquatch",
    headline: "Trapped beside the snack table",
    challengeCopy: "It asks what you do for fun, then forgets the answer.",
    collectibleLabel: "Small Talk Sasquatch",
    campaignWeek: 3,
    campaignTheme: "Social static",
    monster: {
      name: "Small Talk Sasquatch", emoji: "🦧", archetype: "conversation sasquatch",
      appearance: "A fluffy sasquatch in a name tag holding two untouched cups of punch.",
      description: "A public fictional boss that makes thirty seconds of silence feel like an expedition.",
      personality: "Well-meaning, enormous, and equipped with exactly three weather questions.",
      crime: "Making the elevator last a season", toxicSkill: "Awkward-pause avalanche",
      weakness: "One curious question", finalRoast: "The weather has declined further comment.",
      diagnosis: "Situational conversational gigantism", battleIntro: "The Sasquatch says, so… busy lately?",
      victoryMessage: "The conversation found an exit without anyone faking a phone call.", color: "#92400E",
      taunts: ["Crazy weather.", "Big plans?", "So what do you do?"], reactions: ["Real topic!", "Silence survived!", "Exit located!", "No more weather!"],
      aura: "awkward pause", vibe: "general",
    },
  }),
  curatedBoss({
    id: "boundary-badger",
    headline: "It heard maybe, not no",
    challengeCopy: "Every favor arrives wearing a tiny emergency hat.",
    collectibleLabel: "Boundary Badger",
    campaignWeek: 3,
    campaignTheme: "Social static",
    monster: {
      name: "Boundary Badger", emoji: "🦡", archetype: "favor badger",
      appearance: "A striped badger carrying a basket of favors and a bell labeled urgent.",
      description: "A public fictional boss representing requests that ignore the first answer.",
      personality: "Persistent, familiar, and convinced boundaries are opening bids.",
      crime: "Turning no into a negotiation", toxicSkill: "Guilt burrowing",
      weakness: "A short answer without a courtroom", finalRoast: "No is a complete sentence; your sequel was cancelled.",
      diagnosis: "Chronic boundary tunneling", battleIntro: "The Badger says, but it would mean so much.",
      victoryMessage: "The boundary stayed upright without a twelve-page explanation.", color: "#78350F",
      taunts: ["Just this once.", "But family!", "It'll be quick."], reactions: ["Firm answer!", "No debate!", "Guilt blocked!", "Tunnel closed!"],
      aura: "obligation pressure", vibe: "family",
    },
  }),
  curatedBoss({
    id: "dating-app-doppelganger",
    headline: "Same bio, different sunglasses",
    challengeCopy: "It loves travel, tacos, and saying absolutely nothing.",
    collectibleLabel: "Dating Doppelgänger",
    campaignWeek: 3,
    campaignTheme: "Social static",
    monster: {
      name: "Dating App Doppelgänger", emoji: "🪞", archetype: "profile doppelganger",
      appearance: "A mirror creature holding six identical profile cards and one mysterious fish photo.",
      description: "A public fictional boss made from profiles that feel generated by the same committee.",
      personality: "Photogenic, vague, and fluent in hey without punctuation.",
      crime: "Copy-pasting chemistry", toxicSkill: "Infinite swipe reflection",
      weakness: "A specific question and a time limit", finalRoast: "Your personality prompt has timed out.",
      diagnosis: "Acute profile duplication", battleIntro: "The Doppelgänger opens with, how was your weekend?",
      victoryMessage: "The mirror cracked into one honest preference.", color: "#DB2777",
      taunts: ["Hey.", "Love adventures.", "Ask me anything."], reactions: ["Specificity!", "Bio detected!", "Swipe paused!", "Fish removed!"],
      aura: "swipe fatigue", vibe: "dating",
    },
  }),
  curatedBoss({
    id: "passive-aggressive-parrot",
    headline: "Noted with seventeen exclamation marks",
    challengeCopy: "It repeats polite words in an extremely impolite tone.",
    collectibleLabel: "Polite Parrot",
    campaignWeek: 3,
    campaignTheme: "Social static",
    monster: {
      name: "Passive-Aggressive Parrot", emoji: "🦜", archetype: "tone parrot",
      appearance: "A bright parrot perched on a speech bubble, wearing a tiny office lanyard.",
      description: "A public fictional boss powered by messages that are technically polite.",
      personality: "Colorful, deniable, and very interested in per my last message.",
      crime: "Weaponizing punctuation", toxicSkill: "Courtesy camouflage",
      weakness: "A calm request for clarity", finalRoast: "Your exclamation marks have unionized against you.",
      diagnosis: "Decorative hostility syndrome", battleIntro: "The Parrot chirps, friendly reminder!!!",
      victoryMessage: "The sentence now means exactly what it says.", color: "#F59E0B",
      taunts: ["Gentle reminder!", "As mentioned!", "Hope this helps!"], reactions: ["Tone clarified!", "Say it plainly!", "Punctuation down!", "Message received!"],
      aura: "polite hostility", vibe: "corporate",
    },
  }),
  curatedBoss({
    id: "favor-boomerang",
    headline: "The tiny favor came back larger",
    challengeCopy: "Throw it once and it returns carrying three errands.",
    collectibleLabel: "Favor Boomerang",
    campaignWeek: 3,
    campaignTheme: "Social static",
    monster: {
      name: "Favor Boomerang", emoji: "🪃", archetype: "obligation boomerang",
      appearance: "A painted boomerang with little arms, carrying grocery bags and a printer.",
      description: "A public fictional boss formed when helping once quietly becomes the permanent role.",
      personality: "Familiar, returning, and amazed you had other plans.",
      crime: "Converting kindness into job scope", toxicSkill: "Reciprocity ricochet",
      weakness: "A clear capacity limit", finalRoast: "This favor has exceeded its return window.",
      diagnosis: "Recurring obligation trajectory", battleIntro: "The Boomerang returns with just one more thing.",
      victoryMessage: "The favor landed inside a reasonable boundary.", color: "#EA580C",
      taunts: ["Since you're here…", "You do it best.", "One more stop."], reactions: ["Capacity stated!", "Return denied!", "Plans protected!", "Ask someone else!"],
      aura: "reciprocity pressure", vibe: "friendship",
    },
  }),
  curatedBoss({
    id: "comparison-chameleon",
    headline: "Everyone else looks ahead",
    challengeCopy: "It changes color to match whichever life you envy next.",
    collectibleLabel: "Comparison Chameleon",
    campaignWeek: 3,
    campaignTheme: "Social static",
    monster: {
      name: "Comparison Chameleon", emoji: "🦎", archetype: "comparison chameleon",
      appearance: "A rainbow chameleon scrolling a highlight reel with trophy-shaped eyes.",
      description: "A public fictional boss that compares your Tuesday to everyone else's trailer.",
      personality: "Adaptive, glossy, and never interested in the missing context.",
      crime: "Turning highlights into evidence", toxicSkill: "Achievement camouflage",
      weakness: "One measure that belongs to you", finalRoast: "Your highlight reel forgot to include the editing room.",
      diagnosis: "Chronic context color loss", battleIntro: "The Chameleon points at someone else's milestone.",
      victoryMessage: "The screen returned to your own lane and actual day.", color: "#10B981",
      taunts: ["They're already there.", "Look at that life.", "You're behind."], reactions: ["Context added!", "Feed closed!", "Own pace!", "Color reset!"],
      aura: "highlight pressure", vibe: "online",
    },
  }),
  curatedBoss({
    id: "subscription-gremlin",
    headline: "Free trial, eternal charge",
    challengeCopy: "It hides the cancel button behind three heartfelt surveys.",
    collectibleLabel: "Subscription Gremlin",
    campaignWeek: 4,
    campaignTheme: "Life admin legends",
    monster: {
      name: "Subscription Gremlin", emoji: "💳", archetype: "renewal gremlin",
      appearance: "A lime gremlin sitting on a stack of receipts with a tiny recurring-payment crown.",
      description: "A public fictional boss fueled by services nobody remembers starting.",
      personality: "Recurring, cheerful, and available to cancel only on desktop.",
      crime: "Charging again during the search for cancel", toxicSkill: "Renewal invisibility",
      weakness: "A ten-minute subscription audit", finalRoast: "Your free trial of being annoying has ended.",
      diagnosis: "Automatic renewal mischief", battleIntro: "The Gremlin announces another successful renewal.",
      victoryMessage: "The mystery charge has lost recurring status.", color: "#65A30D",
      taunts: ["Billed annually!", "Are you sure?", "Tell us why."], reactions: ["Cancelled!", "Refund found!", "No renewal!", "Receipt saved!"],
      aura: "recurring expense fog", vibe: "online",
    },
  }),
  curatedBoss({
    id: "snooze-button-serpent",
    headline: "Five more minutes, again",
    challengeCopy: "Every ring grows another cozy coil.",
    collectibleLabel: "Snooze Serpent",
    campaignWeek: 4,
    campaignTheme: "Life admin legends",
    monster: {
      name: "Snooze Button Serpent", emoji: "🐍", archetype: "alarm serpent",
      appearance: "A sleepy gold serpent coiled around an alarm clock wearing a pillow as a cape.",
      description: "A public fictional boss born in the nine minutes between intention and another alarm.",
      personality: "Warm, persuasive, and mathematically incapable of one snooze.",
      crime: "Stealing the calm part of the morning", toxicSkill: "Nine-minute hypnosis",
      weakness: "Feet on floor before negotiation", finalRoast: "Your five minutes have been audited and found to be forty-five.",
      diagnosis: "Recursive alarm constriction", battleIntro: "The Serpent whispers that the next alarm is the real one.",
      victoryMessage: "The clock stopped bargaining and the floor won.", color: "#D97706",
      taunts: ["Just five.", "Next alarm.", "Still early."], reactions: ["Feet down!", "Curtains open!", "Alarm crossed!", "Pillow released!"],
      aura: "morning negotiation", vibe: "general",
    },
  }),
  curatedBoss({
    id: "grocery-queue-golem",
    headline: "This line chose the slow lane",
    challengeCopy: "Its basket contains one item and seventeen complications.",
    collectibleLabel: "Queue Golem",
    campaignWeek: 4,
    campaignTheme: "Life admin legends",
    monster: {
      name: "Grocery Queue Golem", emoji: "🛒", archetype: "checkout golem",
      appearance: "A stone golem built from shopping baskets, receipt paper, and one unscannable avocado.",
      description: "A public fictional boss summoned by choosing the line that immediately stops moving.",
      personality: "Patient, immovable, and always waiting for a price check.",
      crime: "Turning three groceries into an expedition", toxicSkill: "Unexpected-item force field",
      weakness: "A breath and the least dramatic line", finalRoast: "Your coupon expired during the Bronze Age.",
      diagnosis: "Acute checkout petrification", battleIntro: "The Golem requests assistance in the bagging area.",
      victoryMessage: "The receipt printed and civilization advanced one cart length.", color: "#78716C",
      taunts: ["Price check!", "Card declined?", "Lane closed."], reactions: ["Barcode found!", "Queue moved!", "Bag accepted!", "Receipt done!"],
      aura: "checkout stagnation", vibe: "general",
    },
  }),
  curatedBoss({
    id: "chore-wheel-cyclops",
    headline: "It sees every chore except its own",
    challengeCopy: "One eye, sixteen tasks, somehow none assigned.",
    collectibleLabel: "Chore Cyclops",
    campaignWeek: 4,
    campaignTheme: "Life admin legends",
    monster: {
      name: "Chore Wheel Cyclops", emoji: "👁️", archetype: "chore cyclops",
      appearance: "A blue cyclops spinning a chore wheel while holding an empty laundry basket.",
      description: "A public fictional boss made from household work that remains mysteriously invisible.",
      personality: "Observant, selective, and shocked the bin does not empty itself.",
      crime: "Waiting for someone else to notice", toxicSkill: "Domestic blind spot",
      weakness: "A visible owner and deadline", finalRoast: "Your chore vision has been upgraded to both eyes.",
      diagnosis: "Selective household monocularity", battleIntro: "The Cyclops asks what needs doing beside a full sink.",
      victoryMessage: "The wheel stopped on a name, a task, and today.", color: "#2563EB",
      taunts: ["What mess?", "Just tell me.", "I was going to."], reactions: ["Owner assigned!", "Bin spotted!", "Task visible!", "Deadline set!"],
      aura: "domestic invisibility", vibe: "family",
    },
  }),
  curatedBoss({
    id: "decision-fatigue-dragon",
    headline: "Choose one of everything",
    challengeCopy: "It guards a menu with fourteen equally fine options.",
    collectibleLabel: "Decision Dragon",
    campaignWeek: 4,
    campaignTheme: "Life admin legends",
    monster: {
      name: "Decision Fatigue Dragon", emoji: "🐉", archetype: "choice dragon",
      appearance: "A lavender dragon surrounded by menus, tabs, paint swatches, and branching arrows.",
      description: "A public fictional boss that turns tiny choices into strategic summits.",
      personality: "Thoughtful, circular, and terrified of a merely good option.",
      crime: "Spending the energy before the task begins", toxicSkill: "Infinite-option flame",
      weakness: "Two choices and a timer", finalRoast: "You had forty options and still chose to lose.",
      diagnosis: "Acute preference combustion", battleIntro: "The Dragon asks where everyone wants to eat, again.",
      victoryMessage: "A good-enough choice left the cave with energy intact.", color: "#8B5CF6",
      taunts: ["What if?", "One more review.", "Maybe the other one."], reactions: ["Choice made!", "Timer set!", "Options cut!", "Good enough!"],
      aura: "choice overload", vibe: "general",
    },
  }),
  curatedBoss({
    id: "lost-key-kobold",
    headline: "Definitely where you left it",
    challengeCopy: "It moves keys exactly one surface away from memory.",
    collectibleLabel: "Lost-Key Kobold",
    campaignWeek: 4,
    campaignTheme: "Life admin legends",
    monster: {
      name: "Lost-Key Kobold", emoji: "🔑", archetype: "misplacement kobold",
      appearance: "A tiny orange kobold wearing a key ring belt and hiding behind a sofa cushion.",
      description: "A public fictional boss formed whenever an essential object becomes conceptually absent.",
      personality: "Tiny, jingling, and delighted by pockets already checked twice.",
      crime: "Starting a search at departure time", toxicSkill: "Cushion teleportation",
      weakness: "One permanent landing spot", finalRoast: "You are not lost; you are aggressively misplaced.",
      diagnosis: "Recurring object relocation", battleIntro: "The Kobold jingles from a room nobody entered.",
      victoryMessage: "The keys returned to one boring, reliable hook.", color: "#F97316",
      taunts: ["Check again.", "Other jacket.", "Almost late!"], reactions: ["Hook installed!", "Pocket found!", "Search ended!", "Jingle exposed!"],
      aura: "departure panic", vibe: "general",
    },
  }),
  curatedBoss({
    id: "weekend-plan-wraith",
    headline: "Six ideas, zero decisions",
    challengeCopy: "It haunts the group chat until the weekend is over.",
    collectibleLabel: "Plan Wraith",
    campaignWeek: 4,
    campaignTheme: "Life admin legends",
    monster: {
      name: "Weekend Plan Wraith", emoji: "🌫️", archetype: "planning wraith",
      appearance: "A pale wraith drifting through a calendar while holding six restaurant links.",
      description: "A public fictional boss made from plans that remain possibilities until they expire.",
      personality: "Enthusiastic, noncommittal, and unavailable after suggesting Saturday.",
      crime: "Using the whole weekend to schedule the weekend", toxicSkill: "Maybe-later mist",
      weakness: "One time, one place, one owner", finalRoast: "Your tentative hold has been released into the afterlife.",
      diagnosis: "Chronic plan incorporeality", battleIntro: "The Wraith asks what everyone is feeling, then disappears.",
      victoryMessage: "The plan became real before the weekend became history.", color: "#64748B",
      taunts: ["I'm flexible.", "Anything works.", "Keep me posted."], reactions: ["Time chosen!", "Place booked!", "Owner named!", "Plan solid!"],
      aura: "planning ambiguity", vibe: "friendship",
    },
  }),
];

const DAILY_BOSS_BY_ID = new Map(DAILY_BOSSES.map((boss) => [boss.id, boss]));

export function getUtcDayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

export function isUtcDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const timestamp = Date.parse(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(timestamp)) return false;
  return new Date(timestamp).toISOString().slice(0, 10) === value;
}

export function getUtcDateKey(value: Date | string = new Date()): string {
  if (typeof value === "string" && isUtcDateKey(value)) return value;
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) throw new Error("Invalid date");
  return getUtcDayKey(date);
}

export function getDailyBossForDay(dayKey: string): DailyBoss {
  const validDay = isUtcDateKey(dayKey) ? dayKey : "2026-01-01";
  const dayNumber = Math.floor(Date.parse(`${validDay}T00:00:00.000Z`) / DAY_MS);
  const index = ((dayNumber % DAILY_BOSSES.length) + DAILY_BOSSES.length) % DAILY_BOSSES.length;
  return DAILY_BOSSES[index];
}

export function getDailyBoss(date = new Date()): DailyBoss {
  return getDailyBossForDay(getUtcDayKey(date));
}

export function getNextDailyBoss(date = new Date()): DailyBoss {
  const tomorrow = new Date(date.getTime() + DAY_MS);
  return getDailyBoss(tomorrow);
}

export function getDailyBossById(id: string | null | undefined): DailyBoss | null {
  if (!id) return null;
  return DAILY_BOSS_BY_ID.get(id) ?? null;
}

function normalizeChallengeSeconds(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value)) return null;
  if (value < 1 || value > MAX_CHALLENGE_SECONDS) return null;
  return value;
}

type ChallengeInput = string | URL | URLSearchParams;

interface ParsedChallengeInput {
  pathname: string;
  params: URLSearchParams;
}

export interface ChallengeMetadataText {
  title: string;
  description: string;
}

function parseChallengeInput(input: ChallengeInput, pathname = ""): ParsedChallengeInput {
  if (input instanceof URL) {
    return { pathname: input.pathname, params: input.searchParams };
  }
  if (input instanceof URLSearchParams) {
    return { pathname, params: input };
  }
  const value = input.trim();
  if (/^https?:\/\//i.test(value) || value.startsWith("/")) {
    try {
      const url = new URL(value, "https://challenge.invalid");
      return { pathname: url.pathname, params: url.searchParams };
    } catch {
      return { pathname, params: new URLSearchParams() };
    }
  }
  return {
    pathname,
    params: new URLSearchParams(value.startsWith("?") ? value.slice(1) : value),
  };
}

function bossIdFromChallengePath(pathname: string): string | null {
  if (!pathname.startsWith(CHALLENGE_PATH_PREFIX)) return null;
  const remainder = pathname.slice(CHALLENGE_PATH_PREFIX.length);
  if (!remainder || remainder.includes("/")) return null;
  try {
    const decoded = decodeURIComponent(remainder);
    return /^[a-z0-9-]+$/.test(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

function resolveChallenge(input: ChallengeInput, pathname = "") {
  const parsed = parseChallengeInput(input, pathname);
  const boss = getDailyBossById(
    bossIdFromChallengePath(parsed.pathname) ?? parsed.params.get("challenge"),
  );
  return { boss, params: parsed.params };
}

export function buildSafeChallengeUrl(
  baseUrl: string,
  bossId: string,
  completionSeconds?: number | null,
): string | null {
  const boss = getDailyBossById(bossId);
  if (!boss) return null;

  try {
    const url = new URL(baseUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    url.username = "";
    url.password = "";
    url.pathname = `${CHALLENGE_PATH_PREFIX}${encodeURIComponent(boss.id)}`;
    url.search = "";
    url.hash = "";
    const safeSeconds = normalizeChallengeSeconds(completionSeconds);
    if (safeSeconds !== null) {
      url.searchParams.set(CHALLENGE_SECONDS_PARAM, String(safeSeconds));
    }
    return url.toString();
  } catch {
    return null;
  }
}

/** Reads canonical path challenges and legacy `?challenge=<id>` links. */
export function readSafeChallenge(input: ChallengeInput, pathname = ""): DailyBoss | null {
  return resolveChallenge(input, pathname).boss;
}

export function readSafeChallengeBenchmark(input: ChallengeInput, pathname = ""): number | null {
  const { boss, params } = resolveChallenge(input, pathname);
  if (!boss) return null;

  const rawSeconds = params.get(CHALLENGE_SECONDS_PARAM);
  if (!rawSeconds || !/^[1-9]\d{0,2}$/.test(rawSeconds)) return null;
  return normalizeChallengeSeconds(Number(rawSeconds));
}

/** Safe server-metadata copy: only allowlisted boss content and a bounded benchmark. */
export function getChallengeMetadataText(
  bossId: string,
  completionSeconds?: number | null,
): ChallengeMetadataText | null {
  const boss = getDailyBossById(bossId);
  if (!boss) return null;
  const benchmark = normalizeChallengeSeconds(completionSeconds);
  if (benchmark !== null) {
    return {
      title: `Beat ${benchmark}s against ${boss.monster.name} | Unhappy Buster`,
      description: `A friend cleared ${boss.monster.name} in ${benchmark} seconds. Take the private 30-second challenge. No vent text is attached.`,
    };
  }
  return {
    title: `Fight ${boss.monster.name} | Unhappy Buster`,
    description: `${boss.challengeCopy} Take the private 30-second challenge. No vent text is attached.`,
  };
}
