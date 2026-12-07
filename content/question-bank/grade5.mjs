import { decimalOperations, orderOfOperations, primesAndGcf, volume } from './generators.mjs'

// One question per line: question | right answer | wrong | wrong | wrong
export const grade5 = [
  { subject: 'math', topic: 'Decimal operations', generate: () => decimalOperations(12) },
  { subject: 'math', topic: 'Order of operations', generate: () => orderOfOperations(12) },
  { subject: 'math', topic: 'Volume', generate: () => volume(10) },
  { subject: 'math', topic: 'Primes and greatest common factor', generate: () => primesAndGcf(12) },
  {
    subject: 'math',
    topic: 'Fractions',
    lines: `
1/2 + 1/3 = ? | 5/6 | 2/5 | 1/5 | 2/6
3/4 − 1/2 = ? | 1/4 | 1/2 | 2/2 | 1/3
2/3 × 3/4 = ? | 1/2 | 5/7 | 6/7 | 1/12
1/2 ÷ 4 = ? | 1/8 | 2 | 1/6 | 4/2
3 ÷ 1/2 = ? | 6 | 1 1/2 | 1/6 | 5
2 1/2 + 1 1/4 = ? | 3 3/4 | 3 1/4 | 3 2/6 | 4
5/6 − 1/3 = ? | 1/2 | 4/3 | 2/3 | 1/6
3/5 × 10 = ? | 6 | 3/50 | 13/5 | 50
Which is greater: 3/8 or 1/2? | 1/2 | 3/8 | They are equal | You cannot tell
1/4 + 2/8 = ? | 1/2 | 3/12 | 3/8 | 2/32
A recipe uses 2/3 cup of sugar. You make half the recipe. How much sugar do you need? | 1/3 cup | 4/3 cups | 2/5 cup | 1/2 cup
Simplify 12/16. | 3/4 | 6/8 | 4/5 | 2/3
`,
  },
  {
    subject: 'math',
    topic: 'Place value and powers of 10',
    lines: `
10 × 10 × 10 = ? | 1,000 | 100 | 10,000 | 30
In 4,582, what is the value of the 5? | 500 | 5 | 50 | 5,000
3.4 × 10 = ? | 34 | 3.4 | 340 | 0.34
0.6 ÷ 10 = ? | 0.06 | 6 | 60 | 0.6
Which number is "twelve thousand, six hundred"? | 12,600 | 12,060 | 1,260 | 126,000
10² (10 to the power of 2) equals | 100 | 20 | 1,000 | 12
5 × 10³ = ? | 5,000 | 500 | 50 | 530
In 0.074, the 7 is in which place? | hundredths | tenths | thousandths | ones
Round 4.763 to the nearest tenth. | 4.8 | 4.7 | 4.76 | 5
Round 12,486 to the nearest hundred. | 12,500 | 12,400 | 12,000 | 13,000
`,
  },
  {
    subject: 'math',
    topic: 'Coordinate plane',
    lines: `
On a coordinate plane, the point (3, 5) means move | right 3, up 5 | up 3, right 5 | left 3, up 5 | right 5, up 3
The point where the x-axis and y-axis meet is called the | origin | vertex | quadrant | axis
What are the coordinates of the origin? | (0, 0) | (1, 1) | (0, 1) | (1, 0)
In the point (4, 7), which number is the x-coordinate? | 4 | 7 | 11 | 3
In the point (4, 7), which number is the y-coordinate? | 7 | 4 | 3 | 11
The x-axis runs | left to right | up and down | diagonally | in a circle
Which point is on the x-axis? | (5, 0) | (0, 5) | (5, 5) | (2, 3)
Which point is on the y-axis? | (0, 6) | (6, 0) | (6, 6) | (3, 4)
You start at (2, 2) and move right 3 and up 4. Where are you now? | (5, 6) | (6, 5) | (2, 6) | (5, 2)
Which point is 1 unit to the right of (3, 3)? | (4, 3) | (3, 4) | (2, 3) | (3, 2)
`,
  },
  {
    subject: 'reading',
    topic: 'Grammar and usage',
    lines: `
Which sentence is in the future tense? | We will visit the museum. | We visited the museum. | We visit the museum. | We have visited the museum.
What is the past tense of run? | ran | runned | running | runs
What is the past tense of go? | went | goed | gone | going
Which word is a coordinating conjunction? | but | because | although | when
Which is correct? "___ went to the store." | She and I | Her and me | Me and her | Her and I
Which is correct? "Neither of the boys ___ here." | is | are | were | be
Which sentence uses a comma correctly? | After lunch, we played outside. | After lunch we, played outside. | After, lunch we played outside. | After lunch we played, outside.
An interjection is a word that | shows strong feeling, like "Wow!" | names a person | joins words | describes a noun
Which is a prepositional phrase? | under the bridge | ran fast | the big dog | and then
Which word is a preposition? | beside | quickly | happy | and
Which sentence has correct subject-verb agreement? | The dogs bark loudly. | The dogs barks loudly. | The dog bark loudly. | The dogs is barking loudly.
Which word completes "She ___ finished her homework."? | has | have | are | do
`,
  },
  {
    subject: 'reading',
    topic: 'Vocabulary and word roots',
    lines: `
"The enormous elephant was much bigger than the other animals." Enormous means | very large | very small | quiet | slow
"She was reluctant to jump in; she stood at the edge, unsure." Reluctant means | unwilling | excited | angry | tired
"The ancient castle, built 900 years ago, was crumbling." Ancient means | very old | brand new | tall | small
The root aqua means water. An aquarium holds | fish and water | books | planes | snow
The root terra means earth. Terrain refers to | the land | the sky | the sea | the clouds
The root chron means time. Chronological order is | time order | alphabetical order | size order | color order
The root ped means foot. A pedestrian travels | on foot | by bus | by plane | by boat
The root geo means earth. Geology is the study of | Earth's rocks and land | stars | animals | words
The root meter means measure. A thermometer measures | temperature | weight | distance | time
Meticulous means | very careful | messy | lazy | loud
Abundant means | plentiful | rare | tiny | silent
Fragile means | easily broken | very strong | heavy | shiny
`,
  },
  {
    subject: 'reading',
    topic: 'Story elements and text features',
    lines: `
The theme of a story is | the lesson or big idea | the setting | the title | the length
A story told by a character using "I" is written in | first-person point of view | third-person point of view | second-person point of view | no point of view
The main problem in a story is the | conflict | setting | theme | title
The most exciting part of a story is the | climax | introduction | setting | title
A story with talking animals that teaches a lesson is a | fable | biography | newspaper article | recipe
A biography is a story about | a real person's life, written by someone else | the author's own life | an imaginary place | a made-up animal
An autobiography is written by | the person it is about | a friend | a teacher | a reporter
Lines of a poem grouped together are called | stanzas | paragraphs | chapters | captions
Words that end with the same sound are | rhyming words | similes | idioms | prefixes
Headings and captions help readers | find and understand information | change the story | fix spelling | hide facts
`,
  },
  {
    subject: 'reading',
    topic: 'Commonly confused words',
    lines: `
Which word completes "I like this book ___ that one."? | more than | more then | moar than | most then
Which word completes "Is that ___ coat?" | your | you're | yore | youre
Which word completes "___ a nice day."? | It's | Its | Its' | Is
Which word completes "The rain will ___ our plans."? | affect | effect | affet | effact
Which word completes "The ___ of the storm was a power outage."? | effect | affect | afect | effict
Which word completes "___ jacket is this?" | Whose | Who's | Whos | Whoze
Which word completes "First we ate, ___ we played."? | then | than | thin | them
Which word completes "Don't ___ your keys."? | lose | loose | loos | lossed
Which word completes "Everyone ___ Sam came."? | except | accept | expect | excerpt
Which word completes "Press the ___ to stop the bike."? | brake | break | brack | breke
`,
  },
  {
    subject: 'science',
    topic: 'Matter and chemical changes',
    lines: `
Which is a chemical change? | burning wood | melting ice | tearing paper | cutting an apple
Which is a physical change? | melting ice | rusting iron | baking a cake | burning paper
A mixture is | two or more substances combined but not chemically changed | a single element | always a liquid | always a solid
Salt dissolved in water is an example of a | solution | solid | element | cell
What is the smallest unit of an element? | atom | cell | grain | drop
Which is a sign of a chemical change? | a gas or a new color forms | changing shape only | changing size only | changing position only
Water is made of hydrogen and | oxygen | carbon | nitrogen | helium
Mass is a measure of | how much matter is in an object | how long it is | how hot it is | how bright it is
Which is a physical property? | color | rusting | burning | reacting with acid
Which will float in water? | a wooden block | a rock | a metal key | a marble
`,
  },
  {
    subject: 'science',
    topic: 'Ecosystems and adaptations',
    lines: `
An adaptation is | a trait that helps a living thing survive | a type of food | a kind of weather | a habitat
A polar bear's thick fur helps it | stay warm in the cold | hide in the desert | swim in warm water | climb trees
A cactus stores water because it lives in a | desert | rainforest | ocean | swamp
Camouflage helps an animal | blend in with its surroundings | run faster | fly | sleep
Migration is when animals | travel to another area for the seasons | hide underground | change color | eat plants
Hibernation is | a deep sleep during winter | traveling south | shedding fur | hunting at night
If a main producer disappears from a food web, | other organisms are affected | nothing changes | only predators grow | there is more sunlight
Which is a nonliving part of an ecosystem? | sunlight | grass | bacteria | squirrel
All the members of one kind of organism living in an area are a | population | habitat | forest | food chain
Which pair shows a producer and a consumer? | grass and rabbit | fox and hawk | rabbit and hawk | sun and moon
`,
  },
  {
    subject: 'science',
    topic: 'Space and the solar system',
    lines: `
Which planet is closest to the Sun? | Mercury | Venus | Earth | Mars
Which planet is known as the Red Planet? | Mars | Venus | Jupiter | Saturn
Which is the largest planet? | Jupiter | Saturn | Earth | Neptune
About how long does Earth take to orbit the Sun? | 1 year | 1 day | 1 month | 10 years
About how long does it take Earth to spin once on its axis? | 24 hours | 7 days | 30 days | 12 hours
Day and night are caused by | Earth rotating | Earth orbiting the Sun | the Moon blocking the Sun | clouds
The Moon's phases are caused by | the Moon orbiting Earth | Earth's shadow | clouds | the Sun turning off
Which is a star? | the Sun | the Moon | Mars | Earth
Which planet has the most noticeable rings? | Saturn | Mars | Mercury | Earth
How many planets are in our solar system? | 8 | 9 | 7 | 10
`,
  },
  {
    subject: 'science',
    topic: 'Human body systems',
    lines: `
Which organ pumps blood through the body? | heart | lungs | stomach | brain
Which system helps us breathe? | respiratory | digestive | skeletal | nervous
Which organs take in oxygen? | lungs | kidneys | heart | stomach
The brain is part of the ___ system. | nervous | digestive | circulatory | muscular
Bones and joints make up the | skeletal system | muscular system | respiratory system | digestive system
Where is food mostly broken down? | stomach and intestines | lungs | heart | skull
Which system moves blood around the body? | circulatory | digestive | skeletal | nervous
What do muscles help the body do? | move | digest food | make blood | think
About how many bones are in an adult human body? | 206 | 106 | 306 | 56
The skin is the body's largest | organ | bone | muscle | system
`,
  },
  {
    subject: 'social-studies',
    topic: 'Colonies and the American Revolution',
    lines: `
How many original colonies were there? | 13 | 50 | 7 | 10
The Boston Tea Party was a protest against | British taxes | a new school | a war with Spain | an earthquake
The American Revolution was fought to gain | independence from Britain | land from Mexico | freedom from France | a new king
"No taxation without representation" means colonists wanted | a say in the laws and taxes | no one to pay taxes | free tea | a new king
Who commanded the Continental Army? | George Washington | Thomas Jefferson | Paul Revere | King George
The American Revolution began in | 1775 | 1607 | 1861 | 1492
Which country ruled the 13 colonies? | Great Britain | France | Spain | Mexico
The Declaration of Independence says all people are created | equal | rich | the same age | powerful
Paul Revere is remembered for | warning that the British were coming | writing the Constitution | discovering America | inventing the lightbulb
In which city was the Declaration of Independence signed? | Philadelphia | Boston | Jamestown | Richmond
`,
  },
  {
    subject: 'social-studies',
    topic: 'The Constitution and government',
    lines: `
The Constitution begins with the words | "We the People" | "Once upon a time" | "Four score" | "I have a dream"
A change to the Constitution is called an | amendment | article | election | veto
The President can reject a bill by using a | veto | vote | amendment | pledge
Congress has two parts: the Senate and the | House of Representatives | Supreme Court | Cabinet | Electoral College
How many justices are on the Supreme Court? | 9 | 5 | 12 | 100
Separation of powers keeps | any one branch from having too much power | elections from happening | taxes from rising | states from voting
Checks and balances mean each branch can | limit the powers of the others | ignore the others | make all the laws | choose the citizens
The First Amendment protects freedom of | speech, religion, and the press | owning cars | free lunch | voting at age 5
How often are U.S. presidential elections held? | every 4 years | every year | every 2 years | every 10 years
Which is a duty of U.S. citizens? | obeying laws | skipping school | breaking rules | ignoring everyone
`,
  },
  {
    subject: 'social-studies',
    topic: 'Economics and trade',
    lines: `
Supply is | how much of a product is available | how much people want | the price | a tax
Demand is | how much people want a product | how much is available | the cost to make it | a store
When a product is scarce and many people want it, its price usually | goes up | goes down | stays at zero | disappears
Trade between countries involves | imports and exports | only imports | only taxes | only gifts
An export is a good | sold to another country | bought from another country | thrown away | made at home only
An import is a good | brought in from another country | sold to another country | made at home only | free
A budget is a plan for | how to spend and save money | how to travel | how to vote | how to cook
Interest is | money paid for using money, or earned on savings | a hobby | a tax return | a coupon
A business makes a profit when it | earns more than it spends | spends more than it earns | gives goods away | has no customers
Scarcity means | there is not enough to meet everyone's wants | there is plenty of everything | goods are free | trade has stopped
`,
  },
  // Typed number answers (kind 'number'): students type the result, so there are no choices.
  {
    subject: 'math',
    topic: 'Decimal operations (type the answer)',
    kind: 'number',
    generate: () => decimalOperations(12, 59),
  },
  {
    subject: 'math',
    topic: 'Order of operations (type the answer)',
    kind: 'number',
    generate: () => orderOfOperations(12, 60),
  },
  {
    subject: 'social-studies',
    topic: 'Exploration and American Indians (SOL USI)',
    lines: `
The Inuit lived in the | Arctic | desert Southwest | Eastern Woodlands | Great Plains
The Lakota lived on the Great Plains and hunted | bison | whales | penguins | camels
The Pueblo people built homes from | adobe | ice | brick from factories | steel
The Iroquois lived in the | Eastern Woodlands | Arctic | desert Southwest | Pacific Islands
Christopher Columbus sailed for | Spain | England | France | Portugal only
Samuel de Champlain founded Quebec for | France | Spain | England | Mexico
Explorers wanted to find a faster route to | Asia | Antarctica | Africa's interior | the Moon
Jacques Cartier explored the | St. Lawrence River | Nile River | Amazon River | Mississippi Delta only
Archaeologists study the past by looking at | artifacts | weather reports | phone books | maps of Mars
Cahokia was a large city built by the | Mississippian people | Inuit | Spanish | English
`,
  },
]
