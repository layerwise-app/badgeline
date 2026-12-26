<a href="https://layerwise.app"><img src="https://layerwise.app/powered-by.png" alt="Powered by Layerwise" width="174" height="28"></a>

# Badgeline

A conference website with a program, registration without accounts, and a door check-in that works on a phone without a connection. It's made for people who run 1 good event a year.

The sample event is Ferment 2027, a made-up 2-day conference about bread, cheese, beer, and pickles in Milwaukee.

## What's in it

- **The site**: a program sheet with stars and clash warnings, a page for each session and speaker, workshops, venue, access, questions, a code of conduct, and an archive after the event.
- **Registration**: 3 short steps, up to 5 people in 1 group, waiting lists for workshops and for the event. It works without JavaScript.
- **The ticket**: a private link, a code for the door, calendar files, and a drawing grown from the name and the sessions. It opens offline after the first visit.
- **The dashboard** at `/dashboard`: overview, people, program editor, badges, messages, team, and setup.
- **The door** at `/door`: camera, search by name, 4 clear results, and a list that stays on the phone. The camera reads the next ticket while a result is open.
- **The sample dashboard** at `/demo`: the same screens with made-up people. It never writes to the server.

## Make it your own event

1. **Edit `src/event.config.ts`.** It holds the name, dates, time zone, venue, rooms, colors, fonts, capacity, ticket types, form questions, doors, and the parts that are on. Replace `owners` with your own email address, and set `parts.samplePeople` to `false`. If 312 made-up people are in your database already, press **Remove the made-up people** in the bar at the top of the dashboard. Real registrations stay.
2. **Edit the program** in `src/content/`: `sessions.ts`, `speakers.ts`, and `questions.ts`. The texts of the venue, access, and conduct pages are in `src/routes/_site.venue.tsx`, `_site.access.tsx`, and `_site.conduct.tsx`.
3. **Load the program into the database.** The files fill an empty database once. After that, sign in as an owner, open **Team and setup**, and press **Load the files**. Registrations stay. Changes made in the program editor are overwritten.
4. **Make the share pictures** with `pnpm share-pictures`. It needs Google Chrome.
5. Change the name in `public/site.webmanifest`, and publish.

After the first publish, edit times, rooms, titles, and seats in the dashboard instead of the files.

### Replace 1 piece of sample data

To change a speaker's name, for example:

1. Change `name` in `src/content/speakers.ts`.
2. Sign in at `/sign-in` with an owner's address. In the local preview the code arrives under **Email → Local** in Layerwise.
3. Open **Team and setup**, press **Load the files**, and confirm.
4. Run `pnpm share-pictures`.

The new name is now on the home page, the program, the speaker's page, the session pages, the program editor, the sample dashboard, and the share picture. Biographies and session descriptions mention names too, so search `src/content/` for the old one.

### Photos

Put a photo into `public/photos/` as `name-480.webp`, `name-960.webp`, and `name-1600.webp`, and describe it in `src/content/photos.ts`. Portraits go into `public/photos/people/` as `name-320.webp` and `name-720.webp`.

## Who can do what

| Role | Can do | How to get it |
| --- | --- | --- |
| Owner | Everything, and the team | Listed in `src/event.config.ts` |
| Organizer | Everything but the team and setup | Invited by an owner |
| Door | Check people in, until the day after the event | Invited by an owner |

The team signs in with a code sent by email. An invitation works once and expires after 7 days. The server checks the role in every dashboard function: all of them are in the `ops` list in `src/server/dashboard.server.ts`.

Attendees have no account. A ticket's address holds a random 128-bit token. The code at the door is a different random value, and holds no name or address.

## The day before, and the day

1. In **Messages**, start with "Before the day", send a test to yourself, then send it. Press **Continue** for the rest.
2. In **Badges**, print the sheets, and mark them as printed. Later, choose **Not printed yet** for late registrations.
3. Open `/door` on every phone while there is a signal, choose the door, and open the day. The page says when the list is stored.
4. Try a few tickets. An owner clears the rehearsal in **Team and setup**.

Two phones without a connection can let in the same ticket. When they are back online, the earlier scan counts, and the other door sees who, when, and where.

## Email

- The app sends at most 100 emails a day, counted in the database. Announcements stop at 80, so tickets always get through. Both numbers are in `src/event.config.ts`.
- Your Layerwise plan has its own daily limit, which can be lower. What doesn't fit waits in the outbox, and goes on when an organizer presses **Continue**. There are no scheduled tasks.
- Layerwise Email is for messages people expect, such as news about an event they registered for. It isn't for marketing.
- The local preview never sends real email.

## Work on it

