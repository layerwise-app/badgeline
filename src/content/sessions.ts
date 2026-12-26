import type { SessionFile } from './types';

const FRI = '2027-05-14';
const SAT = '2027-05-15';

/**
 * The program. It fills the database once, on the first visit. After that,
 * edit it in the dashboard, or change this file and load it again (README).
 */
export const sessions: SessionFile[] = [
  // ---------------------------------------------------------------- Friday
  {
    id: 'friday-breakfast',
    kind: 'break',
    title: 'Doors, coffee, and warm bread',
    room: 'yard',
    day: FRI,
    from: '08:30',
    to: '09:15'
  },
  {
    id: 'everything-here-is-alive',
    kind: 'talk',
    title: 'Everything here is alive',
    summary: 'What 1,140 jars from strangers say about the food we make at home.',
    topic: 'microbes',
    level: 'everyone',
    room: 'beamhouse',
    day: FRI,
    from: '09:15',
    to: '10:00',
    speakers: ['leila-farahani'],
    photo: 'petri-mold',
    description: `Leila Farahani asked strangers to mail her a spoonful of whatever was bubbling in their kitchen. She expected 50 envelopes. She got 1,140, most of them leaking.

This opening talk is a tour of what was inside: the same few dozen microbes, turning up in bread in Fargo and pickles in Tulsa, and a handful that nobody had described before. She will explain who does what in a jar, why your sourdough is mostly you, and which 3 worries about home fermentation you can put down today.

You don’t need any science for this one. You’ll leave knowing the cast of characters for the next 2 days, and you’ll look at your refrigerator differently.`
  },
  {
    id: 'shape-score-repeat',
    kind: 'workshop',
    title: 'Shape, score, repeat',
    summary: 'Shape 6 loaves in 90 minutes, and take the best 2 home to bake.',
    topic: 'bread',
    level: 'home',
    room: 'kitchen',
    day: FRI,
    from: '10:15',
    to: '11:45',
    speakers: ['owen-lindqvist'],
    seats: 16,
    photo: 'hands-dough',
    description: `Most home bakers shape 1 loaf a week, which means it takes a year to get 52 tries. Owen Lindqvist gives you 6 in a morning.

You’ll work with a wet dough that he mixed the night before. The first 2 loaves will stick to everything. By the 4th you’ll feel the skin tighten under your palms, and by the 6th you’ll know what to do when it doesn’t. Then you score them all, with a razor and no hesitation, and watch 2 go into the oven to see what each cut did.

Bring an apron and short sleeves. We have flour, baskets, and boxes to carry 2 loaves home. The benches are standing height, and 2 are lower for anyone who wants to sit.`
  },
  {
    id: 'forty-one-years-of-rye',
    kind: 'talk',
    title: '41 years of the same rye starter',
    summary: 'A baker reads from the notebook that came with her bakery.',
    topic: 'bread',
    level: 'everyone',
    room: 'beamhouse',
    day: FRI,
    from: '10:20',
    to: '11:00',
    speakers: ['camille-duarte'],
    photo: 'sourdough-starter',
    description: `When Camille Duarte bought a bakery in Bay View, the sale included a mixer, a debt, and a school notebook. Somebody had written down the starter’s temperature, smell, and temper every day since 1986.

Camille reads from it: the summer it went slack, the week it was fed beer by mistake, the page that only says “better.” Then she shows what 6 years of her own measurements add, including the finding that the starter changes with the flour and hardly at all with the baker.

It’s a talk about bread and about paying attention to 1 thing for a long time. There will be slices of the loaf at the end, with too much butter.`
  },
  {
    id: 'brine-is-a-clock',
    kind: 'talk',
    title: 'Brine is a clock',
    summary: 'How to tell the age of a pickle by listening, looking, and biting.',
    topic: 'pickles',
    level: 'home',
    room: 'loft',
    day: FRI,
    from: '10:20',
    to: '11:00',
    speakers: ['bernadette-kowalczyk'],
    photo: 'pickle-jars',
    description: `Bernadette Kowalczyk doesn’t use a calendar for her 40 barrels. She looks at the brine, which goes clear, then cloudy, then clear again, and she knows what day it is.

She brings 5 jars from the same barrel, filled 1 week apart, and walks through what happens in each: when the salt goes in, when the sourness takes over, when the crunch is at its best, and when it’s too late and time for soup.

You’ll learn how much salt to use by weight, why the grape leaf works, what the white film is, and when to worry about it. The front rows get to bite all 5. Everyone else gets the 3-week ones, which she says are the only ones worth eating.`
  },
  {
    id: 'what-the-cave-does',
    kind: 'talk',
    title: 'What the cave does',
    summary: '44 years of turning cheese in the dark, explained by the person who did it.',
    topic: 'cheese',
    level: 'everyone',
    room: 'beamhouse',
    day: FRI,
    from: '11:20',
    to: '12:00',
    speakers: ['walt-gunderson'],
    photo: 'cheese-cave-wide',
    description: `A young wheel of cheese is mild, rubbery, and a little dull. Walt Gunderson puts it on a spruce board in a hillside, turns it twice a week, wipes it with salt water, and waits. A year later people drive 3 hours for it.

Walt explains what changed. He talks about the boards, which hold more life than the cheese does, about the difference between a cave and a cold room, and about the year a new ventilation fan nearly ruined 900 wheels before anyone noticed the smell was wrong.

He has brought a wheel that is 26 months old and a small hammer. He’ll show you how to hear a crack inside it without cutting it open.`
  },
  {
    id: 'malt-from-12-miles-away',
    kind: 'talk',
    title: 'Malt from 12 miles away',
    summary: 'What happens to beer and bread when the grain has an address.',
    topic: 'beer',
    level: 'pro',
    room: 'loft',
    day: FRI,
    from: '11:20',
    to: '12:00',
    speakers: ['daniel-petrakis'],
    photo: 'malt-hand',
    description: `Barley in this country travels about 1,400 miles before it becomes beer. Daniel Petrakis wanted to see whether 12 would work, and he had to learn floor malting from a book printed in 1911 to find out.

He goes through the real numbers: what a small maltster pays a farmer, what a brewer pays for the malt, and how much of a pint’s price that is. (It’s 9 cents.) He also shows where local grain is worse, which years it failed, and how 4 bakeries ended up buying the batches that brewers turned down.

This is for people who buy grain for a living, or want to. Bring your questions about protein, storage, and contracts.`
  },
  {
    id: 'friday-lunch',
    kind: 'break',
    title: 'Lunch at the long table',
    room: 'yard',
    day: FRI,
    from: '12:00',
    to: '13:30'
  },
  {
    id: 'one-cabbage-four-krauts',
    kind: 'workshop',
    title: '1 cabbage, 4 krauts',
    summary: 'Cut 1 cabbage 4 ways, and learn what salt, size, and time each do.',
    topic: 'pickles',
    level: 'home',
    room: 'kitchen',
    day: FRI,
    from: '13:00',
    to: '14:30',
    speakers: ['henry-moua'],
    seats: 24,
    photo: 'hands-kraut',
    description: `You get 1 cabbage from Henry Moua’s field, a knife, and a scale. By the end you have 4 small jars that will taste nothing like each other.

The first is cut fine and salted at 2 percent. The second is cut in ribbons and pressed hard. The third has mustard greens, ginger, and chili, the way Henry’s mother makes it. The fourth is up to you, and he’ll tell you honestly what he thinks of the plan.

While your hands work, Henry explains the 3 things that go wrong at home and how to rescue them. The jars go home with you, with a card that says when to taste each one. Wear something you don’t mind smelling of cabbage.`
  },
  {
    id: 'the-yeast-that-came-back',
    kind: 'talk',
    title: 'The yeast that came back',
    summary: 'A bottle behind a wall, a 90-year-old yeast, and the beer it made.',
    topic: 'beer',
    level: 'everyone',
    room: 'beamhouse',
    day: FRI,
    from: '13:30',
    to: '14:15',
    speakers: ['marcus-tillery'],
    photo: 'copper-kettle',
    description: `In 2024 a plumber opened a wall in Walker’s Point and found 11 full bottles of beer from the 1930s. He called Marcus Tillery, because Marcus was the only brewer awake at 6 in the morning.

10 bottles were dead. In the last one, under a rusted cap, a few cells of yeast were still hanging on. Marcus tells how he and a university lab woke them up in 5 slow steps, what the first batch tasted like (a wet basement), and what the 9th tasted like (the best lager he has made).

You’ll hear what a lager yeast is, how it was bred for this city’s cellars, and why nearly all of its relatives are gone. A small pour follows, with an alcohol-free one beside it.`
  },
  {
    id: 'sour-dough-sour-corn',
    kind: 'talk',
    title: 'Sour dough, sour corn',
    summary: '2 people compare the corn ferments they grew up on, bowl by bowl.',
    topic: 'microbes',
    level: 'everyone',
    room: 'loft',
    day: FRI,
    from: '13:30',
    to: '14:10',
    speakers: ['itzel-navarro', 'kofi-asante-reed'],
    photo: 'grain-heap',
    description: `Pozol comes from Tabasco and Chiapas. Kenkey comes from Ghana. Both are made by leaving wet corn dough alone for a few days, and people have done so on 2 continents for centuries without comparing notes.

Itzel Navarro and Kofi Asante-Reed finally did. She brought the recipes and he brought the microscope, and they cooked for each other for 1 week in her kitchen. They’ll show what the doughs share, where they part ways, and which microbe turned up in both and surprised them.

They also talk about who gets called an expert when a grandmother’s method enters a laboratory. You’ll taste both, side by side. Bring an open mind about texture.`
  },
  {
    id: 'raw-milk-honest-numbers',
    kind: 'talk',
    title: 'Raw milk, honest numbers',
    summary: 'What 37 years of testing can and can’t tell you about risk.',
    topic: 'cheese',
    level: 'pro',
    room: 'loft',
    day: FRI,
    from: '14:40',
    to: '15:20',
    speakers: ['ingrid-solheim'],
    photo: 'hands-curd',
    description: `People ask Ingrid Solheim whether raw milk is safe, and they want 1 word. She gives them a chart, which is why she doesn’t get invited to television.

In this talk she takes you through that chart. She covers what the weekly tests from 210 small dairies really found, how the risk changes between a glass of milk and a cheese that is 60 days old, and which 2 habits in the milking parlor matter more than anything you do later.

She won’t tell you what to drink. She will show you how to read a lab report, what to ask a supplier, and how to explain a bad result to customers on the day that you get it. It’s a working session, with a handout.`
  },
  {
    id: 'six-ages-of-one-cheese',
    kind: 'workshop',
    title: '6 ages of 1 cheese',
    summary: 'Taste the same cheese at 2, 6, 12, 18, 26, and 40 months.',
    topic: 'cheese',
    level: 'everyone',
    room: 'kitchen',
    day: FRI,
    from: '15:00',
    to: '16:15',
    speakers: ['walt-gunderson'],
    seats: 20,
    photo: 'cheese-shelves',
    description: `Walt Gunderson set aside 1 batch from 1 dairy on 1 morning and has been opening a wheel at a time. You’ll taste all 6 in order, from bouncy to nearly crystal.

There’s no score sheet. Walt asks 1 question about each slice, such as where in your mouth you feel it, and lets the table argue. Between slices he passes around the rinds, so you can see what lived on the outside while the inside was changing.

You’ll learn to tell age from salt, to spot the point where a cheese stops improving, and to buy the right one for a sandwich, which is almost never the oldest. Bread, apples, and plenty of water are on the bench. All the milk is from cows.`
  },
  {
    id: 'friday-coffee',
    kind: 'break',
    title: 'Coffee and the swap table',
    room: 'yard',
    day: FRI,
    from: '15:20',
    to: '16:00'
  },
  {
    id: 'when-it-goes-wrong',
    kind: 'panel',
    title: 'When it goes wrong',
    summary: '4 professionals bring their worst batch and tell you what it cost.',
    topic: 'microbes',
    level: 'everyone',
    room: 'beamhouse',
    day: FRI,
    from: '16:00',
    to: '17:00',
    speakers: [
      'june-abernathy',
      'mateo-quiroga',
      'samira-haddad',
      'owen-lindqvist'
    ],
    photo: 'raw-loaves',
    description: `Conferences are full of success. For 1 hour we’d like the other thing. Mateo Quiroga poured out 44 barrels in a single afternoon. Samira Haddad made a week of cheese that squeaked, and nobody knows why. Owen Lindqvist built an oven that leaned.

June Abernathy hosts, and she has a rule: each story has to include the amount of money, the moment they knew, and the thing they changed the next morning. She has also asked for physical evidence, so expect a jar or 2 that stays closed.

The last 20 minutes belong to you. Bring a photo or a smell you can describe, and the 4 of them will try to work out what happened in your kitchen.`
  },
  {
    id: 'look-closer',
    kind: 'workshop',
    title: 'Look closer: microscopes for cooks',
    summary: 'See your own starter at 400 times its size, and draw what you find.',
    topic: 'microbes',
    level: 'everyone',
    room: 'kitchen',
    day: FRI,
    from: '16:45',
    to: '18:00',
    speakers: ['hanna-aldersey'],
    seats: 12,
    photo: 'blue-mold-macro',
    description: `Hanna Aldersey unpacks 6 school microscopes, and you share 1 with a partner. She has slides of yeast, of rind, and of the blue in blue cheese. The best ones will be yours, so bring a spoonful of something alive in a small sealed jar.

You’ll learn to make a slide in under 1 minute, to find the edge of a drop, and to tell yeast from bacteria by size alone. Then you draw. Hanna is strict about this part and kind about the results, since the point is to keep looking after you think you’ve seen it.

At the end the drawings go up on the kitchen wall for the rest of the weekend. No drawing skill is needed. Glasses can stay on.`
  },
  {
    id: 'the-long-table',
    kind: 'dinner',
    title: 'The long table',
    summary: '1 table, 180 seats, and 5 courses in which something has fermented.',
    level: 'everyone',
    room: 'yard',
    day: FRI,
    from: '19:00',
    to: '22:00',
    speakers: ['simone-baptiste'],
    seats: 180,
    photo: 'long-table-sunset',
    description: `The Tan Yard holds 1 table that is 220 feet long. Simone Baptiste cooks for all of it at once, and the food goes down the middle on boards, so you’ll have to talk to the person across from you.

There are 5 courses. Rye bread and cultured butter come first, then pickled okra and greens, beans cooked with miso, a braise with sour cabbage, and a rice pudding that has been left to its own devices overnight. Meat is served apart, so that the main dishes work for nearly everyone.

Beer from Third Shift is on the table, next to a sparkling tea that got the same care. The dinner is included in your ticket, and it needs a seat of its own because the table does end somewhere.`
  },

  // -------------------------------------------------------------- Saturday
  {
    id: 'saturday-breakfast',
    kind: 'break',
    title: 'Doors, coffee, and congee',
    room: 'yard',
    day: SAT,
    from: '08:45',
    to: '09:30'
  },
  {
    id: 'miso-for-december',
    kind: 'workshop',
    title: 'Miso you will open in December',
    summary: 'Mash, salt, pack, and label 1 jar. Then forget it for 7 months.',
    topic: 'microbes',
    level: 'home',
    room: 'kitchen',
    day: SAT,
    from: '09:15',
    to: '10:30',
    speakers: ['mika-santos'],
    seats: 18,
    photo: 'kitchen-workbench',
    description: `Miso is 4 ingredients and a long wait. Mika Santos does the first part with you in 75 minutes, and you do the second part in a cupboard.

You’ll mash warm Wisconsin soybeans by hand, mix them with rice koji and salt, and throw the paste into the jar in balls, hard, to knock the air out. It’s loud and very satisfying at 9:15 in the morning. Mika explains what each week in the dark will do, what the dark liquid on top is, and why you should be suspicious if it’s boring.

You take home 1 jar with a date on the lid. On December 15, everyone from the workshop gets a reminder card in the mail that Mika writes by hand.`
  },
  {
    id: 'the-city-that-smelled-of-yeast',
    kind: 'talk',
    title: 'The city that smelled of yeast',
    summary: 'Who really made Milwaukee’s beer, bread, and leather, from the payrolls.',
    topic: 'beer',
    level: 'everyone',
    room: 'beamhouse',
    day: SAT,
    from: '09:30',
    to: '10:15',
    speakers: ['odessa-merriweather'],
    photo: 'brick-arches-milwaukee',
    description: `On a warm day in 1910 you could tell which part of Milwaukee you were in with your eyes shut. Yeast meant the breweries, tanbark meant the river, and rye meant the side streets at 4 in the morning.

Odessa Merriweather has spent 30 years with the payrolls of those buildings. They list the women on the bottling lines, the Black tannery workers who were given the wettest jobs, and the bakers who sold through a side window because they couldn’t rent the front. Their names are in the records, and almost never on the walls.

She tells the story of this building too, and of 3 people who worked in the hall you’ll be sitting in. It’s the best history of the city you’ll hear in 45 minutes.`
  },
  {
    id: 'koji-is-not-a-shortcut',
    kind: 'talk',
    title: 'Koji is not a shortcut',
    summary: 'A slow talk about a fast mold, by someone who sleeps next to it.',
    topic: 'microbes',
    level: 'pro',
    room: 'beamhouse',
    day: SAT,
    from: '10:40',
    to: '11:20',
    speakers: ['robin-takeda'],
    photo: 'stoneware-crocks',
    description: `Koji is in every ambitious kitchen now, and it’s often asked to do in 2 days what used to take 2 years. Robin Takeda thinks that’s a little rude.

Robin explains what the mold does on a grain of rice over 48 hours, using temperature logs from 1 real batch, with the alarms at 2 a.m. and 5 a.m. left in. You’ll see where heat makes sweetness, where it makes savoriness, and where it makes something that smells like nail polish.

The second half is practical: how to judge koji you buy, how to store it, and 3 uses in a restaurant that respect the time it took. There’s also 1 use Robin would like to never see again, and yes, it involves steak.`
  },
  {
    id: 'hot-sauce-has-a-pulse',
    kind: 'talk',
    title: 'Hot sauce has a pulse',
    summary: 'A retired band director on tempo, patience, and 100 days of peppers.',
    topic: 'pickles',
    level: 'home',
    room: 'loft',
    day: SAT,
    from: '10:40',
    to: '11:20',
    speakers: ['ramon-ibarra'],
    photo: 'spices-spoons',
    description: `Ramón Ibarra taught 7th graders to play in time for 31 years. Pepper mash, he says, is easier to teach, but it has the same problem: everyone rushes the slow part.

He takes a batch from the first day to day 100. The bubbles come fast at first, at about 1 a second, then slow to a walk, then stop. He has recorded it through a contact microphone, and you’ll hear the whole ferment in 90 seconds.

You’ll get the exact ratio he uses, the reason he blends 3 peppers instead of chasing heat, and what to do with the pulp that most people throw out. There are 4 sauces to try at the end, in order, and he’ll conduct.`
  },
  {
    id: 'fresh-curd-in-75-minutes',
    kind: 'workshop',
    title: 'Fresh curd in 75 minutes',
    summary: 'From a pot of milk to warm cheese on bread before lunch.',
    topic: 'cheese',
    level: 'home',
    room: 'kitchen',
    day: SAT,
    from: '11:00',
    to: '12:15',
    speakers: ['samira-haddad'],
    seats: 14,
    photo: 'hands-curd',
    description: `Samira Haddad starts the clock when the milk goes on the stove. In 75 minutes you’ll have made ackawi, a white cheese that is soft, salty, and best while it’s still warm.

You work in pairs, with 1 pot for 2 people. You’ll heat the milk slowly, add rennet, and then do the hardest thing in cheesemaking, which is to leave it alone for 20 minutes. Samira fills the wait with stories of batches that failed and how to see it coming. Then you cut, drain, press by hand, and eat.

You go home with the recipe scaled for 1 gallon, a square of cheesecloth, and the name of a thermometer that costs 12 dollars. It works on an ordinary stove.`
  },
  {
    id: 'bread-for-900-children',
    kind: 'talk',
    title: 'Bread for 900 children',
    summary: 'Real bread, every school day, on the ordinary lunch budget.',
    topic: 'bread',
    level: 'pro',
    room: 'beamhouse',
    day: SAT,
    from: '11:40',
    to: '12:20',
    speakers: ['talia-broussard'],
    photo: 'proofing-baskets',
    description: `Talia Broussard gets the same amount of money for a school lunch as everyone else in the country. From that she bakes 900 portions of slow-fermented wheat bread a day, and the children finish it.

She shows how. You’ll see her spreadsheet, her 4 a.m. timeline, and the 3 machines that made it possible, 2 of which were already in the building under a tarp. She explains how a long, cold rise saved her both labor and flour, and how she got it past the people who said it couldn’t meet the rules.

The talk ends with a list of what to ask your own school district, in the order in which to ask it. She has done this 5 times now, and it works better in September.`
  },
  {
    id: 'sorghum-beer-is-for-today',
    kind: 'talk',
    title: 'Sorghum beer is for today',
    summary: 'A beer that is sour, cloudy, shared, and gone by the weekend.',
    topic: 'beer',
    level: 'everyone',
    room: 'loft',
    day: SAT,
    from: '11:40',
    to: '12:20',
    speakers: ['emeka-obiora'],
    photo: 'beer-barrel',
    description: `Emeka Obiora is often asked how long his beer keeps. It doesn’t. It’s ready on the 3rd day, best that evening, and vinegar by Sunday, and in his village that was the entire point: you made it when people were coming.

He explains how sorghum becomes beer, from sprouting the grain in wet sacks to the 2 ferments, 1 sour and 1 strong, that run side by side in the same pot. As an engineer, he has diagrams. As a brewer, he has opinions about people who add hops.

You’ll taste a batch he started here on Wednesday, from a shared bowl or from your own cup. The alcohol is about 3 percent, and there’s an unfermented version for everyone else.`
  },
  {
    id: 'saturday-lunch',
    kind: 'break',
    title: 'Lunch and the swap table',
    room: 'yard',
    day: SAT,
    from: '12:20',
    to: '13:30'
  },
  {
    id: 'rye-in-a-loaf-pan',
    kind: 'workshop',
    title: 'Rye in a loaf pan',
    summary: 'The bread that forgives you, with starter to take home.',
    topic: 'bread',
    level: 'home',
    room: 'kitchen',
    day: SAT,
    from: '13:15',
    to: '14:45',
    speakers: ['camille-duarte'],
    seats: 16,
    photo: 'raw-loaves',
    description: `Rye doesn’t stretch, doesn’t hold a shape, and doesn’t care about your technique. Camille Duarte thinks it’s the best first bread for exactly those reasons.

You’ll mix a dark loaf with a spoon, spread it into a pan with wet hands, and learn to read the cracks on top, which tell you when it’s ready better than any clock does. While it rises, Camille cuts 1 loaf from yesterday, 1 from last week, and 1 from 3 weeks ago, and you find out that the oldest might win.

Your loaf goes home unbaked in its pan, with a card for your own oven. You also get 50 grams of the starter from her Friday talk, which is 41 years old and asks for very little.`
  },
  {
    id: 'why-good-cheese-smells-wrong',
    kind: 'talk',
    title: 'Why good cheese smells wrong',
    summary: 'A guided sniff of 6 jars, from hay to gym bag.',
    topic: 'cheese',
    level: 'everyone',
    room: 'beamhouse',
    day: SAT,
    from: '13:30',
    to: '14:15',
    speakers: ['june-abernathy'],
    photo: 'blue-mold-macro',
    description: `The molecule that makes a washed-rind cheese delicious is also on your feet. Your brain knows this and has to decide, in about half a second, which story to believe.

June Abernathy hands out 6 paper strips per seat and takes the whole hall through them together. You’ll smell butter, wet stone, pineapple, barn, struck match, and the famous one. She tells you what each is, which microbe made it, and how the same strip changes when she shows you a different picture.

By the end you’ll have words for things you could only point at before, and a better chance of liking a cheese you’ve been avoiding. If you’re sensitive to scents, the Drying Loft will show the talk on a screen without the strips.`
  },
  {
    id: 'wild-ale-without-the-mythology',
    kind: 'talk',
    title: 'Wild ale without the mythology',
    summary: 'No secret air, no magic valley. Just wood, time, and good records.',
    topic: 'beer',
    level: 'pro',
    room: 'loft',
    day: SAT,
    from: '14:30',
    to: '15:10',
    speakers: ['mateo-quiroga'],
    photo: 'copper-hatch',
    description: `There’s a romantic story about sour beer: open the roof, let in the night air of 1 special valley, and wait. Mateo Quiroga tested it. He set out 40 buckets in 40 places across Michigan, and 31 made decent beer.

He explains what does matter, which is the wood, the temperature curve, and what you do when a barrel gets sick in month 7. He shares his blending notes from last year, with the scores, the costs, and the 1 blend he regrets.

It’s a talk for brewers and for anyone who has paid 30 dollars for a bottle and wondered what they were paying for. A tasting of 2 barrels follows, 1 of which is on its way down the drain.`
  },
  {
    id: 'bottle-a-small-beer',
    kind: 'workshop',
    title: 'Bottle a small beer',
    summary: 'Malt it, taste it, fill it, cap it. 6 bottles under 3 percent.',
    topic: 'beer',
    level: 'home',
    room: 'kitchen',
    day: SAT,
    from: '15:15',
    to: '16:30',
    speakers: ['marcus-tillery', 'daniel-petrakis'],
    seats: 12,
    photo: 'beer-glass',
    description: `Small beer is what people drank at breakfast for 500 years: light, fresh, and barely alcoholic. Marcus Tillery and Daniel Petrakis brewed one for this workshop 3 weeks ago, from grain that grew within sight of the brewery.

You’ll chew 4 malts and match each one to what you taste in the glass. Then you’ll siphon, fill, and cap 6 bottles by hand, with exactly enough sugar for the bubbles and not enough for an accident. Marcus explains how to tell the difference before it’s on your ceiling.

The bottles are ready in 10 days, and you take them home in a carrier. You must be 21 with an ID for this one. If you don’t drink, come anyway, because spitting is professional.`
  },
  {
    id: 'saturday-cheese-hour',
    kind: 'break',
    title: 'Cheese hour',
    room: 'yard',
    day: SAT,
    from: '15:30',
    to: '16:30'
  },
  {
    id: 'take-some-with-you',
    kind: 'talk',
    title: 'Take some with you',
    summary: 'We divide 1 starter among everyone in the room, and say goodbye.',
    topic: 'microbes',
    level: 'everyone',
    room: 'beamhouse',
    day: SAT,
    from: '16:45',
    to: '17:30',
    speakers: ['leila-farahani', 'camille-duarte'],
    photo: 'crusty-loaf-hands',
    description: `On Friday morning Camille Duarte feeds 1 bowl of rye starter at the front of the Beamhouse. It stands there for 2 days, and by Saturday afternoon it has met everybody’s breath, hands, and bread.

Leila Farahani takes a sample from before and a sample from after, and shows on the big screen who moved in. It’s a small experiment, and she can’t promise what it will find. Then we divide the bowl. Everyone who wants some gets 1 spoon in a paper cup, with a lid and 3 lines of instructions.

It’s how this bread has always traveled. Bring a coat pocket that stays upright, and write to us in a year to say how it’s doing.`
  }
];
