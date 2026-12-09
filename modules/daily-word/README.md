# Dagens ord

EXPERIMENT for [ADR-0012](https://github.com/digdir/ilag/pull/110): a module with its own data, on the module setup in
digdir/ilag#132 (see [the guide for module makers](../README.md)). It's not a feature in the specification. If it's
kept, it would take the place of «Dagens begrep» (FS-04).

A daily word game in a card on the front page. Everyone gets the same word each day, a part of the name of a concept,
tool, team, unit, role or team type in ilag. You have six guesses. When the game is over, the card shows where the word
comes from.

## How it works

- **Words:** redaktører and administrators maintain the words in the collection `dagens-ord` (table `daily_words`), in
  the admin panel under «Moduler». Each word points to its source by kind and ID through the core's contract, never by
  a relationship field. Only approved words are played.
- **Today's word:** the first request of the day picks a word not played in the last 60 days and marks it with
  `playedOn`.
- **Guesses:** `GET /api/dagens-ord/i-dag` gives the length. `POST /api/dagens-ord/gjett` scores all of today's guesses.
  The answer is only in the reply once the game is won or lost.
- **Progress** (today's guesses and the streak) is kept in the cookie `ilag-dagens-ord` in the player's browser, so the
  module stores nothing about people. A new browser starts over.
- **Turning it on:** `ILAG_MODULES=weather,daily-word`.

## Word lists

A guess must be a word in `data/nb.txt` or `data/en.txt`, or an approved word. Both files are lowercase, 5–8 letters
a–z æøå:

- `nb.txt`: the full forms in [Norsk ordbank – bokmål 2005](https://www.nb.no/sprakbanken/ressurskatalog/oai-nb-no-sbr-5/)
  from Språkbanken at the National Library of Norway, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- `en.txt`: the [ENABLE](https://github.com/dolph/dictionary) word list, in the public domain.

To rebuild them, download the sources and run:

```bash
node modules/daily-word/scripts/build-wordlist.mjs <fullformsliste.txt> <enable1.txt>
```
