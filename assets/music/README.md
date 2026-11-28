# Real music recordings (optional)

The game ships with original **afrobeats tracks made in the browser** (see `src/audio/tracks.js`).
You can replace any screen's or arena's track with a real recording. The game plays the
recording on a loop and falls back to the built-in track for everything else.

## Add a recording

1. Download a track you're allowed to use in a game, for example from Pixabay's afrobeats
   collection: https://pixabay.com/music/search/afrobeats/
2. Run, from the project folder:

   ```powershell
   node tools/import-music.mjs quay="C:\Users\you\Downloads\song.mp3" --credit="Artist - Title (Pixabay)" --license="Pixabay Content License"
   ```

   You can list several at once (`menu=... quay=... grill=...`). Use `quay=none` to go back to
   the built-in track.
3. Reload the game. When that screen or arena plays, the music fades into the recording.

Track ids: `menu`, `select`, `quay`, `market`, `roof`, `radio`, `boat`, `crane`, `station`,
`lagoon`, `pitch`, `grill`.

## Licences: read before publishing

- **Pixabay Content License:** free to use, with no credit needed (credit is appreciated). You
  may **not** sell or distribute the music on a *standalone* basis. Putting it inside the game
  is the intended use. Note that a public GitHub repository also makes the raw files
  downloadable on their own, so keep the credit line, and consider keeping the repository
  private, or the music files out of it, if that worries you.
- Always keep the credit in `manifest.json` (and the README credits) for every recording.
- Never add commercial songs (radio hits, streaming tracks) you don't have a licence for.
