/**
 * ============================================================================
 *  EDITABLE BIRTHDAY EXPERIENCE CONFIG
 *  Edit every name, date, joke, photo URL, message, and music link right here!
 *  Tone: Warm, funny, best-friend energy (strictly friendly, non-romantic).
 * ============================================================================
 */

export interface PhotoItem {
  /** Replace with your own photo URL or local path in /public/photos/... */
  url: string;
  /** Short funny or warm caption shown under the photo */
  caption: string;
  /** CSS gradient fallback automatically shown if an image fails to load */
  fallbackGradient: string;
}

export interface FriendMessage {
  name: string;
  message: string;
}

export interface BirthdayConfig {
  /** Your best friend's name (also formed by 3D stars in Chapter 2!) */
  friendName: string;
  /** Your name (shown on credits and final letter signature) */
  myName: string;
  /** Format: YYYY-MM-DD (used in Chapter 2 subtitle: "A star was born on ...") */
  birthdayDate: string;
  /** Format: YYYY-MM-DD (the date your friendship officially began) */
  friendsSince: string;
  /** 4 playful, warm opening lines typed one by one in Chapter 1 */
  openingLines: [string, string, string, string];
  /** The five local photos shown in the Memory Gallery. */
  photos: PhotoItem[];
  /** Birthday notes from the friend group for upcoming chapters */
  friendsMessages: FriendMessage[];
  /** Six memories revealed by the flowers in the garden */
  reasons: string[];
  /** Final warm, funny best-friend birthday letter for the finale chapter */
  finalLetter: string;
  /** Hidden easter-egg note unlocked by tapping the moon 5 times in Chapter 6 */
  secretMessage: string;
  /**
   * OPTIONAL ROYALTY-FREE MUSIC URL:
   * Paste a direct `.mp3` / `.ogg` URL here (for example from Pixabay Music or
   * Free Music Archive, or a local `/music/birthday.mp3` file).
   * When left empty (""), a gentle built-in cosmic chime synth plays on tap!
   */
  musicUrl: string;
}

export const CONFIG: BirthdayConfig = {
  // 1. Names & Dates
  friendName: 'Tammana',
  myName: 'Me',
  birthdayDate: '2005-12-09',
  friendsSince: '2018-06-01',

  // 2. Chapter 1: 4 playful opening lines (typed & faded in one by one)
  openingLines: [
    'Breaking news from mission control: Tammana has officially survived another lap around the sun.',
    'Honestly, scientists are still studying how one person can have this many bad puns and still be our favorite human.',
    'From chaotic late-night snack runs to showing up when it actually mattered — nobody does friendship like you.',
    'Buckle up, legend. We built a tiny corner of the galaxy just to celebrate your birthday.',
  ],

  // 3. The five selected photos from /images, copied to /public/memories for serving.
  photos: [
    {
      url: '/memories/img1.PNG',
      caption: 'bhai images hi nhi mere paas teri',
      fallbackGradient: 'linear-gradient(135deg, #050507 0%, #1c1917 55%, #b45309 100%)',
    },
    {
      url: '/memories/img2.PNG',
      caption: 'instagram se chura li',
      fallbackGradient: 'linear-gradient(135deg, #000000 0%, #18181b 55%, #a16207 100%)',
    },
    {
      url: '/memories/img3.PNG',
      caption: 'isme to aunty lg rhi hai tu',
      fallbackGradient: 'linear-gradient(135deg, #050507 0%, #27272a 60%, #d97706 100%)',
    },
    {
      url: '/memories/img4.PNG',
      caption: 'bhut low picutre quality aagyi',
      fallbackGradient: 'linear-gradient(135deg, #09090b 0%, #1e293b 55%, #ca8a04 100%)',
    },
    {
      url: '/memories/img5.jpeg',
      caption: 'maaf krdio picture churane ke lie',
      fallbackGradient: 'linear-gradient(135deg, #000000 0%, #1f2937 50%, #f59e0b 100%)',
    },
  ],

  // 4. Friends' Messages (5 sample notes) — Replace with real quotes from the crew
  friendsMessages: [
    {
      name: 'Maya',
      message: 'Wishing you a birthday full of laughter, lovely surprises, and all your favorite things.',
    },
    {
      name: 'Yukti',
      message: 'Here is to more late-night talks, spontaneous plans, and stories we will keep telling.',
    },
    {
      name: 'Reena',
      message: 'You make ordinary days brighter. I hope this next year gives some of that joy back to you.',
    },
    {
      name: 'Disha',
      message: 'May this year bring you good people, little adventures, and plenty of reasons to smile.',
    },
    {
      name: 'Sneha',
      message: 'So glad we get to celebrate you. Save me a slice of cake and a few unforgettable memories.',
    },
  ],

  // 5. Six memories, one revealed by each flower (in warm, witty Hinglish)
  reasons: [
    'Yaad hai 10th ke exams mein tu mujhe kitna tease karti thi? Woh din aaj bhi chehre par smile le aate hain.',
    'Woh 10th ka final maths exam — jab saath mein cheating karte hue tera paper cheen liya gaya tha, aaj bhi soch ke hasi aa jaati hai.',
    '12th ke finals ke time Pawan sir ke ghar pe jo time spend kiya tha, woh sabse yaadgaar palon mein se ek hai.',
    'Yaad hai jab Ajay tera sabse best friend hua karta tha? Kya hi daur tha woh bhi!',
    'Aur haan, Neha ka naam leke mujhe chidhana — tera woh classic style aaj bhi yaad hai.',
    'Reels ka hisaab bhi kamaal tha — maine tujhe crores reels bheji hongi, aur tune badle mein sirf 1-2 hi bheji thi!',
  ],

  // 6. Final Birthday Letter (warm, funny, best-friend tone)
  finalLetter:
    'Happy Birthday, Tammana! Since 2018 you have been my favorite person to trade terrible jokes with, vent about random chaos, and celebrate the big stuff alongside. Thanks for being the kind of friend who makes every room warmer and every bad day lighter. Here is to another orbit packed with good food, loud laughs, and zero regrets. — Me',

  // 7. Secret Moon Easter-Egg Message (unlocked by tapping the moon 5 times in Chapter 6!)
  secretMessage:
    'Moon secret unlocked! You actually tapped the moon five times — officially confirming elite curiosity, zero chill, and maximum best-friend energy. Never change, Tammana.',

  // 8. Background Music URL (royalty-free MP3/OGG placeholder)
  //    REPLACE EXAMPLE: musicUrl: "https://cdn.pixabay.com/audio/your-track.mp3"
  musicUrl: '/music/hbd.mp3',
};
