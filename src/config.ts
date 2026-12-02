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
  /**
   * 8 dummy photos ready for the upcoming Memory Gallery chapter.
   * WHERE TO REPLACE: Swap each `url` below with your own hosted image URL
   * or put files in `/public/photos/1.jpg` and use `url: "/photos/1.jpg"`.
   */
  photos: PhotoItem[];
  /** 6 birthday notes from the friend group for upcoming chapters */
  friendsMessages: FriendMessage[];
  /** 7 short, funny & genuine reasons why they are an elite best friend */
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
  friendName: 'Alex',
  myName: 'Me',
  birthdayDate: '2000-01-01',
  friendsSince: '2018-06-01',

  // 2. Chapter 1: 4 playful opening lines (typed & faded in one by one)
  openingLines: [
    'Breaking news from mission control: Alex has officially survived another lap around the sun.',
    'Honestly, scientists are still studying how one person can have this many bad puns and still be our favorite human.',
    'From chaotic late-night snack runs to showing up when it actually mattered — nobody does friendship like you.',
    'Buckle up, legend. We built a tiny corner of the galaxy just to celebrate your birthday.',
  ],

  // 3. Photos (8 items) — REPLACE THESE URLs WITH YOUR REAL BEST-FRIEND PHOTOS!
  //    Tip: Drop images in `/public/photos/` and change `url` to `"/photos/photo1.jpg"`.
  //    If any image fails to load, `fallbackGradient` renders a sleek cosmic card instead.
  photos: [
    {
      url: 'https://picsum.photos/seed/friend1/600/800',
      caption: 'The legendary coffee run that somehow turned into a 4-hour detour.',
      fallbackGradient: 'linear-gradient(135deg, #1e1b4b 0%, #4c1d95 55%, #b45309 100%)',
    },
    {
      url: 'https://picsum.photos/seed/friend2/600/800',
      caption: 'Proof that you cannot take a normal photo without making a weird face.',
      fallbackGradient: 'linear-gradient(135deg, #0f172a 0%, #312e81 55%, #7c3aed 100%)',
    },
    {
      url: 'https://picsum.photos/seed/friend3/600/800',
      caption: 'Still undefeated at ordering way too much food for two people.',
      fallbackGradient: 'linear-gradient(135deg, #172554 0%, #5b21b6 60%, #d97706 100%)',
    },
    {
      url: 'https://picsum.photos/seed/friend4/600/800',
      caption: 'Peak comedy hour — zero context, maximum laughter.',
      fallbackGradient: 'linear-gradient(135deg, #1e1b4b 0%, #3730a3 55%, #9333ea 100%)',
    },
    {
      url: 'https://picsum.photos/seed/friend5/600/800',
      caption: 'Road trip DJ privileges were revoked roughly 12 minutes after this.',
      fallbackGradient: 'linear-gradient(135deg, #0c1445 0%, #4338ca 50%, #f59e0b 100%)',
    },
    {
      url: 'https://picsum.photos/seed/friend6/600/800',
      caption: 'The day we swore we would be productive and did absolutely nothing.',
      fallbackGradient: 'linear-gradient(135deg, #111827 0%, #4c1d95 55%, #a78bfa 100%)',
    },
    {
      url: 'https://picsum.photos/seed/friend7/600/800',
      caption: 'Celebrating small wins like we just won a championship trophy.',
      fallbackGradient: 'linear-gradient(135deg, #172554 0%, #6d28d9 55%, #fbbf24 100%)',
    },
    {
      url: 'https://picsum.photos/seed/friend8/600/800',
      caption: 'Still my go-to partner in crime after all these years.',
      fallbackGradient: 'linear-gradient(135deg, #0f172a 0%, #581c87 55%, #eab308 100%)',
    },
  ],

  // 4. Friends' Messages (6 items) — Replace with real quotes from the crew
  friendsMessages: [
    {
      name: 'Sam',
      message: 'Happy Birthday Alex! Wishing you a year with zero Monday energy and unlimited crispy fries.',
    },
    {
      name: 'Jordan',
      message: 'Another year older, still asking "wait what did I walk into this room for?" Never change.',
    },
    {
      name: 'Priya',
      message: 'Thanks for always being the hype squad everyone needs. Hope your birthday hits 10/10!',
    },
    {
      name: 'Maya',
      message: 'Happy level-up day! May your Wi-Fi stay fast, your playlist stay fire, and your naps stay uninterrupted.',
    },
    {
      name: 'Chris',
      message: 'Officially certifying you as a Hall-of-Fame friend. Cake is mandatory, no negotiations.',
    },
    {
      name: 'Taylor',
      message: 'Here is to more ridiculous stories we will still be laughing about ten years from now!',
    },
  ],

  // 5. 7 Short Reasons You Are an Elite Best Friend
  reasons: [
    'You turn boring errands into comedy specials.',
    'You actually listen — even when my story has zero plot.',
    'Your meme timing deserves a Nobel Prize.',
    'You hype up your friends louder than anyone in the room.',
    'You never judge a midnight snack decision.',
    'You keep it real, kind, and ridiculously funny.',
    'Life is genuinely way better with you in the squad.',
  ],

  // 6. Final Birthday Letter (warm, funny, best-friend tone)
  finalLetter:
    'Happy Birthday, Alex! Since 2018 you have been my favorite person to trade terrible jokes with, vent about random chaos, and celebrate the big stuff alongside. Thanks for being the kind of friend who makes every room warmer and every bad day lighter. Here is to another orbit packed with good food, loud laughs, and zero regrets. — Me',

  // 7. Secret Moon Easter-Egg Message (unlocked by tapping the moon 5 times in Chapter 6!)
  secretMessage:
    'Moon secret unlocked! You actually tapped the moon five times — officially confirming elite curiosity, zero chill, and maximum best-friend energy. Never change, Alex.',

  // 8. Background Music URL (royalty-free MP3/OGG placeholder)
  //    REPLACE EXAMPLE: musicUrl: "https://cdn.pixabay.com/audio/your-track.mp3"
  musicUrl: '',
};
