# resto

```text
+-----------------------------+
|                             |
|     [insert ascii art]      |
|                             |
+-----------------------------+
```

Discover opinionated Montreal restaurants ignored because of *bad bad reviews*—1–3★ rants where the reviewer is mad about everything except the food.

A 4.8★ spot tries to please everyone. A 3.9★ spot where someone leaves 1 star because *"service bête pis pas de parking, mais bon la bouffe est malade"* is probably worth a visit.

## status (2026-12-30)

- **Data pipeline: private.** The purchased data, gold set, LLM classification and scoring live in the private repo [`hville/schemist-data`](https://github.com/hville/schemist-data), folder `resto/`. **Pick up the data work** in its [`resto/readme.md`](https://github.com/hville/schemist-data/blob/main/resto/readme.md), section *status & handoff* (next: label the gold set, then the pilot). See *how the data is made*. Its only output here is `docs/-resto/gems.json`.
- **Next step here: Step 6, build `docs/-resto/index.html`** once `gems.json` exists: simple, funny, trilingual **EN/FR/ES** mobile-first list (sorted by distance from user location or rating) + optional minimal inline SVG neighborhood plot, taste picker (`price` defaulted to 👎 *minus*), *your rating*, "Surprise me" dice button, and `hash-data.js` shareable URL state.

## goals

- **Discover opinionated gems:** surface Central Montreal restaurants (centered on Little Italy, ~1h walk radius + overshoot) whose Google Maps ratings are artificially depressed by unfair, misplaced, or non-food-related complaints.
- **Food first:** keep out non-food venues (bars, clubs, hotels, bowling alleys, dépanneurs) via the 3-way `ate` field and a small straggler skip list, veto bad-food/hygiene/decline spots, and highlight explicit food praise (`split`) as a top-tier badge rather than hard-dropping clean spots whose 1★ rants never mentioned the food.
- **Your taste, your rating:** one person's deal-breaker is another's bonus. Delivery drama and language friction don't matter to everyone (ignored by default), hard parking keeps the crowds away, a loud room is fun for some and a deal-breaker for others, while `price` counts against by default unless you're splurging. The user marks each complaint type as a plus, don't care, or minus, and the rating recomputes.
- **Recent first:** owners, chefs and menus change. Recent reviews weigh more, and reviews from before a detected change of hands barely count — without wiping out busy classics whose `lowest_rating` sample happens to skew older.
- **Simple, funny, safe, mobile-first:** lead with the funniest or most revealing bad-review quote, not a wall of analytics. Laugh at the situation, never at a person's identity, never name staff or reviewers, and never joke about someone who got hurt.
- **Signal over noise:** counteract rating inflation (anchoring, peer pressure, polite 5-star scores) by treating **1–3★ reviews** as higher-signal data. 5★ reviews are never read (often fake or empathy-based); Google's star counts only serve as the baseline the rating starts from.
- **Zero user profiling:** classify complaints purely from in-text tone and complaint type—no reviewer history needed. The user's taste settings live only in their own URL.
- **Trilingual UI (EN/FR/ES), verbatim quotes:** all controls switch EN/FR/ES via `<data-lang>en fr es</data-lang>` (native to `docs/_src/data-lang.js`), while review quotes stay verbatim in their original French, English, Spanish, or Franglais/Spanglish (auto-translation kills both the joke and the signal).
- **Offline batch, $0 ongoing:** run strictly as an offline, one-time batch pipeline **under $100 USD total** with **$0 recurring fees** (manual re-runs only if desired later).

## taxonomy: great bad reviews vs. real red flags

One shared tag set is used by the LLM classifier (private pipeline), the static JSON, and the UI.

### Complaint tags (the user can adjust each one)

Each tag is set to 👍 *plus*, 😐 *don't care*, or 👎 *minus* in the taste picker (see *Your rating*). Default is 😐 *don't care* for all tags **except `price`**, which defaults to 👎 *minus* so overpriced spots don't get an automatic boost unless the user opts out. Delivery-app and OQLF/language complaints live under `friction` and are therefore ignored by default (😐).

| tag | default | EN label | FR label | ES label | what counts |
| --- | --- | --- | --- | --- | --- |
| `rude` | 😐 | Gruff service | Service bête | Trato seco | Blunt, cold or gruff staff, attitude, no smile, confronting/shaming over tips. |
| `slow` | 😐 | Long waits | Attente | Espera larga | Slow pacing, long waits for a table, the food or the bill, lineups. |
| `authentic` | 😐 | Too authentic | Trop authentique | Muy auténtico | Too spicy, unfamiliar traditional ingredients, small tasting portions, no substitutions, cash-only, no reservations, tiny opinionated menu/wine list. |
| `friction` | 😐 | Montreal friction | Cônes, parking & livraison | Fricción local | Delivery-app trouble (late driver, wrong address; voice-to-text *"Hubert"* = Uber Eats), OQLF / language-policy friction, street parking, orange cones/construction. Ignored by default. |
| `entitled` | 😐 | Main-character syndrome | Client roi froissé | Cliente exigente | Hyperbole over normal rules: waiting for full party, charging for extras, table time limits and turnover, no discount, no refund, prepayment or standard/disclosed tipping outrage (e.g. terminal prompts, disclosed large-group auto-grat), large-group drama, expecting free comps. |
| `loud` | 😐 | Loud & packed | Bruyant | Ruidoso | Noisy room, loud music, cramped tables, busy room. |
| `decor` | 😐 | Zero decor, drafty | Zéro déco, courants d'air | Sin decoración / frío | Fluorescent hole-in-the-wall aesthetics, uncomfortable chairs, cold seat by the door, winter drafts. |
| `price` | 👎 | Pricey | Trop cher | Caro | "Too expensive" with no food-quality complaint. Counts against by default. Shrinkflation goes to `decline`, tiny tasting portions to `authentic`, an empty/bad plate to `food`. |

### Derived badge (computed, not adjustable)

| tag | EN label | FR label | ES label | what counts |
| --- | --- | --- | --- | --- |
| `split` | Food praised, rest hated | Bouffe top, reste bof | Comida top, resto mal | Computed locally: `food_sentiment = 1` (praised on this visit, never past-tense) and no red flag (*"service bête mais la bouffe est malade"*). Food praise never outweighs a red flag. |

### Red flags (fixed, always count against)

| tag | what counts |
| --- | --- |
| `food` | Core food failure: stale/spoiled ingredients, raw or overcooked mains, greasy/bland execution, obviously frozen/reheated dishes, bad/empty portions. Delivery-only food complaints count half: a soggy fry after 40 minutes in a car says little about the kitchen. |
| `hygiene` | Food poisoning, dirty kitchen/washrooms, or pests (heavy veto). |
| `decline` | Time-stamped deterioration (*"used to be amazing, not like before"*, obvious shrinkflation). Past-tense food praise in a `decline` review is `food_sentiment = -1`, never `1`. |
| `shady` | Billing or trust issues: wrong charges, undisclosed mandatory tips/fees, bait-and-switch, forcing tips on takeout/retail. |
| `serious` | Discrimination, harassment, allergy mishandled, accessibility. Never quoted, never filed as `rude` or `entitled`: not material for laughs. |

### Noise & non-complaints (ignored)

- `noise`: vague rants with no specifics (*"worst place ever"*), wrong business, never visited, or hours/closed confusion. Spread proportionally in the rating.
- `none`: polite 2–3★ reviews with no actual complaint (e.g., *"Très bon restaurant familial… On y retournera sûrement."*). Never forced into a complaint tag; left out of the complaint mix.

## v1 (keep it simple)

Build a tight, fun, zero-dependency first version before adding complexity.

- **List-first sorted by distance (plus optional minimal SVG plot):** on a 390px phone screen, a scrollable feed of funny 1-star "badge of honour" cards sorted by distance from the user's location (optional browser geolocation, falling back to Little Italy) or by rating is faster, simpler, and works completely offline. Optionally pair it with a tiny zero-dependency inline SVG neighborhood plot (Little Italy distance rings + clickable dots) — no external map tiles, no npm map library, no API key.
- **Per-restaurant card:**
  - Name, neighborhood, cuisine, distance from user location (or Little Italy), Google overall rating, total review count
  - **Your rating** next to Google's: *« Google : 3,9★ — sans le chialage : 4,4★ »*
  - **The bill / L'addition / La cuenta:** styled as a restaurant receipt showing estimated low-star reviews per main reason (and noting when estimated from 1★ samples only): *Attente ×7 · Serveur bête ×5 · Courant d'air ×2 · Bouffe ×0*
  - **Top 1–2 verbatim quotes** (short excerpt ≤ 180 chars, original FR/EN/ES, star rating + `YYYY-MM`, no staff or reviewer names), with the *mais / but / pero / par contre* pivot in bold: *"Service bête **mais** la bouffe est malade"*
  - **Complaint tags**, `split` badge when food was explicitly praised, plus *changed hands ~YYYY* (only when explicit ownership change was detected) or *older sample* when appropriate
  - **Direct Google Maps link** for live hours, open/closed status, menu, and directions
- **Playful discovery controls:**
  - **Taste picker (complaint bingo):** a 3×3 grid, one square per complaint tag around a free center square (*Bouffe malade*). All start at 😐 except `price` (👎). Tap a square to cycle 😐 → 👍 → 👎; ratings and order update live.
  - **Neighborhood / cuisine** filters, "Food explicitly praised" toggle, + sort (`Your rating`, `Closest`, `Gap`, `Funniest quote`, `Lowest Google rating`)
  - **"Surprise me" / "Au hasard" / "Sorpréndeme"** button: picks one random matching gem for tonight's dinner (fits the `schem.ist` dice icon), with a survival tip for its top complaint: *« Ce soir : Mam Grillades. Apportez votre patience. »* (`slow` → patience, cash only → cash, `friction` → take the BIXI, too spicy → milk…). One short line per tag and language, written by the owner.
  - **Mini glossary for non-Québécois readers:** tap *malade* → *"(QC) delicious"*. Quotes stay verbatim.
- **URL state (`hash-data.js`):** taste settings, filters, sort and selected restaurant live in `#en/…`, `#fr/…`, or `#es/…`, so you can text a friend a direct link to one hilarious 1-star gem or a filtered shortlist (see *URL state*).
- **Dataset freshness:** show the snapshot date (`generated: YYYY-MM`) clearly so nobody mistakes static data for live hours.

## UI & map approach ($0/month, zero new dependencies)

**Decided 2026-11-22:** keep v1 strictly zero-dependency and avoid Google Maps JS API (its Platform terms prohibit displaying scraped Google place data on a Google map under the owner's billing account):

- **Primary view:** distance-sorted mobile-first list (optional browser geolocation, Little Italy fallback) + direct Google Maps links for live hours and navigation.
- **Optional visual overview:** minimal inline SVG neighborhood plot (distance rings centered on Little Italy/user + clickable pins), zero dependencies, works offline and in headless checks.
- **Bonus export:** the private pipeline can also emit a CSV for Google My Maps (2,000 rows/layer, 10 layers, 20,000 cells) so the list also opens natively in the Google Maps phone app.

## how the data is made (private pipeline)

The data work lives in the private repo `hville/schemist-data` (folder `resto/`), with its own readme: purchase, raw reviews, gold set, LLM classification and scoring. In short:

- **Source:** Google Maps listings and 11,447 public 1–3★ reviews of 602 independent restaurants within 6.5 km of Little Italy, bought through Outscraper in November 2026. Reviewer names, IDs and links removed; dates cut to the month.
- **Classification:** an LLM tags each review with the taxonomy above, after a check against a hand-labeled gold set.
- **Scoring:** offline and re-tunable: recency weights, change of hands, vetoes, and each place's complaint mix.
- **Output:** `docs/-resto/gems.json` (format below), the only file the pipeline adds to this repo.

## your rating (computed in the browser)

Start from Google's star counts (5★ counted, never read). Then, per complaint bucket and the user's setting:

- 😐 *don't care* (default for all complaint tags except `price`, including delivery/language under `friction`): those reviews are removed—*sans le chialage*;
- 👍 *plus*: their complaint is your bonus, so they count as 5★;
- 👎 *minus* (default for `price`): they count as given.

Red flags always count as given. Example: Mam Grillades has 107/10/33/79/318 reviews at 1★…5★ (Google 3.9★). Removing just 80% of its 107 1★ reviews already gives 4.4★. Default sort is **Your rating** (or **Closest** when user location is enabled), with **Gap** (*your rating* − Google rating) available as a sort option so messy 3.5★ spots don't outrank spotless 4.3★→4.7★ culinary gems. It's a generous estimate: 4–5★ reviews are never checked.

## static dataset schema (`docs/-resto/gems.json`)

Compact, privacy-clean file made by the private pipeline and consumed directly by `index.html`: the contract between the two.

```json
{
  "generated": "2026-11",
  "area": "Montréal (Central)",
  "center": [45.5361, -73.6149],
  "items": [
    {
      "id": "ChIJ...",
      "name": "Chez Exemple",
      "hood": "Petite-Italie",
      "cuisine": "Bistro",
      "lat": 45.536,
      "lng": -73.615,
      "km": 0.5,
      "rating": 3.9,
      "stars": [107, 10, 33, 79, 318],
      "mix": { "slow": [45, 3, 10], "rude": [40, 2, 6], "decor": [8, 0, 0], "price": [0, 2, 7], "food": [14, 3, 10] },
      "analyzed": 20,
      "sample_stars": [20, 0, 0],
      "older_sample": false,
      "food_praised": 6,
      "changed": null,
      "tags": ["split", "slow", "rude"],
      "quotes": [
        { "stars": 1, "date": "2026-04", "lang": "fr", "tone": "reluctant_praise", "tags": ["rude", "split"], "text": "Service bête mais la bouffe est malade." }
      ],
      "maps": "https://maps.google.com/?cid=..."
    }
  ]
}
```

- `stars`: Google's counts at 1★…5★ (`reviews_per_score`), the base of *your rating*
- `mix`: estimated number of 1★/2★/3★ reviews per bucket (complaint tag or red flag), recency-weighted; the page computes *your rating* and *the bill* from it
- `sample_stars`: how many 1★/2★/3★ reviews were actually sampled (so *the bill* can note when it is estimated from 1★ only)
- `older_sample`: `true` when most sampled reviews predate 2022
- `changed`: estimated change-of-hands month (`YYYY-MM`, strictly from explicit `change` mentions) or `null`

## URL state (freeze before v1)

- The hash holds names, never list positions: place IDs (`ChIJ…`), tag names with their setting (e.g. `friction+ entitled+ price=`), sort and filters, under `#en/…`, `#fr/…`, or `#es/…`.
- Unknown tags or IDs are ignored on load, so a regenerated `gems.json` or a new tag never breaks an old link. A place that left the list shows a short *no longer on the list* note.
- Once published, the format can't change (`AGENTS.md`): a breaking change means a new folder.

## humour & voice

- **Safe and fun:** laugh at the situation, never at a person's identity, never name staff or reviewers, and never joke about someone who got hurt. `serious` and red-flag reviews are never quoted.
- **The headline joke is the rating:** *« Google : 3,9★ — sans le chialage : 4,4★ »*.
- **Already in v1:** the bill, the bold pivot (*mais / but / pero*), survival tips, complaint bingo, the glossary.
- **Later — awards (*Les Chialeux d'or*):** powered by tags + `tone`, e.g. *Longest wait for the best food*, *Coldest seat by the door*, *Most outraged by a reasonable policy*, *"How is this 4.3★?!" truther*, *Legendary gruff owner*.

## privacy & attribution hygiene

- Strip all reviewer names, profile links, user IDs, and review IDs from `docs/-resto/gems.json` (the private data is stripped the same way).
- Truncate timestamps to `YYYY-MM`.
- In the published `docs/-resto/gems.json`, keep quotes to short verbatim excerpts (≤ 180 chars) in FR/EN/ES, never full review dumps.
- Quotes are checked verbatim in code, **never name staff or reviewers**, and never come from a review with a red flag (`serious` included).
- Link straight to Google Maps for live status, hours, menus, and full reviews.
- Credit line on the page: *Excerpts from Google Maps reviews // Extraits d'avis Google Maps // Extractos de reseñas de Google Maps*, with the link to each place.
- Stay non-commercial: no ads, no paid tier. Removal requests: anyone can open an issue on this repo; handle them promptly.

## open questions

- **Map choice for v1:** **Decided 2026-11-22** — list-first sorted by distance from user location (Little Italy fallback), optionally paired with a minimal zero-dependency inline SVG neighborhood plot, plus direct Google Maps links and Google My Maps CSV export. No Leaflet dependency, no Google Maps JS API.
- **`price` default:** **Decided 2026-11-22** — 👎 *minus* by default (lowers the rating unless the user opts out to 😐 or 👍). Delivery and language/OQLF complaints stay under `friction` at 😐 *don't care* by default.
- **Languages:** **Decided 2026-11-22** — trilingual **EN/FR/ES** UI (`<data-lang>en fr es</data-lang>`), verbatim quotes allowed in FR, EN, and ES.
- **App title & voice:** keep `resto` as the folder name, and pick a funny trilingual page title, e.g. *The Grumbler's Guide // Le guide des chialeux // La guía de los quejosos*, *1★ but good // 1★ mais bon // 1★ pero bueno*, or *bad reviews, good food // mauvais avis, bonne bouffe // malas reseñas, buena comida*.
- **Where the data lives:** **Decided 2026-12-30** — purchased data and preprocessing in the private repo `hville/schemist-data` (`resto/`); this repo keeps only the page, its code and `gems.json`.
