import { addSubtract, divisionFacts, multiplicationFacts, perimeterArea } from './generators.mjs'

// One question per line: question | right answer | wrong | wrong | wrong
// (2-4 choices total). Add new questions at the END of a topic so existing ids stay stable.
export const grade3 = [
  { subject: 'math', topic: 'Multiplication facts', generate: () => multiplicationFacts(20) },
  { subject: 'math', topic: 'Division facts', generate: () => divisionFacts(15) },
  { subject: 'math', topic: 'Addition and subtraction', generate: () => addSubtract(15) },
  { subject: 'math', topic: 'Perimeter and area', generate: () => perimeterArea(12) },
  {
    subject: 'math',
    topic: 'Fractions',
    lines: `
Which fraction means 1 out of 4 equal parts? | 1/4 | 4/1 | 1/2 | 3/4
A pizza is cut into 8 equal slices. You eat 3 slices. What fraction did you eat? | 3/8 | 8/3 | 3/5 | 5/8
Which is greater: 1/2 or 1/4? | 1/2 | 1/4 | They are equal | You cannot tell
Which fraction is equal to 2/4? | 1/2 | 1/4 | 2/3 | 3/4
In the fraction 3/5, what does the 5 tell you? | The number of equal parts in the whole | The number of parts we are counting | The number of wholes | Nothing
Which fraction is the smallest? | 1/8 | 1/2 | 1/4 | 1/3
The fraction 4/4 is equal to what? | 1 whole | 0 | 4 | 1/4
Which fraction is the greatest? | 3/4 | 1/4 | 2/4 | 0/4
Four friends share a sandwich equally. What fraction does each friend get? | 1/4 | 1/2 | 4 | 1/3
Which fraction is equal to 1 whole? | 6/6 | 1/6 | 0/6 | 5/6
Which is true? | 2/3 > 1/3 | 2/3 < 1/3 | 2/3 = 1/3 | 2/3 = 3/2
Which fraction names the shaded part if 2 of 3 equal parts are shaded? | 2/3 | 3/2 | 1/3 | 2/2
`,
  },
  {
    subject: 'math',
    topic: 'Time and money',
    lines: `
How many minutes are in one hour? | 60 | 30 | 100 | 24
The short hand points to 3 and the long hand points to 12. What time is it? | 3:00 | 12:03 | 3:12 | 12:00
The long hand points to the 6. How many minutes past the hour is it? | 30 | 6 | 15 | 60
The long hand points to the 3. How many minutes past the hour is it? | 15 | 3 | 30 | 45
How many cents is a quarter worth? | 25 | 10 | 5 | 50
How much are 3 dimes worth? | 30¢ | 3¢ | 13¢ | 15¢
How many cents is a nickel worth? | 5 | 1 | 10 | 25
What are 2 quarters worth? | 50¢ | 25¢ | 20¢ | 75¢
How much are 1 quarter and 1 dime worth? | 35¢ | 30¢ | 25¢ | 15¢
A game starts at 2:15 and lasts 30 minutes. When does it end? | 2:45 | 3:00 | 2:30 | 3:15
How many days are in one week? | 7 | 5 | 10 | 12
How many quarters make one dollar? | 4 | 2 | 10 | 100
6:30 is also called | half past six | quarter past six | six forty | quarter to six
`,
  },
  {
    subject: 'reading',
    topic: 'Synonyms and antonyms',
    lines: `
Which word means almost the same as big? | large | tiny | thin | quiet
Which word is the opposite of hot? | cold | warm | sunny | boiling
A synonym for happy is | glad | angry | sleepy | slow
Which word is the opposite of smooth? | rough | flat | shiny | slippery
A synonym for begin is | start | stop | finish | wait
Which word is the opposite of ancient? | modern | old | dusty | broken
A synonym for quick is | fast | slow | late | careful
Which word is the opposite of brave? | afraid | strong | bold | kind
A synonym for tired is | sleepy | awake | excited | hungry
Which word is the opposite of empty? | full | clean | hollow | open
A synonym for tiny is | small | huge | heavy | loud
Which word is the opposite of arrive? | leave | come | enter | stay
A synonym for shut is | close | open | break | push
`,
  },
  {
    subject: 'reading',
    topic: 'Nouns, verbs, and adjectives',
    lines: `
Which word is a noun in "The dog barked."? | dog | barked | the | loudly
Which word is a verb in "Maria runs fast."? | runs | Maria | fast
Which word is an adjective in "The red ball rolled away."? | red | ball | rolled | away
A noun is a word that names a | person, place, or thing | action | describing word | joining word
Which word is a verb? | jump | purple | table | happy
Which word is a proper noun? | Virginia | state | city | river
Which word is the adjective in "She has a soft blanket."? | soft | She | has | blanket
Which word is a plural noun? | cats | cat | run | big
Which word best completes "Birds ___ in the sky."? | fly | tall | nest | feather
Which kind of word describes a noun? | adjective | verb | noun | pronoun
Which kind of word shows action? | verb | noun | adjective | article
Which sentence uses a past-tense verb? | Yesterday we walked to school. | We walk to school. | We will walk to school. | We are walking to school.
`,
  },
  {
    subject: 'reading',
    topic: 'Prefixes and suffixes',
    lines: `
What does the prefix un- mean in unhappy? | not | again | before | full
What does the prefix re- mean? | again | not | under | after
What does the suffix -less mean in careless? | without | full of | able to | again
What does the suffix -ful mean in helpful? | full of | without | not | again
What does redo mean? | do again | do not | do first | do nothing
What does unfair mean? | not fair | fair again | very fair | before fair
Which word has a prefix? | rewrite | ride | red | rabbit
Which word has a suffix? | quickly | quick | quilt | quiz
What does joyful mean? | full of joy | without joy | joy again | not joy
What does the prefix dis- mean in disagree? | not or opposite of | again | many | before
`,
  },
  {
    subject: 'reading',
    topic: 'Homophones',
    lines: `
Which word completes "I can ___ the bird singing."? | hear | here | hair | her
Which word completes "Come ___ right now!"? | here | hear | hair | her
Which word completes "The dog wagged ___ tail."? | its | it's | its' | it
Which word completes "She has ___ new shoes."? | two | to | too | tow
Which word completes "Can I come ___?" | too | two | to | tue
Which word completes "We went ___ the park."? | to | too | two | tow
Which word completes "The ___ is shining."? | sun | son | sum | sung
Which word completes "I will ___ a letter."? | write | right | rite | wright
Which word completes "Turn ___ at the corner."? | right | write | rite | wright
Which word sounds the same as sea? | see | say | sew | sue
`,
  },
  {
    subject: 'science',
    topic: 'Life cycles and habitats',
    lines: `
What is the first stage in a butterfly's life cycle? | egg | chrysalis | adult | caterpillar
A caterpillar changes into a butterfly inside a | chrysalis | web | burrow | hive
What do plants need to make their own food? | sunlight, water, and air | milk | rocks and sand | meat
Which part of a plant takes in water from the soil? | roots | leaves | flower | petals
Which part of a flowering plant makes seeds? | flower | root | stem | bark
A habitat is | the place where an animal lives | what an animal eats | how an animal moves | an animal's baby
Which animal lives in the ocean? | dolphin | camel | owl | rabbit
Which of these is a producer? | grass | rabbit | hawk | snake
A baby frog that lives in water is called a | tadpole | pup | cub | larva
All animals lay eggs. | False | True
Which animal is a mammal? | dog | frog | shark | snake
Which animal is a reptile? | snake | frog | whale | bat
`,
  },
  {
    subject: 'science',
    topic: 'States of matter',
    lines: `
Which state of matter has its own shape? | solid | liquid | gas | steam
Frozen water is called | ice | steam | vapor | fog
When ice melts, it becomes | liquid water | a gas | a rock | sand
Which of these is a gas? | air | milk | rock | juice
Which of these is a liquid? | juice | rock | air | ice
What happens to water when it boils? | It becomes water vapor, a gas | It becomes ice | It disappears forever | It turns to sand
Solids | keep their shape | take the shape of their container | spread out to fill any space | cannot be touched
Liquids take the shape of | their container | a ball | nothing | a rock
Gas has no definite shape. | True | False
Melting is a change from | solid to liquid | liquid to gas | gas to solid | gas to liquid
When water vapor cools and turns into liquid droplets, it is called | condensation | evaporation | melting | freezing
`,
  },
  {
    subject: 'science',
    topic: 'Weather and the water cycle',
    lines: `
What is it called when liquid water changes to a gas? | evaporation | condensation | precipitation | freezing
Rain, snow, sleet, and hail are all kinds of | precipitation | evaporation | condensation | erosion
Which tool measures temperature? | thermometer | ruler | rain gauge | compass
Which tool measures how much rain falls? | rain gauge | thermometer | compass | scale
Clouds are made of | tiny water droplets or ice crystals | smoke | cotton | gas from the sun
What do we call the path water takes from the ground to the sky and back? | the water cycle | the food chain | a life cycle | the rock cycle
The Sun heats ocean water and causes | evaporation | erosion | gravity | hail
Wind is moving air. | True | False
Dark gray clouds usually mean | rain or storms are likely | clear skies | a heat wave | no change
Which season is usually the coldest? | winter | summer | spring | fall
`,
  },
  {
    subject: 'social-studies',
    topic: 'Communities and government',
    lines: `
A group of people who live and work in the same area is a | community | continent | planet | desert
Who is the leader of a city? | mayor | president | king | captain
Who is the leader of a state? | governor | mayor | principal | coach
A rule made by the government is a | law | wish | holiday | game
Which is a responsibility of a good citizen? | following rules and laws | ignoring rules | littering | skipping school
Voting is how citizens | choose their leaders | pay taxes | make food | build roads
Which community helper puts out fires? | firefighter | mail carrier | librarian | dentist
Which community helper delivers letters and packages? | mail carrier | doctor | baker | pilot
Taxes are money people pay to | the government to pay for services | a toy store | their friends | a bake sale
Which is a right of people in the United States? | freedom of speech | free candy | a free car | no school
`,
  },
  {
    subject: 'social-studies',
    topic: 'Maps and geography',
    lines: `
Which map tool shows north, south, east, and west? | compass rose | map key | title | scale
A map key (legend) tells you | what the symbols mean | the weather | the date | how old the map is
Which direction is the opposite of north? | south | east | west | up
A globe is a model of | Earth | the Moon | your town | the Sun
The seven large bodies of land on Earth are called | continents | states | oceans | countries
Which is the largest ocean? | Pacific | Atlantic | Indian | Arctic
The United States is on which continent? | North America | South America | Europe | Asia
The equator divides Earth into | northern and southern halves | east and west halves | land and water | hot and cold
On most maps, which direction is up? | north | south | east | west
A map scale helps you find | the real distance between places | the mapmaker's name | the weather | the population
`,
  },
  {
    subject: 'social-studies',
    topic: 'Needs, wants, goods, and services',
    lines: `
Which is a need? | food | video game | toy | candy
Which is a want? | video game | water | shelter | food
A good is | something you can touch and buy | work done for someone else | money | a job
A service is | work someone does for you | something you can hold | a coin | a store
A haircut is an example of a | service | good | tax | resource
A bicycle is an example of a | good | service | job | tax
A person who buys goods and services is a | consumer | producer | worker | banker
A person who makes goods or provides services is a | producer | consumer | customer | buyer
Money earned from working is called | income | tax | a loan | a bill
Saving money means | keeping it for later | spending it right away | giving it all away | losing it
`,
  },
  // Typed number answers (kind 'number'): students type the result, so there are no choices.
  {
    subject: 'math',
    topic: 'Multiplication facts (type the answer)',
    kind: 'number',
    generate: () => multiplicationFacts(15, 31),
  },
  {
    subject: 'math',
    topic: 'Addition and subtraction (type the answer)',
    kind: 'number',
    generate: () => addSubtract(12, 33),
  },
  {
    subject: 'social-studies',
    topic: 'Ancient civilizations (SOL 3)',
    lines: `
The ancient Egyptians built huge stone tombs called | pyramids | castles | igloos | skyscrapers
Ancient Egypt grew along the | Nile River | Amazon River | Mississippi River | Thames River
Ancient China built a long wall to keep out invaders: the | Great Wall | Berlin Wall | Hadrian's Wall | Wall Street
Ancient Greece is known for starting | democracy | the telephone | the Internet | baseball
The first Olympic Games were held in ancient | Greece | Rome | China | Mali
Ancient Rome built roads, bridges and water channels called | aqueducts | pyramids | pagodas | igloos
The empire of Mali grew rich from trading | gold and salt | oil | cars | computers
The ancient Chinese invented | paper | the airplane | the light bulb | the telephone
Rome was a republic, which means citizens | chose their leaders | had a king forever | had no laws | did not vote
Mali was in which part of the world? | West Africa | South America | Europe | Australia
`,
  },
]
