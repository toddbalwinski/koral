import {
  divisionWithRemainders,
  factorsAndMultiples,
  multiDigitMultiplication,
} from './generators.mjs'

// One question per line: question | right answer | wrong | wrong | wrong
export const grade4 = [
  {
    subject: 'math',
    topic: 'Multi-digit multiplication',
    generate: () => multiDigitMultiplication(15),
  },
  {
    subject: 'math',
    topic: 'Division with remainders',
    generate: () => divisionWithRemainders(12),
  },
  { subject: 'math', topic: 'Factors and multiples', generate: () => factorsAndMultiples(12) },
  {
    subject: 'math',
    topic: 'Fractions',
    lines: `
Which fraction is equivalent to 1/2? | 2/4 | 1/4 | 2/3 | 3/4
What number makes the fractions equal? 2/3 = ?/6 | 4 | 2 | 3 | 6
3/4 + 1/4 = ? | 4/4 | 4/8 | 3/16 | 2/4
5/8 − 2/8 = ? | 3/8 | 7/8 | 3/16 | 2/8
Which fraction is greater than 1/2? | 2/3 | 1/3 | 1/4 | 2/5
Write 7/4 as a mixed number. | 1 3/4 | 1 1/4 | 2 1/4 | 3/4
Write 2 1/3 as an improper fraction. | 7/3 | 5/3 | 6/3 | 2/3
Which fraction is equivalent to 4/6? | 2/3 | 1/2 | 3/4 | 4/3
What is 1/3 of 12? | 4 | 3 | 6 | 9
What is 3/4 of 8? | 6 | 3 | 4 | 5
Which fraction is the same as 6/8? | 3/4 | 2/3 | 1/2 | 4/5
One recipe needs 2/4 cup of milk. Another needs 1/2 cup. Which is true? | They are the same amount | 2/4 is more | 1/2 is more | You cannot tell
`,
  },
  {
    subject: 'math',
    topic: 'Decimals',
    lines: `
Which decimal equals 1/10? | 0.1 | 0.01 | 1.0 | 10.0
0.5 is the same as | 1/2 | 1/5 | 1/10 | 5/100
0.25 is the same as | 1/4 | 1/2 | 2/5 | 25/10
Which decimal is greater: 0.4 or 0.35? | 0.4 | 0.35 | They are equal | You cannot tell
In 3.47, the 4 is in the ___ place. | tenths | hundredths | ones | tens
In 6.28, the 8 is in the ___ place. | hundredths | tenths | ones | thousandths
What is 0.7 written as a fraction? | 7/10 | 7/100 | 1/7 | 70/10
How do you read 0.03? | three hundredths | three tenths | thirty | three thousandths
Which decimal is the least? | 0.02 | 0.2 | 0.22 | 0.12
$2.75 is 2 dollars and how many cents? | 75 | 7 | 25 | 275
Round 3.6 to the nearest whole number. | 4 | 3 | 3.5 | 6
0.6 + 0.3 = ? | 0.9 | 0.09 | 9 | 0.63
`,
  },
  {
    subject: 'math',
    topic: 'Geometry and angles',
    lines: `
An angle that measures exactly 90° is a | right angle | acute angle | obtuse angle | straight angle
An angle less than 90° is | acute | right | obtuse | straight
An angle greater than 90° and less than 180° is | obtuse | acute | right | straight
How many sides does a hexagon have? | 6 | 5 | 8 | 7
How many sides does an octagon have? | 8 | 6 | 10 | 9
Lines that never meet and stay the same distance apart are | parallel | perpendicular | intersecting | curved
Lines that meet at a right angle are | perpendicular | parallel | curved | equal
A triangle with all three sides equal is | equilateral | isosceles | scalene | right
A triangle with no equal sides is | scalene | equilateral | isosceles | equal
How many degrees are in a straight angle? | 180° | 90° | 360° | 45°
A quadrilateral has how many sides? | 4 | 3 | 5 | 6
Which shape has 4 right angles and 4 equal sides? | square | rectangle | trapezoid | triangle
`,
  },
  {
    subject: 'math',
    topic: 'Measurement',
    lines: `
How many inches are in a foot? | 12 | 10 | 36 | 100
How many feet are in a yard? | 3 | 12 | 5 | 10
How many centimeters are in a meter? | 100 | 10 | 1,000 | 12
How many meters are in a kilometer? | 1,000 | 100 | 10 | 10,000
How many ounces are in a pound? | 16 | 12 | 10 | 8
How many cups are in a pint? | 2 | 4 | 8 | 16
How many pints are in a quart? | 2 | 4 | 8 | 3
How many quarts are in a gallon? | 4 | 2 | 8 | 10
How many minutes are in 2 hours? | 120 | 60 | 100 | 200
How many grams are in a kilogram? | 1,000 | 100 | 10 | 10,000
Which unit is best for measuring the length of a pencil? | centimeters | kilometers | liters | kilograms
Which unit is best for measuring the mass of an apple? | grams | kilometers | liters | meters
`,
  },
  {
    subject: 'reading',
    topic: 'Figurative language',
    lines: `
"The wind whispered through the trees." is an example of | personification | simile | alliteration | hyperbole
"As busy as a bee" is a | simile | metaphor | hyperbole | alliteration
"Her smile is sunshine." is a | metaphor | simile | hyperbole | alliteration
"I've told you a million times!" is an example of | hyperbole | simile | personification | metaphor
"Peter Piper picked a peck of pickled peppers" shows | alliteration | simile | metaphor | personification
"It's raining cats and dogs" is an | idiom | simile | alliteration | onomatopoeia
Buzz and sizzle are examples of | onomatopoeia | simile | idiom | metaphor
"Break a leg!" means | good luck | get hurt | run fast | sit down
"Piece of cake" means | very easy | dessert | very hard | a small bite
A simile compares two things using | like or as | is | because | but
"The classroom was a zoo." is a | metaphor | simile | idiom | alliteration
"The stars danced in the sky." is an example of | personification | simile | idiom | hyperbole
`,
  },
  {
    subject: 'reading',
    topic: 'Grammar and sentences',
    lines: `
Which is a complete sentence? | The dog ran home. | Ran home quickly | The big dog | Under the table
A sentence that asks something ends with a | question mark | period | comma | apostrophe
Which word is a pronoun? | she | table | quickly | jump
Which word is an adverb? | quickly | quick | run | tree
Which word is a conjunction? | because | table | green | slowly
What is the subject of "The cat sat on the mat."? | The cat | on the mat | sat | the mat
What is the predicate of "Birds sing."? | sing | Birds | Birds sing | none of these
Which sentence is capitalized correctly? | My friend Maria lives in Richmond. | my friend maria lives in richmond. | My Friend maria lives in Richmond. | My friend Maria lives in richmond.
Which word completes "___ going to the park."? | They're | Their | There | Theyre
Which is a compound sentence? | I like soccer, and my sister likes tennis. | I like soccer. | Running fast | Because it rained
Which is the correct contraction of "do not"? | don't | dont | do'nt | d'ont
Which word is plural? | children | child | child's | childs
`,
  },
  {
    subject: 'reading',
    topic: 'Word roots and prefixes',
    lines: `
The root bio means life. What does biology study? | living things | rocks | stars | numbers
The root photo means light. A photograph is | a picture made with light | a drawing | a song | a map
The root auto means self. An autograph is | a person's own signature | a picture | a car | a map
The root port means carry. To transport is to | carry from place to place | stop | write | build
The root spect means see. A spectator is someone who | watches | talks | sings | cooks
The root dict means say. To dictate is to | say out loud for someone to write | read silently | listen only | draw
The prefix sub- means | under | over | around | again
The prefix mis- means | wrongly | again | before | between
The prefix pre- means | before | after | against | not
The prefix inter- means | between | under | against | again
`,
  },
  {
    subject: 'reading',
    topic: 'Main idea and inference',
    lines: `
"Ants work together. Some find food. Others guard the nest." What is the main idea? | Ants work together. | Ants eat sugar. | Ants are red. | Ants live alone.
"Sam grabbed his umbrella and rain boots before leaving." What can you infer? | It is raining or about to rain. | It is sunny. | Sam is going to bed. | It is very hot.
"Mia's hands shook. Her heart raced as she walked on stage." How does Mia feel? | nervous | bored | sleepy | angry
A fact is a statement that can be | proven true | an opinion | changed by feelings | a guess
Which is an opinion? | Pizza is the best food. | Pizza has cheese. | Pizza can be baked in an oven. | Pizza is often cut in slices.
The purpose of a recipe is to | inform | entertain | persuade | scare
An ad for a toy is mostly trying to | persuade | inform only | scare | confuse
The setting of a story is | when and where it happens | the main character | the problem | the lesson
The plot of a story is | the events that happen | the title | the author's name | the picture
A character is | a person or animal in a story | the ending | the setting | the theme
`,
  },
  {
    subject: 'science',
    topic: 'Energy and electricity',
    lines: `
Which is a source of light and heat? | the Sun | the Moon | a mirror | a cloud
Electricity flows in a complete path called a | circuit | bulb | battery | plug
A material that lets electricity flow easily is a | conductor | insulator | magnet | liquid
Which is a good insulator? | rubber | copper | iron | aluminum foil
Which device turns a circuit on and off? | switch | bulb | wire | battery
Energy of motion is called | kinetic energy | potential energy | stored energy | sound
A stretched rubber band has | potential energy | no energy | only light | only sound
Which is a renewable energy source? | sunlight | coal | oil | natural gas
Which device changes electrical energy into light? | light bulb | battery | wire | switch
Rubbing your hands together makes | heat | light | a magnet | a circuit
`,
  },
  {
    subject: 'science',
    topic: 'Ecosystems and food chains',
    lines: `
What do plants use to make their food? | sunlight | meat | rocks | wind
An animal that eats only plants is a | herbivore | carnivore | omnivore | decomposer
An animal that eats only other animals is a | carnivore | herbivore | omnivore | producer
An animal that eats both plants and animals is an | omnivore | herbivore | carnivore | producer
Which organism breaks down dead plants and animals? | decomposer | producer | predator | herbivore
A predator is an animal that | hunts other animals | eats only plants | is hunted | lives in water
Animals that are hunted for food are called | prey | predators | producers | decomposers
Which is a producer? | oak tree | deer | hawk | fox
All the living and nonliving things in an area make up an | ecosystem | organism | species | animal
In a food chain, energy first comes from the | Sun | soil | water | air
`,
  },
  {
    subject: 'science',
    topic: 'Earth and rocks',
    lines: `
Which is the outermost layer of Earth? | crust | mantle | outer core | inner core
Wearing away of rock by wind or water is called | erosion | condensation | evaporation | melting
A rock formed from cooled lava or magma is | igneous | sedimentary | metamorphic | a fossil
A rock formed from layers of sediment pressed together is | sedimentary | igneous | metamorphic | magma
Rocks changed by heat and pressure are | metamorphic | igneous | sedimentary | fossils
A fossil is | the remains or print of a living thing from long ago | a new plant | a kind of soil | a type of water
Earthquakes are caused by | movement of Earth's plates | wind | rainfall | moonlight
Which is a natural resource? | water | plastic toy | computer | car
Weathering breaks rocks into smaller pieces called | sediment | magma | lava | fossils
Soil is made mostly of | tiny pieces of rock and dead plant and animal matter | plastic | metal | water only
`,
  },
  {
    subject: 'science',
    topic: 'Light and sound',
    lines: `
Sound is made by | vibrations | light | magnets | heat
Sound cannot travel through | empty space | water | air | metal
Which travels faster? | light | sound | They travel the same speed | Neither moves
A high-pitched sound has | fast vibrations | slow vibrations | no vibrations | cold vibrations
When light bounces off a surface, it is | reflected | absorbed | frozen | melted
A material that lets almost all light pass through is | transparent | opaque | solid | heavy
A material that blocks all light is | opaque | transparent | clear | thin
A shadow forms when | an object blocks light | light bends | sound stops | wind blows
A prism can split white light into | the colors of a rainbow | sound | only heat | shadows
Volume describes how | loud or soft a sound is | high or low a sound is | fast a sound moves | far a sound travels
`,
  },
  {
    subject: 'social-studies',
    topic: 'United States geography',
    lines: `
How many states are in the United States? | 50 | 48 | 52 | 13
What is the capital of the United States? | Washington, D.C. | New York City | Philadelphia | Richmond
Which ocean is on the east coast of the United States? | Atlantic | Pacific | Indian | Arctic
Which ocean is on the west coast of the United States? | Pacific | Atlantic | Indian | Arctic
The Mississippi is a major | river | mountain range | desert | lake
Which is one of the Great Lakes? | Lake Michigan | Lake Tahoe | Lake Powell | Great Salt Lake
The Rocky Mountains are in which part of the United States? | West | East | Southeast | Northeast
What is the capital of Virginia? | Richmond | Norfolk | Roanoke | Arlington
A state capital is where | the state government meets | the biggest park is | most farms are | the airport is
Which direction is Florida from Virginia? | south | north | west | northwest
`,
  },
  {
    subject: 'social-studies',
    topic: 'Early American history',
    lines: `
Who lived in North America long before Europeans arrived? | American Indians | Vikings only | Romans | Egyptians
The first permanent English settlement in North America was | Jamestown | Plymouth | Boston | New York
In what year was Jamestown settled? | 1607 | 1492 | 1620 | 1776
The Pilgrims sailed to America on the | Mayflower | Santa Maria | Titanic | Pinta
Who sailed across the Atlantic in 1492 and reached the Americas? | Christopher Columbus | George Washington | John Smith | Abraham Lincoln
The Declaration of Independence was signed in | 1776 | 1607 | 1492 | 1865
Who was the first president of the United States? | George Washington | Abraham Lincoln | Thomas Jefferson | John Adams
Who wrote most of the Declaration of Independence? | Thomas Jefferson | George Washington | Benjamin Franklin | John Smith
A colony is a place that is | ruled by a faraway country | a type of food | a kind of tool | a large ship
Why did many colonists come to America? | for freedom, land, and new opportunities | to build skyscrapers | to watch television | to drive cars
`,
  },
  {
    subject: 'social-studies',
    topic: 'Government and citizenship',
    lines: `
The three branches of the U.S. government are legislative, executive, and | judicial | military | state | federal
Who leads the executive branch? | the President | Congress | the Supreme Court | the governor
Congress is part of the ___ branch. | legislative | executive | judicial | military
Which branch makes laws? | legislative | executive | judicial | police
Which branch decides whether laws are fair? | judicial | legislative | executive | military
The Constitution is | the plan and rules for the U.S. government | a famous song | a map | a kind of tax
How many senators does each state have? | 2 | 1 | 50 | 435
Citizens vote in | elections | museums | parades | recess
The first ten amendments to the Constitution are called the | Bill of Rights | Mayflower Compact | Pledge | Declaration
What is the highest court in the United States? | the Supreme Court | Congress | the White House | City Hall
`,
  },
  // Typed number answers (kind 'number'): students type the result, so there are no choices.
  {
    subject: 'math',
    topic: 'Multi-digit multiplication (type the answer)',
    kind: 'number',
    generate: () => multiDigitMultiplication(12, 45),
  },
  {
    subject: 'social-studies',
    topic: 'Virginia Studies: geography and First Peoples (SOL VS)',
    lines: `
The capital of Virginia is | Richmond | Jamestown | Norfolk | Williamsburg
Virginia's five regions include the Coastal Plain, Piedmont, Blue Ridge, Valley and Ridge, and | Appalachian Plateau | Great Plains | Rocky Mountains | Sahara
The Coastal Plain is also called | Tidewater | the Piedmont | the Valley | the Plateau
The largest body of water on Virginia's coast is the | Chesapeake Bay | Lake Erie | Gulf of Mexico | Hudson Bay
The Powhatan people lived in the | Coastal Plain | Appalachian Plateau | Blue Ridge only | Great Plains
The Monacan people lived in the | Piedmont | Atlantic Ocean | Chesapeake Bay | Rocky Mountains
The fall line is where rivers have | waterfalls and rapids | no water | frozen ice | salt water only
The Shenandoah Valley is in the | Valley and Ridge region | Coastal Plain | Chesapeake Bay | Piedmont only
`,
  },
  {
    subject: 'social-studies',
    topic: 'Virginia Studies: Jamestown to the Revolution (SOL VS)',
    lines: `
Jamestown was founded in | 1607 | 1776 | 1492 | 1865
Jamestown was the first permanent | English settlement in North America | Spanish fort | French city | Dutch farm
The Virginia Company of London sent settlers to | make a profit | find dinosaurs | build a railroad | start a school
Captain John Smith made the rule | "He that will not work shall not eat" | "Give me liberty" | "We the People" | "Remember the Alamo"
Pocahontas was the daughter of | Chief Powhatan | John Rolfe | King James | George Washington
John Rolfe grew a cash crop that saved Jamestown: | tobacco | cotton | wheat | rice
The capital of Virginia moved from Jamestown to | Williamsburg | Boston | Philadelphia | New York
Patrick Henry said | "Give me liberty or give me death!" | "I have a dream" | "Four score and seven years ago" | "Ask not what your country can do for you"
The final major battle of the Revolution was won at | Yorktown | Jamestown | Bunker Hill | Gettysburg
Thomas Jefferson wrote the | Declaration of Independence | Gettysburg Address | Emancipation Proclamation | Bill of Rights
`,
  },
]
