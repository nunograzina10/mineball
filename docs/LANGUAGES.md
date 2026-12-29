# Languages

Myneball is in English, Portuguese (Portugal) and Spanish (Spain). It opens in the phone's language when that is one of the three, and in English otherwise. Anyone can change it at the top of the welcome page or in Grown-ups, Settings. `https://myneball.com/?lang=pt` opens it in Portuguese, and `?lang=es` in Spanish.

## Changing a text, no deploy

1. Open https://myneball.com/dashboard and tap Words.
2. Pick the language, find the text, tap it, change it and save.

People see the change the next time they open the app. "Back to the original" undoes it. English texts can be changed too.

- `{name}`, `{n}` and other words in curly brackets are filled in by the app. Keep them, in any place in the sentence.
- `<b>` and `<br>` have to stay as they are in the English.
- Changes are saved in the `texts` table in Supabase ([supabase/texts.sql](../supabase/texts.sql)). Anyone can read them, because every visitor needs them. Only admins can change them.
- If Supabase doesn't answer, the app shows the texts it had last time, or the ones that ship with the site.

## Adding or changing a text in the code

- The English sentence is the key. Write `tt('Set my goals')`, or `tt('Hi {name}',{name:esc(k.name)})` with something filled in. What you fill in is not escaped for you.
- Inside an attribute use `ttA()`. For one or many use `ttN(n,'{n} star','{n} stars')`.
- When one English word needs two translations, end the key with a bar and a word: `tt('Shooting|basketball')`.
- Goals, tips, medals and other tables stay in English in the code. `Lang.live(object,'field')` translates them when they're read.
- Saved data stays in English, so a family can change language at any time. Goals, names and messages a family wrote are never translated.
- Add the Portuguese and Spanish to `lang/pt.json` and `lang/es.json`, then run `node tools/check-lang.js`. It lists anything missing, unused, or with different `{words}` or tags. `--missing` prints only what's missing.
- Changing the English changes the key. A change saved in Words under the old sentence stops applying, so save it again under the new one.

## How it reads

- Portuguese from Portugal and Spanish from Spain, with tu and tú for kids and grown-ups.
- Season Ticket is Cartão de Época and Abono de Temporada. Did it, Almost and Not yet are Feito, Quase, Ainda não and Hecho, Casi, Todavía no.
- In Portuguese the sport is called basket or basketball, never basquetebol or basquete.
- [AVOID_AI_TELLS.md](AVOID_AI_TELLS.md) applies in every language.

## Still in English

The terms and privacy pages, the account emails, and the title and picture chat apps show for a shared link. Sign-up saves the language on the account (`lang`), so the emails can follow later.
