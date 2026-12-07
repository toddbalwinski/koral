import {
  exponents,
  integerAddSub,
  meanOfData,
  oneStepEquations,
  percentOf,
  unitRates,
} from './generators.mjs'

// Grade 6, written to the Virginia Standards of Learning strands named in each topic (original questions,
// not released test items). One question per line: question | right answer | wrong | wrong | wrong
export const grade6 = [
  { subject: 'math', topic: 'Integers (SOL 6.NS)', generate: () => integerAddSub(12, 61) },
  { subject: 'math', topic: 'Ratios and unit rates (SOL 6.NS)', generate: () => unitRates(10, 62) },
  { subject: 'math', topic: 'Percents (SOL 6.NS)', generate: () => percentOf(10, 63) },
  {
    subject: 'math',
    topic: 'Exponents and perfect squares (SOL 6.NS)',
    generate: () => exponents(10, 64),
  },
  {
    subject: 'math',
    topic: 'One-step equations (SOL 6.PFA)',
    generate: () => oneStepEquations(12, 65),
  },
  { subject: 'math', topic: 'Mean of a data set (SOL 6.PS)', generate: () => meanOfData(8, 66) },
  {
    subject: 'math',
    topic: 'Geometry and the coordinate plane (SOL 6.MG)',
    lines: `
The point (3, −2) is in which quadrant? | IV | I | II | III
The point (−4, 5) is in which quadrant? | II | I | III | IV
Which point is on the y-axis? | (0, 6) | (6, 0) | (1, 1) | (−2, 3)
What is the area of a triangle with base 10 and height 6? | 30 | 60 | 16 | 32
What is the area of a parallelogram with base 8 and height 5? | 40 | 13 | 20 | 26
The distance across a circle through its center is the | diameter | radius | circumference | area
The radius of a circle is 7 cm. What is its diameter? | 14 cm | 3.5 cm | 49 cm | 21 cm
Pi (π) is about | 3.14 | 2.14 | 31.4 | 0.314
Two figures with the same size and shape are | congruent | similar only | parallel | perpendicular
What is the distance between (2, 5) and (2, −3)? | 8 | 2 | 3 | 5
`,
  },
  {
    subject: 'math',
    topic: 'Integers (type the answer)',
    kind: 'number',
    generate: () => integerAddSub(10, 67, true),
  },
  {
    subject: 'reading',
    topic: 'Word meanings and roots (SOL 6.RV)',
    lines: `
The root "aud" in "audience" means | hear | see | write | carry
The prefix "inter-" in "international" means | between | under | before | against
The root "graph" in "autograph" means | write | self | far | light
"Benevolent" most nearly means | kind | angry | lazy | loud
The suffix "-ology" in "biology" means | study of | full of | without | able to
"Reluctant" most nearly means | unwilling | eager | tired | quick
The prefix "sub-" in "submarine" means | under | across | again | above
Which word is an antonym of "scarce"? | plentiful | rare | small | hidden
"Meticulous" most nearly means | very careful | very fast | very loud | very tall
The root "port" in "transport" means | carry | look | build | break
Which word has a negative connotation? | stubborn | determined | confident | brave
"The wind whispered through the trees" is an example of | personification | a simile | alliteration | hyperbole
`,
  },
  {
    subject: 'reading',
    topic: 'Literary text: theme, point of view, figurative language (SOL 6.RL)',
    lines: `
A story told by a character using "I" is in | first person | second person | third person | no point of view
The theme of a story is its | central message about life | setting | list of characters | title
"Her smile was as bright as the sun" is a | simile | metaphor | personification | onomatopoeia
"Time is a thief" is a | metaphor | simile | rhyme | fact
The turning point of a story is called the | climax | exposition | resolution | rising action
"I've told you a million times" is an example of | hyperbole | personification | alliteration | simile
A character who changes during a story is | dynamic | static | flat | minor
The problem a character faces is the | conflict | resolution | theme | setting
Hints about what will happen later are called | foreshadowing | flashback | dialogue | mood
The feeling a reader gets from a story is its | mood | plot | point of view | title
In third-person omniscient, the narrator knows | every character's thoughts | only one character's thoughts | nothing | only the setting
"Peter Piper picked a peck" shows | alliteration | metaphor | hyperbole | theme
`,
  },
  {
    subject: 'reading',
    topic: 'Informational text: main idea and evidence (SOL 6.RI)',
    lines: `
The most important point of a passage is its | main idea | detail | caption | glossary
A fact can be | proven true | only believed | a feeling | a guess
Which is an opinion? | Summer is the best season. | Summer comes after spring. | Water boils at 100 °C. | Virginia is a state.
A text that explains how to do something follows | sequence order | cause and effect | compare and contrast | problem and solution
Words like "because" and "as a result" signal | cause and effect | sequence | description | comparison
An author writes to persuade when they want readers to | agree or act | laugh | learn a fact only | relax
Details that back up a claim are called | evidence | headings | captions | titles
A short retelling of only the key ideas is a | summary | quotation | table of contents | caption
Words like "however" and "similarly" signal | compare and contrast | sequence | cause and effect | description
Bold words in a textbook are often defined in the | glossary | index | title page | caption
`,
  },
  {
    subject: 'reading',
    topic: 'Language usage: grammar and punctuation (SOL 6.LU)',
    lines: `
Which sentence is correct? | Their dog is barking. | There dog is barking. | They're dog is barking. | Thier dog is barking.
Choose the correct pronoun: "Maria and ___ went to the store." | I | me | myself | mine
Which word is an adverb in "She ran quickly"? | quickly | ran | she | none
Which sentence uses a comma correctly? | After lunch, we played outside. | After, lunch we played outside. | After lunch we, played outside. | After lunch we played, outside.
A sentence with two independent clauses joined by "and" is | compound | simple | a fragment | complex
Which is a sentence fragment? | Running down the hall. | I ran down the hall. | She runs fast. | We ran.
Which verb agrees with the subject? "The group of students ___ ready." | is | are | were | be
Which word is a conjunction? | but | quickly | blue | under
Which uses an apostrophe correctly? | the girl's backpack | the girls's backpack | the girl'z backpack | the girls backpack's
Choose the correct verb: "Yesterday we ___ to the museum." | went | go | goes | going
`,
  },
  {
    subject: 'science',
    topic: 'Energy and its forms (SOL Science 6)',
    lines: `
Energy stored in food and batteries is | chemical energy | thermal energy | sound energy | light energy
A moving bicycle has | kinetic energy | only potential energy | no energy | nuclear energy
A book on a high shelf has | potential energy | kinetic energy | sound energy | electrical energy
A solar panel changes light energy into | electrical energy | chemical energy | sound energy | nuclear energy
Which is a renewable energy source? | wind | coal | oil | natural gas
Most energy on Earth comes from | the Sun | the Moon | volcanoes | the ocean floor
Fossil fuels formed from | ancient plants and animals | melted rock | ocean salt | moonlight
In a toaster, electrical energy becomes | thermal energy | chemical energy | nuclear energy | kinetic energy only
`,
  },
  {
    subject: 'science',
    topic: 'The solar system (SOL Science 6)',
    lines: `
Which planet is closest to the Sun? | Mercury | Venus | Earth | Mars
Which planet is the largest? | Jupiter | Saturn | Earth | Neptune
Gravity keeps the planets in orbit around | the Sun | the Moon | Earth | Jupiter
The Moon's phases happen because we see different parts of its | sunlit side | dark side | shadow on Earth | craters
Seasons on Earth are caused mainly by | the tilt of Earth's axis | the distance to the Moon | clouds | ocean tides
Which planets are the rocky inner planets? | Mercury, Venus, Earth, Mars | Jupiter, Saturn, Uranus, Neptune | Earth and Jupiter only | Mars and Saturn only
Ocean tides are caused mainly by the | Moon's gravity | wind | Sun's light | Earth's core
One trip of Earth around the Sun takes about | one year | one day | one month | one week
`,
  },
  {
    subject: 'science',
    topic: 'Matter, atoms and water (SOL Science 6)',
    lines: `
The smallest unit of an element is | an atom | a cell | a compound | a mixture
H2O is the chemical formula for | water | salt | oxygen | carbon dioxide
The center of an atom is the | nucleus | electron | shell | molecule
A substance made of two or more elements chemically joined is | a compound | an element | an atom | a mixture
Water is called the universal solvent because it | dissolves many substances | is always cold | never freezes | is a gas
Ice floats because it is | less dense than liquid water | heavier than water | made of salt | a gas
Water changing from liquid to gas is | evaporation | condensation | freezing | melting
Elements are arranged by atomic number in the | periodic table | food web | water cycle | rock cycle
`,
  },
  {
    subject: 'science',
    topic: 'Air, weather and watersheds (SOL Science 6)',
    lines: `
The layer of air we live in is the | troposphere | stratosphere | mesosphere | thermosphere
The ozone layer protects us from | ultraviolet rays | rain | wind | earthquakes
Air pressure is measured with a | barometer | thermometer | ruler | rain gauge
A watershed is land that | drains into a body of water | has no water | is always frozen | is under the ocean
Virginia's rivers drain into the Chesapeake Bay, Albemarle Sound or the | Gulf of Mexico | Pacific Ocean | Great Lakes | Arctic Ocean
Wetlands help a watershed by | filtering water | causing floods | making salt | blocking sunlight
The most common gas in Earth's air is | nitrogen | oxygen | carbon dioxide | helium
Clouds form when water vapor | condenses | evaporates | melts | freezes into rock
`,
  },
  {
    subject: 'social-studies',
    topic: 'Reconstruction and the West (SOL USII)',
    lines: `
The period after the Civil War when the South was rebuilt is called | Reconstruction | the Revolution | the Depression | the Cold War
The 13th Amendment | ended slavery | gave women the vote | created income tax | ended Prohibition
The 15th Amendment gave the vote to | African American men | women | 18-year-olds | landowners only
The Homestead Act gave settlers | free land in the West | free schooling | railroad jobs | gold
The transcontinental railroad was finished in | 1869 | 1776 | 1929 | 1945
Laws that kept Black and white Americans apart were called | Jim Crow laws | Bill of Rights | New Deal laws | Homestead laws
Booker T. Washington believed in | education and job training | ending all schools | moving west only | a new king
Ida B. Wells worked against | lynching and injustice | railroads | immigration | voting
`,
  },
  {
    subject: 'social-studies',
    topic: 'Industry, immigration and reform (SOL USII)',
    lines: `
Most immigrants around 1900 arrived through | Ellis Island | Jamestown | Alaska | Hawaii
The Industrial Revolution brought | factories and big cities | fewer machines | smaller cities | no new inventions
Thomas Edison is known for | the light bulb | the telephone | the airplane | the cotton gin
Alexander Graham Bell invented the | telephone | light bulb | radio | car
Henry Ford made cars cheaper with the | assembly line | steam engine | telegraph | railroad
Labor unions worked for | better pay and safer jobs | longer workdays | child labor | lower wages
The 19th Amendment gave the vote to | women | 18-year-olds | immigrants | children
Susan B. Anthony worked for | women's suffrage | building railroads | ending the telephone | the gold rush
`,
  },
  {
    subject: 'social-studies',
    topic: 'The World Wars and the Great Depression (SOL USII)',
    lines: `
The stock market crash of 1929 began the | Great Depression | Civil War | Cold War | Revolution
Franklin D. Roosevelt's programs to fight the Depression were the | New Deal | Square Deal | Fair Deal | Marshall Plan
The United States entered World War II after the attack on | Pearl Harbor | Boston | New York | Yorktown
The Allies in World War II included the United States, Great Britain and the | Soviet Union | Axis | Ottoman Empire | Confederacy
The Holocaust was the killing of millions of | Jewish people and others by the Nazis | soldiers only | sailors | farmers
World War I ended in | 1918 | 1865 | 1945 | 1776
During World War II, many women worked in | factories | castles | the Senate only | gold mines
The atomic bombs were dropped on | Japan | Germany | Italy | France
`,
  },
  {
    subject: 'social-studies',
    topic: 'Civil rights and modern America (SOL USII)',
    lines: `
Brown v. Board of Education (1954) ended | segregation in public schools | slavery | women's voting limits | the draft
Rosa Parks is known for | the Montgomery bus boycott | the first flight | the light bulb | the New Deal
Martin Luther King Jr. gave the "I Have a Dream" speech in | Washington, D.C. | Richmond | Boston | Chicago
The Civil Rights Act of 1964 banned | discrimination | voting | schools | factories
The Cold War was a rivalry between the United States and the | Soviet Union | Great Britain | Canada | Mexico
The first person to walk on the Moon was | Neil Armstrong | John Glenn | Sally Ride | Amelia Earhart
The Berlin Wall fell in | 1989 | 1945 | 1865 | 2001
The Voting Rights Act of 1965 protected the right to | vote | own slaves | go west | build factories
`,
  },
]
