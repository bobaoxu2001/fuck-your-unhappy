export interface SceneConfig {
  id: string;
  label: string;
  emoji: string;
  tone: string;
  bgClass: string;
  hitTexts: readonly string[];
  flavorTexts: readonly string[];
  particles: readonly string[];
}

export const SCENES: readonly SceneConfig[] = [
  {
    id: "office",
    label: "Office",
    emoji: "🏢",
    tone: "workplace frustration",
    bgClass: "scene-office",
    hitTexts: [
      "EMOTIONAL DAMAGE",
      "MEETING OVERLOAD",
      "CIRCLE BACK SMASH",
      "SLACK ATTACK",
      "INBOX ZERO'D",
      "SYNERGY STRIKE",
      "DEADLINE CRUSH",
      "HR VIOLATION",
    ],
    flavorTexts: [
      "Middle management felt that one",
      "That email chain is OVER",
      "Meeting adjourned... permanently",
      "Performance review: DESTROYED",
    ],
    particles: ["📎", "💼", "📊", "🔔", "📧", "☕"],
  },
  {
    id: "classroom",
    label: "Classroom",
    emoji: "🏫",
    tone: "school / exam stress",
    bgClass: "scene-classroom",
    hitTexts: [
      "POP QUIZ PAIN",
      "HALL PASS REVOKED",
      "CHALK STRIKE",
      "EXAM BONK",
      "GRADE GOBLIN",
      "HOMEWORK HAVOC",
      "TEACHER'S NIGHTMARE",
      "BELL RINGER",
    ],
    flavorTexts: [
      "That test didn't stand a chance",
      "Extra credit: CHAOS",
      "Class dismissed... forever",
      "Straight A's in destruction",
    ],
    particles: ["📝", "📚", "✏️", "🎒", "📐", "🍎"],
  },
  {
    id: "home",
    label: "Home",
    emoji: "🏠",
    tone: "domestic chaos",
    bgClass: "scene-home",
    hitTexts: [
      "DOMESTIC CHAOS",
      "CLEANUP STRIKE",
      "SLIPPER JUSTICE",
      "HOUSEHOLD HAVOC",
      "CHORE WARFARE",
      "DISH DESTRUCTION",
      "LAUNDRY RAGE",
      "REMOTE CONTROL",
    ],
    flavorTexts: [
      "The dishes are DONE",
      "The chore chart has been notified",
      "Chore list: OBLITERATED",
      "Passive-aggressive note SENT",
    ],
    particles: ["🧹", "🍳", "🛋️", "🧦", "📺", "🩴"],
  },
  {
    id: "after-hours-office",
    label: "After Hours",
    emoji: "🌆",
    tone: "late workplace glow",
    bgClass: "scene-after-hours",
    hitTexts: ["LOG OFF!", "LIGHTS OUT!", "OVERTIME DENIED!", "CALENDAR CLOSED!"],
    flavorTexts: ["The laptop finally shut", "Tomorrow can wait"],
    particles: ["🌆", "💡", "📴", "🌙"],
  },
  {
    id: "midnight-home",
    label: "Midnight Home",
    emoji: "🌙",
    tone: "quiet domestic reset",
    bgClass: "scene-midnight-home",
    hitTexts: ["QUIET HOURS!", "DOOMSCROLL DENIED!", "PILLOW FORT!", "LIGHTS LOW!"],
    flavorTexts: ["The house exhaled", "Tomorrow stayed outside"],
    particles: ["🌙", "✨", "🛋️", "💤"],
  },
  {
    id: "subway",
    label: "Subway",
    emoji: "🚇",
    tone: "commute chaos",
    bgClass: "scene-subway",
    hitTexts: ["NEXT STOP: PEACE!", "DELAY DEFEATED!", "COMMUTE COUNTER!", "DOORS CLOSING!"],
    flavorTexts: ["The platform got quieter", "One stop closer to done"],
    particles: ["🚇", "🎫", "🗺️", "🚪"],
  },
  {
    id: "moon-office",
    label: "Moon Office",
    emoji: "🌕",
    tone: "surreal executive calm",
    bgClass: "scene-moon-office",
    hitTexts: ["LUNAR LAYOFF!", "GRAVITY-FREE BOUNDARY!", "MOON MEMO!", "ORBITAL BONK!"],
    flavorTexts: ["The meeting left orbit", "No Wi-Fi, no follow-up"],
    particles: ["🌕", "🛰️", "✨", "📎"],
  },
] as const;

export function getScene(id: string): SceneConfig {
  return SCENES.find((s) => s.id === id) ?? SCENES[0];
}