```bash
pnpm check-types      # types
pnpm lint             # oxlint
pnpm test             # rules for permissions, seats, scans, times, and CSV
pnpm build
pnpm share-pictures   # public/og/
pnpm db:generate --name <change>   # after editing src/db/schema.ts
pnpm db:migrate
```

| Path | Holds |
| --- | --- |
| `src/event.config.ts` | Everything about the event |
| `src/content/` | Program, speakers, questions, and photo texts |
| `src/routes/` | Pages |
| `src/screens/` | Dashboard and door, shared by `/dashboard` and `/demo` |
| `src/server/` | Seats, tickets, email, check-ins, and roles |
| `src/styles/design-system.css` | Colors, type, and spacing |
| `public/logo.svg` | The logo, and the source of every icon |

It's built with TanStack Start, React, Tailwind CSS, Drizzle, and Better Auth, and runs on Cloudflare Workers with a D1 database.

## Credits

**Fonts**, both under the SIL Open Font License 1.1, with the license files in `public/fonts/`:

- [Sofia Sans Extra Condensed](https://github.com/lettersoup/Sofia-Sans) by The Sofia Sans Project Authors
- [Schibsted Grotesk](https://github.com/schibsted/schibsted-grotesk) by The Schibsted-Grotesk Project Authors

**Sounds** at the door are made in the browser, with no audio files.

**Code readers**: [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0) and [uqr](https://github.com/unjs/uqr) (MIT).

### Photos

Every photo was cropped or resized, and graded for color and contrast. Photos under a CC BY-SA license stay under that license in their edited form. Photos from Burst may be used and shared in projects, and may not be sold as photos.

The portraits show models who have nothing to do with the made-up speakers.

| File in `public/photos/` | Source | Author | License |
| --- | --- | --- | --- |
| `hands-dough` | [Brot kneten 150-03](https://commons.wikimedia.org/wiki/File:Brot_kneten_150-03.jpg) | Mozzihh | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `hands-dough-flour` | [Baker woman's hands kneading bread dough](https://commons.wikimedia.org/wiki/File:Baker_woman%27s_hands_kneading_bread_dough.jpg) | Shixart1985 | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `proofing-baskets` | [6V5A5495n tk ed rk kTem zo kCvD1ls](https://commons.wikimedia.org/wiki/File:6V5A5495n_tk_ed_rk_kTem_zo_kCvD1ls.jpg) | Неллі Спіріна | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `raw-loaves` | [Neuenhaus - Mühlenstraße - Mühlenhof Veldhausen (DMT) - Backhaus in 01 ies](https://commons.wikimedia.org/wiki/File:Neuenhaus_-_M%C3%BChlenstra%C3%9Fe_-_M%C3%BChlenhof_Veldhausen_(DMT)_-_Backhaus_in_01_ies.jpg) | Frank Vincentz | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| `crusty-loaf-hands` | [Close Up Of Fresh Bread](https://www.shopify.com/stock-photos/photos/close-up-of-fresh-bread) | Matthew Henry | [Burst License (Some Rights Reserved)](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `scored-loaf` | [Sourdough Bread Loaf](https://commons.wikimedia.org/wiki/File:Sourdough_Bread_Loaf.jpg) | Agelaia | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| `sourdough-starter` | [Sauerteig (5465259830)](https://commons.wikimedia.org/wiki/File:Sauerteig_(5465259830).jpg) | Katrin Gilger | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) |
| `stoneware-crocks` | [King size Pickle Jars (2677609301)](https://commons.wikimedia.org/wiki/File:King_size_Pickle_Jars_(2677609301).jpg) | Thejas Panarkandy | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `hands-kraut` | [Sauerkraut (2024-11-16) 02](https://commons.wikimedia.org/wiki/File:Sauerkraut_(2024-11-16)_02.jpg) | Simon Mannweiler | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `pickle-jars` | [Jars of pickles](https://commons.wikimedia.org/wiki/File:Jars_of_pickles.jpg) | Noah Sussman | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `cheese-shelves` | [Meules gruyere](https://commons.wikimedia.org/wiki/File:Meules_gruyere.JPG) | Aleks | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| `cheese-cave-wide` | [Сыроварня Олега Сироты. Галерея склада готовой продукции](https://commons.wikimedia.org/wiki/File:%D0%A1%D1%8B%D1%80%D0%BE%D0%B2%D0%B0%D1%80%D0%BD%D1%8F_%D0%9E%D0%BB%D0%B5%D0%B3%D0%B0_%D0%A1%D0%B8%D1%80%D0%BE%D1%82%D1%8B._%D0%93%D0%B0%D0%BB%D0%B5%D1%80%D0%B5%D1%8F_%D1%81%D0%BA%D0%BB%D0%B0%D0%B4%D0%B0_%D0%B3%D0%BE%D1%82%D0%BE%D0%B2%D0%BE%D0%B9_%D0%BF%D1%80%D0%BE%D0%B4%D1%83%D0%BA%D1%86%D0%B8%D0%B8.jpg) | Бабкинъ Михаилъ | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `hands-curd` | [Joehrerhof Schafkaeseproduktion Schneiden der Dickete 13062014 673](https://commons.wikimedia.org/wiki/File:Joehrerhof_Schafkaeseproduktion_Schneiden_der_Dickete_13062014_673.jpg) | Johann Jaritz | [CC BY-SA 3.0 at](https://creativecommons.org/licenses/by-sa/3.0/at/deed.en) |
| `copper-kettle` | [Copper Kettle, New Glarus Brewery (2844738562)](https://commons.wikimedia.org/wiki/File:Copper_Kettle,_New_Glarus_Brewery_(2844738562).jpg) | David B. Gleason from Chicago, IL | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) |
| `copper-hatch` | [Braukessel (7011662275)](https://commons.wikimedia.org/wiki/File:Braukessel_(7011662275).jpg) | Steffen Zahn from Berlin, Germany | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `malt-hand` | [Carapils Malt for Brewing](https://commons.wikimedia.org/wiki/File:Carapils_Malt_for_Brewing.jpg) | Noralambert | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `grain-heap` | [Rye Seeds Close Up](https://www.shopify.com/stock-photos/photos/rye-seeds-close-up) | Fernanda Publio | [Burst License (Some Rights Reserved)](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `beer-barrel` | [Wooden Barrel Close Up](https://www.shopify.com/stock-photos/photos/wooden-barrel-close-up) | Shopify Photos | [Burst License (Some Rights Reserved)](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `beer-glass` | [2016-365-253 Under the Taps (21128015548)](https://commons.wikimedia.org/wiki/File:2016-365-253_Under_the_Taps_(21128015548).jpg) | cogdogblog | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `petri-mold` | [Мікроміцети на агаризованому селективному поживному середовищі](https://commons.wikimedia.org/wiki/File:%D0%9C%D1%96%D0%BA%D1%80%D0%BE%D0%BC%D1%96%D1%86%D0%B5%D1%82%D0%B8_%D0%BD%D0%B0_%D0%B0%D0%B3%D0%B0%D1%80%D0%B8%D0%B7%D0%BE%D0%B2%D0%B0%D0%BD%D0%BE%D0%BC%D1%83_%D1%81%D0%B5%D0%BB%D0%B5%D0%BA%D1%82%D0%B8%D0%B2%D0%BD%D0%BE%D0%BC%D1%83_%D0%BF%D0%BE%D0%B6%D0%B8%D0%B2%D0%BD%D0%BE%D0%BC%D1%83_%D1%81%D0%B5%D1%80%D0%B5%D0%B4%D0%BE%D0%B2%D0%B8%D1%89%D1%96.jpg) | Serhey0211994 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `blue-mold-macro` | [Wikicheese - Roquefort - 20150417 - 012](https://commons.wikimedia.org/wiki/File:Wikicheese_-_Roquefort_-_20150417_-_012.jpg) | Thesupermat | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `beets-raw` | [Beta vulgaris, San Francisco farmers market](https://commons.wikimedia.org/wiki/File:Beta_vulgaris,_San_Francisco_farmers_market.jpg) | Frank Schulenburg | [CC0](http://creativecommons.org/publicdomain/zero/1.0/deed.en) |
| `mustard-seeds` | [Mustard Seeds (Sarson) (49696132737)](https://commons.wikimedia.org/wiki/File:Mustard_Seeds_(Sarson)_(49696132737).jpg) | Ajay Suresh from New York, NY, USA | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `spices-spoons` | [Teaspoons Full Of Spices](https://www.shopify.com/stock-photos/photos/teaspoons-full-of-spices) | Sarah Pflug | [Burst License (Some Rights Reserved)](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `brick-arches-milwaukee` | [Historic Third Ward in Milwaukee photographed in June 2024 —3828](https://commons.wikimedia.org/wiki/File:Historic_Third_Ward_in_Milwaukee_photographed_in_June_2024_%E2%80%943828.jpg) | SecretName101 | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| `brick-fire-escape` | [Red Brick Building With Vines](https://www.shopify.com/stock-photos/photos/red-brick-building-with-vines) | Matthew Henry | [Burst License (Some Rights Reserved)](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `loft-hall` | [ChickletsFactoryNOLAMainHallEmpty2010](https://commons.wikimedia.org/wiki/File:ChickletsFactoryNOLAMainHallEmpty2010.JPG) | Infrogmation of New Orleans | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0) |
| `factory-hall` | [Flooded interior of abandoned factory](https://commons.wikimedia.org/wiki/File:Flooded_interior_of_abandoned_factory.jpg) | saskialisette | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `long-table-sunset` | [Long communal dinner table on Frederiksberg Allé at sunset, August 2019 (3)](https://commons.wikimedia.org/wiki/File:Long_communal_dinner_table_on_Frederiksberg_All%C3%A9_at_sunset,_August_2019_(3).jpg) | Kristoffer Trolle | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| `milwaukee-river` | [Milwaukee January 2026 25 (Milwaukee River)](https://commons.wikimedia.org/wiki/File:Milwaukee_January_2026_25_(Milwaukee_River).jpg) | Michael Barera | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0) |
| `kitchen-workbench` | [Rustic Cooking Flatlay In Kitchen](https://www.shopify.com/stock-photos/photos/rustic-cooking-flatlay-in-kitchen) | Rahul Pandit | [Burst License (Some Rights Reserved)](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p01` | [Source page](https://nappy.co/photo/man-apron%2Bm-sJlHwVnVIGN2PGvobnS) | crfpics | [CC0 1.0](https://nappy.co/license) |
| `people/p02` | [Source page](https://www.shopify.com/stock-photos/photos/a-subtle-smile-for-the-camera) | Samantha Hurley | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p03` | [Source page](https://www.shopify.com/stock-photos/photos/smiling-man-and-yellow-door) | Brodie | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p04` | [Source page](https://www.shopify.com/stock-photos/photos/concerned-senior-citizen) | Shopify Photos | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p05` | [Source page](https://www.shopify.com/stock-photos/photos/portrait-of-store-owner-in-his-store) | Matthew Henry | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p06` | [Source page](https://www.shopify.com/stock-photos/photos/woman-in-blue-holds-a-flower-and-looks-at-the-camera) | Samantha Hurley | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p07` | [Source page](https://www.shopify.com/stock-photos/photos/a-woman-smiles-with-arms-crossed) | Pegleess Barrios | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p08` | [Source page](https://www.shopify.com/stock-photos/photos/professional-man-portrait) | Matthew Henry | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p09` | [Source page](https://www.shopify.com/stock-photos/photos/woman-wearing-headscarf-looks-into-lens) | Thom Bradley | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p10` | [Source page](https://www.shopify.com/stock-photos/photos/white-bearded-man-looking-to-side) | Matthew Henry | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p11` | [Source page](https://www.shopify.com/stock-photos/photos/smiling-cafe-owner) | Matthew Henry | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p12` | [Source page](https://www.shopify.com/stock-photos/photos/man-smiling-and-drinking-coffee-with-a-friend) | THERESE REYES | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p13` | [Source page](https://www.shopify.com/stock-photos/photos/woman-stands-in-store-with-apron-on) | Matthew Henry | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p14` | [Source page](https://nappy.co/photo/nigeria-art-market%2BrmEIrdrHQGMyvGMQo2STr) | exploringphotography | [CC0 1.0](https://nappy.co/license) |
| `people/p15` | [Source page](https://www.shopify.com/stock-photos/photos/woman-in-grey-sweater-smiles-and-leans-against-a-railing) | Pegleess Barrios | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p16` | [Source page](https://www.shopify.com/stock-photos/photos/portrait-of-woman-laughing-hand-in-pockets) | Matthew Henry | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p17` | [Source page](https://www.shopify.com/stock-photos/photos/apron-on-kitchen-ready) | Sarah Pflug | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p18` | [Source page](https://www.shopify.com/stock-photos/photos/woman-in-glasses-looks-at-the-camera-with-a-trail-behind-her) | Avelino Calvar Martinez | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p19` | [Source page](https://www.shopify.com/stock-photos/photos/smiling-man-in-blue-jpg) | Shopify Photos | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p20` | [Source page](https://nappy.co/photo/female-portrait%2BgGuTz5hN_HMloCLBHwxWv) | Shane | [CC0 1.0](https://nappy.co/license) |
| `people/p21` | [Source page](https://www.shopify.com/stock-photos/photos/portrait-of-young-man-leaning-on-chair) | Tenille K Campbell | [Burst Some Rights Reserved](https://www.shopify.com/stock-photos/licenses/shopify-some-rights-reserved) |
| `people/p22` | [Source page](https://nappy.co/photo/lady-in-yellow%2BFiajBjZvhFhBS4PxPRYAM) | Dazyah | [CC0 1.0](https://nappy.co/license) |
