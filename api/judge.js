export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing GEMINI_API_KEY in Vercel Environment Variables.' });
  }

  const { action, depth = 0, mode = 'endless', round = 1, usedQuestions = [], question, eraTag, answer } = req.body;

  try {
    if (action === 'generate') {
      let targetEra = '2020s TikTok, Reels, modern memes, and current internet culture';
      if (depth >= 4500) targetEra = '1980s–1994 early internet, Usenet, BBS, classic DOS/web pioneers, and deep internet lore';
      else if (depth >= 3000) targetEra = '1995–2002 Windows 95/98 era, Geocities, Newgrounds, Flash animations, AIM, and early forums';
      else if (depth >= 1750) targetEra = '2003–2011 Windows XP era, early YouTube, MySpace, Rage Comics, Runescape, and classic flash games';
      else if (depth >= 750) targetEra = '2012–2018 Vine, Tumblr, MLG memes, Overwatch/Fortnite launch, and peak Web 2.0 viral trends';

      const seedInstruction =
        mode === 'daily'
          ? `Use today's UTC date (${new Date().toISOString().slice(0, 10)}) and round ${round} so all players get a consistent daily prompt.`
          : 'Generate a fresh, creative prompt.';

      const promptText = `You are the archive curator for WAYBACK ABYSS, an internet history trivia game.
Generate ONE open-ended trivia prompt where there are dozens of valid answers ranging from obvious mainstream picks to obscure deep cuts.
Target Era: ${targetEra}.
${seedInstruction}
Do NOT repeat any of these previous questions: ${JSON.stringify(usedQuestions)}.

Return ONLY valid JSON with no markdown backticks:
{
  "eraTag": "SHORT ERA BADGE (e.g. 2006 YOUTUBE or 2015 VINE)",
  "question": "Clear, fun prompt asking the player to name something from that internet era",
  "example": "One well-known mainstream example answer"
}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: promptText }] }],
            generationConfig: { temperature: 0.9, responseMimeType: 'application/json' }
          })
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || 'Gemini API error during prompt generation');
      }

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return res.status(200).json(JSON.parse(rawText));
    }

    if (action === 'grade') {
      const gradePrompt = `You are the AI Judge for WAYBACK ABYSS, an internet history trivia game.
Prompt Era: ${eraTag}
Question: "${question}"
Player's Answer: "${answer}"

Rules:
1. Be generous with spelling, typos, abbreviations, or partial titles—if you recognize the real internet meme, video, game, site, or moment they mean, mark "valid": true and fix the spelling in "canonicalAnswer".
2. Only mark "valid": false if the answer is completely made up, nonsense, or totally unrelated to the prompt.
3. Score valid answers by how obscure/deep-cut they are in internet history:
   - 100 to 200 points ("SURFACE PICK"): Extremely obvious, top-3 answer everyone guesses first.
   - 300 to 550 points ("SOLID ARCHIVE"): Well-known, good memory, mid-tier obscurity.
   - 600 to 800 points ("DEEP CUT"): Niche, forgotten, or cult-classic reference.
   - 850 to 1000 points ("LOST TO TIME"): Ultra-obscure, legendary deep-web relic that few remember.

Return ONLY valid JSON with no markdown backticks:
{
  "valid": true or false,
  "canonicalAnswer": "Properly spelled name of the answer",
  "tier": "SURFACE PICK | SOLID ARCHIVE | DEEP CUT | LOST TO TIME",
  "points": number between 100 and 1000 (or 0 if invalid),
  "blurb": "1 punchy, entertaining sentence of internet lore about their answer (or why it missed)"
}`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: gradePrompt }] }],
            generationConfig: { temperature: 0.4, responseMimeType: 'application/json' }
          })
        }
      );

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error?.message || 'Gemini API error during grading');
      }

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return res.status(200).json(JSON.parse(rawText));
    }

    return res.status(400).json({ error: 'Invalid action' });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
}
