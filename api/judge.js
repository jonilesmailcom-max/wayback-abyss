export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(500).json({ error: 'Missing GEMINI_API_KEY in Vercel Environment Variables.' });
  }

  const { action, prompt, guess, usedPrompts = [] } = req.body || {};

  try {
    if (action === 'new_prompt') {
      const systemPrompt = `You are the question generator for KRILLION: DIGITAL ABYSS, a retro internet-culture trivia game covering 2010s–2026 internet culture, memes, gaming, YouTube, Vine, TikTok, Twitch, and viral moments.
Generate ONE engaging open-ended prompt that has dozens of possible valid answers ranging from super mainstream to ultra-obscure deep cuts.
Avoid repeating these recent prompts: ${JSON.stringify(usedPrompts.slice(-10))}.
Return strictly valid JSON with keys:
- "category": short uppercase tag (e.g., "2010s MEMES", "VIRAL GAMING", "INTERNET LORE", "CREATOR DRAMA", "TIKTOK & VINE")
- "prompt": the question (e.g., "Name a Vine video everyone quoted in high school")
- "exampleHint": one super obvious 10-point example answer so players understand the format`;

      const response = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt }] }],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 1.0,
            },
          }),
        }
      );

      const data = await response.json();
      if (!response.ok) {
        return res.status(response.status).json({ error: data.error?.message || 'Gemini API error' });
      }

      const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
      return res.status(200).json(JSON.parse(rawText));
    }

    // Default action: judge player's answer
    if (!prompt || !guess) {
      return res.status(400).json({ error: 'Missing prompt or guess' });
    }

    const judgePrompt = `You are the fair, knowledgeable AI Judge for KRILLION: DIGITAL ABYSS, an internet-culture trivia game.
Prompt: "${prompt}"
Player's Answer: "${guess}"

Rules:
1. Be generous with spelling, typos, abbreviations, nicknames, and phrasing! If the player clearly meant a real, valid example that fits the prompt, mark "valid": true and clean up the spelling in "canonicalName".
2. Only mark "valid": false if the answer is completely made up, factually wrong for the category, or gibberish.
3. Score "rarityScore" from 1 to 100 based on how obscure the answer is among general internet users:
   - 1–20: Everybody knows it (super mainstream)
   - 21–45: Well-known online
   - 46–70: Solid internet knowledge
   - 71–89: Deep cut / niche lore
   - 90–100: True "One in a Krillion" ultra-obscure deep cut
4. Write a punchy 1-sentence "loreBlurb" explaining the reference or why it fits.

Return strictly valid JSON with keys:
{
  "valid": boolean,
  "canonicalName": string,
  "rarityScore": number,
  "loreBlurb": string
}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: judgePrompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.3,
          },
        }),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return res.status(response.status).json({ error: data.error?.message || 'Gemini API error' });
    }

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
    return res.status(200).json(JSON.parse(rawText));
  } catch (err) {
    return res.status(500).json({ error: err.message || 'Server error' });
  }
}
