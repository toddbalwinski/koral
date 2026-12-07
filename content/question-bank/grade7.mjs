import { integerMulDiv, percentOf, proportions, twoStepEquations } from './generators.mjs'

// Grade 7, written to the Virginia Standards of Learning strands named in each topic (original questions,
// not released test items). One question per line: question | right answer | wrong | wrong | wrong
export const grade7 = [
  {
    subject: 'math',
    topic: 'Integer multiplication and division (SOL 7.CE)',
    generate: () => integerMulDiv(12, 71),
  },
  {
    subject: 'math',
    topic: 'Two-step equations (SOL 7.PFA)',
    generate: () => twoStepEquations(12, 72),
  },
  { subject: 'math', topic: 'Proportions (SOL 7.PFA)', generate: () => proportions(10, 73) },
  { subject: 'math', topic: 'Percents (SOL 7.CE)', generate: () => percentOf(8, 74) },
  {
    subject: 'math',
    topic: 'Slope and proportional relationships (SOL 7.PFA)',
    lines: `
A line rises 6 units for every 2 units it runs. What is its slope? | 3 | 4 | 8 | 12
The slope of a horizontal line is | 0 | 1 | undefined | −1
In y = 4x, what is the constant of proportionality? | 4 | x | y | 0
A line that goes down from left to right has a slope that is | negative | positive | zero | undefined
Which equation shows a proportional relationship? | y = 5x | y = 5x + 2 | y = x + 5 | y = 5
In y = 2x + 3, what is the y-intercept? | 3 | 2 | 5 | 0
A car goes 120 miles in 2 hours at a steady speed. What is the rate? | 60 miles per hour | 120 miles per hour | 240 miles per hour | 30 miles per hour
On a graph, a proportional relationship is a straight line through | the origin | (1, 1) only | the y-axis at 5 | no points
`,
  },
  {
    subject: 'math',
    topic: 'Volume, surface area and probability (SOL 7.MG, 7.PS)',
    lines: `
What is the volume of a rectangular prism 4 by 3 by 5? | 60 | 12 | 47 | 94
What is the surface area of a cube with edges of 2? | 24 | 8 | 12 | 16
A fair coin is flipped. What is the probability of heads? | 1/2 | 1/4 | 1 | 0
A number cube is rolled. What is the probability of rolling a 3? | 1/6 | 1/3 | 1/2 | 3/6
A bag has 3 red and 5 blue marbles. What is P(red)? | 3/8 | 3/5 | 5/8 | 1/3
An event that is certain has a probability of | 1 | 0 | 1/2 | 10
An event that is impossible has a probability of | 0 | 1 | 1/2 | −1
Similar figures have the same | shape | size and shape | area | perimeter
`,
  },
  {
    subject: 'math',
    topic: 'Integer multiplication and division (type the answer)',
    kind: 'number',
    generate: () => integerMulDiv(10, 75, true),
  },
  {
    subject: 'reading',
    topic: 'Word meanings and context clues (SOL 7.RV)',
    lines: `
The root "chron" in "chronological" means | time | sound | life | earth
The root "spect" in "inspect" means | look | carry | break | throw
The prefix "mis-" in "misunderstand" means | wrongly | again | before | not quite
"Ambiguous" most nearly means | unclear | obvious | angry | ancient
"Diligent" most nearly means | hardworking | careless | sleepy | rude
Which word is a synonym for "abundant"? | plentiful | scarce | tiny | empty
The prefix "anti-" in "antibacterial" means | against | with | under | many
"Resilient" most nearly means | able to recover quickly | easily broken | very old | quiet
The root "bio" in "biography" means | life | book | write | sun
Which word has a positive connotation? | thrifty | cheap | stingy | greedy
"Ominous" most nearly means | threatening | cheerful | tiny | sweet
"The classroom was a zoo" is an example of a | metaphor | simile | fact | rhyme
`,
  },
  {
    subject: 'reading',
    topic: 'Literary text: character, conflict, theme (SOL 7.RL)',
    lines: `
A conflict between a character and nature is | external | internal | resolved | a theme
A character struggling with a hard choice has an | internal conflict | external conflict | a setting | a resolution
The main character of a story is the | protagonist | antagonist | narrator always | author
The character who works against the main character is the | antagonist | protagonist | narrator | hero
A scene that shows events from the past is a | flashback | foreshadowing | climax | resolution
When readers know something a character does not, it is | dramatic irony | a simile | alliteration | the climax
The way an author reveals a character's personality is | characterization | setting | rhyme scheme | the title
A poem's pattern of end rhymes is its | rhyme scheme | meter | theme | stanza count
A group of lines in a poem is a | stanza | paragraph | chapter | verse book
The end of a story where the conflict is solved is the | resolution | rising action | exposition | climax
`,
  },
  {
    subject: 'reading',
    topic: 'Informational text: claims and evidence (SOL 7.RI)',
    lines: `
In an argument, the author's main position is the | claim | evidence | counterclaim | heading
An opposing point of view in an argument is a | counterclaim | claim | summary | caption
Which is the strongest evidence for a claim? | data from a reliable study | a rumor | a guess | the author's feelings
A source written by someone who was there is a | primary source | secondary source | dictionary | novel
A textbook about the Civil War is a | secondary source | primary source | diary | letter from the war
An author's bias is | a one-sided view | a neutral fact | a citation | a summary
Persuasive writing often uses | emotional appeals | only definitions | rhyme | stage directions
To paraphrase means to | restate in your own words | copy word for word | skip | make up facts
`,
  },
  {
    subject: 'reading',
    topic: 'Language usage: sentences and punctuation (SOL 7.LU)',
    lines: `
Which sentence is complex? | Because it rained, we stayed inside. | It rained. | It rained and we stayed in. | Stay inside.
Which word is a preposition in "The cat hid under the bed"? | under | cat | hid | bed
A semicolon can join two | independent clauses | nouns | adjectives | letters
Which sentence uses the correct verb tense? | She has finished her homework. | She have finished her homework. | She finish her homework yesterday. | She finishing her homework.
Choose the correct word: "The team ___ its best game." | played | play | playing | plays it
Which is a run-on sentence? | I like pizza it is tasty. | I like pizza. | I like pizza because it is tasty. | Pizza is tasty.
Which pronoun is correct? "Give the book to Sam and ___." | me | I | myself | mine
Which word in "We visited the museum in richmond" needs a capital letter? | richmond | museum | visited | in
`,
  },
  {
    subject: 'science',
    topic: 'Cells (SOL Life Science)',
    lines: `
The basic unit of life is the | cell | atom | organ | tissue
The control center of a cell is the | nucleus | cell wall | vacuole | ribosome
Plant cells have a cell wall and | chloroplasts | no membrane | bones | hair
The part of the cell that releases energy from food is the | mitochondrion | chloroplast | nucleus | cell wall
A group of similar cells working together is a | tissue | organ system | organism | molecule
The cell theory says all living things are made of | cells | atoms only | water only | rocks
Bacteria cells do not have a | nucleus | membrane | cytoplasm | ribosomes
Cell division that makes two identical cells is | mitosis | photosynthesis | respiration | digestion
`,
  },
  {
    subject: 'science',
    topic: 'Classification and genetics (SOL Life Science)',
    lines: `
The scientific name of an organism uses its genus and | species | kingdom | phylum | family
Organisms that make their own food are | producers | consumers | decomposers | predators
An inherited trait is passed from | parents to offspring | friends | the environment only | teachers
DNA is found in the cell's | nucleus | cell wall | vacuole only | membrane only
A dominant allele is shown with a | capital letter | lowercase letter | number | symbol
Animals with a backbone are | vertebrates | invertebrates | fungi | bacteria
Mushrooms belong to the kingdom | Fungi | Plantae | Animalia | Protista
A change in an organism's DNA is a | mutation | habitat | adaptation only | population
`,
  },
  {
    subject: 'science',
    topic: 'Ecosystems and photosynthesis (SOL Life Science)',
    lines: `
Photosynthesis uses sunlight, water and | carbon dioxide | oxygen | nitrogen | sugar
Photosynthesis releases | oxygen | carbon dioxide | nitrogen | smoke
Organisms that break down dead matter are | decomposers | producers | herbivores | predators
All the populations living in one area form a | community | species | cell | organ
A relationship where both organisms benefit is | mutualism | parasitism | predation | competition
A tick feeding on a dog is an example of | parasitism | mutualism | commensalism | photosynthesis
The role an organism plays in its ecosystem is its | niche | habitat | biome | population
Natural selection means organisms best suited to their environment | survive and reproduce more | all die | stop changing | move away
`,
  },
  {
    subject: 'social-studies',
    topic: 'Foundations of government (SOL CE)',
    lines: `
The first ten amendments to the Constitution are the | Bill of Rights | Declaration of Independence | Articles of Confederation | Preamble
The First Amendment protects freedom of | speech, religion and the press | owning slaves | taxes | travel to space
The three branches of government are legislative, executive and | judicial | military | state | local
Congress is part of the | legislative branch | executive branch | judicial branch | state government
The President leads the | executive branch | legislative branch | judicial branch | Supreme Court
Checks and balances keep any branch from | becoming too powerful | making laws | having judges | holding elections
The Virginia Declaration of Rights was written by | George Mason | George Washington | Patrick Henry | John Smith
The opening of the Constitution that states its goals is the | Preamble | Bill of Rights | First Amendment | Amendment process
`,
  },
  {
    subject: 'social-studies',
    topic: 'Citizenship and the courts (SOL CE)',
    lines: `
A person born in the United States is a citizen by | birth | naturalization | election | taxes
Becoming a citizen through a legal process is | naturalization | inheritance | an amendment | a veto
Citizens 18 and older have the right to | vote | serve in Congress at once | print money | ignore laws
Serving on a jury is a | responsibility of citizens | job only for judges | right of children | tax
The highest court in the United States is the | Supreme Court | Circuit Court | Congress | Cabinet
The power of courts to decide if a law is constitutional is | judicial review | a veto | a filibuster | an election
In Virginia, the state legislature is the | General Assembly | Congress | Supreme Court | Cabinet
The Governor of Virginia leads the state's | executive branch | judicial branch | legislative branch | county boards
`,
  },
  {
    subject: 'social-studies',
    topic: 'Economics (SOL CE)',
    lines: `
What you give up when you make a choice is the | opportunity cost | profit | tax | budget
When demand goes up and supply stays the same, prices usually | rise | fall | stay at zero | disappear
The U.S. economy is mainly a | mixed market economy | command economy | traditional economy | barter system only
Money the government collects to pay for services is | taxes | profit | wages | interest
A plan for spending and saving money is a | budget | loan | tax | tariff
The money a business keeps after paying its costs is | profit | revenue only | a tax | a wage
A tax on imported goods is a | tariff | sales tax | wage | dividend
Scarcity means | wants are greater than resources | resources are unlimited | everything is free | there are no choices
`,
  },
  {
    subject: 'science',
    topic: 'Body systems and plant structures (SOL Life Science)',
    lines: `
The system that moves blood through the body is the | circulatory system | digestive system | skeletal system | nervous system
The lungs belong to the | respiratory system | circulatory system | muscular system | excretory system
The brain and nerves make up the | nervous system | digestive system | immune system | skeletal system
White blood cells help the body | fight infection | digest food | carry oxygen | grow hair
Plants take in water through their | roots | flowers | seeds | pollen
Tiny openings on leaves that let gases in and out are | stomata | roots | petals | xylem
Tubes that carry water up a plant are | xylem | phloem | stomata | chloroplasts
The part of a flower that makes pollen is the | stamen | pistil | root | stem
`,
  },
  {
    subject: 'social-studies',
    topic: 'Elections and local government (SOL CE)',
    lines: `
Political parties try to | win elections | make coins | run the courts | write the Constitution
A person who runs for office is a | candidate | judge | juror | lobbyist
The number of electoral votes a state has depends on its | members of Congress | land area | capital city | governor
Virginia's counties and cities are run by | local governments | the Supreme Court | other states | the President
A small group that tries to influence government is an | interest group | jury | court | Cabinet
Voting in secret is called a | secret ballot | town meeting | veto | census
The census counts the population every | 10 years | 2 years | 4 years | 50 years
A law made by a city or county is an | ordinance | amendment | treaty | verdict
`,
  },
]
