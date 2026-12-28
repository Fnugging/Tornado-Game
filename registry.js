// ---------- Model registry ----------
// Every model in the game, for the dev menu's model viewer (modelviewer.js): its folder (category and an optional
// subcategory) and its variations. Ids come from main.js (MODEL_IDS):
//   thing:<type>    a one-piece object (TYPES in main.js)
//   struct:<name>   a destructible structure (structures.js)
//   pad:lilypad     the lily pads in the ponds
//   scenery:portal  the stone tunnel mouths (railway.js), on the railway and the road
// Variations:
//   variants: N        N fixed styles (passed to the builder as `variant`), each with a name in `labels`
//   seeds: N           a procedural model: N seeds to start with; "Random seed" makes more
// Anything the game has that isn't listed here shows under "Uncategorised", so add new models here (MODELS.md).

export const CATEGORIES = ['Nature', 'Structures', 'Vehicles', 'Farm props', 'Beach', 'Mountains', 'Oil field', 'People', 'Animals & bones', 'Household junk', 'Debris pieces', 'Uncategorised'];

const D = 'Debris pieces', H = 'Household junk';
const DECAY = { variants: 3, labels: ['Sound', 'Weathered', 'Falling apart'] };
const WATER_TOWER = { variants: 3, labels: ['Galvanized', 'Weathered', 'Derelict'] };
const BARN = { variants: 3, labels: ['Shingles', 'Tin gambrel', 'Lean-to'] };
export const MODELS = [
  // Nature
  { id: 'thing:deadtree', name: 'Dead tree', cat: 'Nature', sub: 'Trees', variants: 3, labels: ['Forked', 'Leaning snag', 'Spreading'] },
  { id: 'thing:tumbleweed', name: 'Tumbleweed', cat: 'Nature', sub: 'Brush', variants: 4 },
  { id: 'pad:lilypad', name: 'Lily pad', cat: 'Nature', sub: 'Ponds', variants: 4 },
  // Structures
  { id: 'struct:barn', name: 'Barn', cat: 'Structures', sub: 'Farm buildings', ...BARN },
  { id: 'struct:farmhouse', name: 'Porch cottage', cat: 'Structures', sub: 'Farm buildings', variants: 3, labels: ['Faded', 'Weathered', 'Well worn'] },
  { id: 'struct:farmhouse2', name: 'Prairie two-story', cat: 'Structures', sub: 'Farm buildings', variants: 3, labels: ['Faded', 'Weathered', 'Well worn'] },
  { id: 'struct:farmhouse3', name: 'Upright and wing', cat: 'Structures', sub: 'Farm buildings', variants: 3, labels: ['Faded', 'Weathered', 'Well worn'] },
  { id: 'struct:farmhouse5', name: 'Plains homestead', cat: 'Structures', sub: 'Farm buildings', variants: 3, labels: ['Faded', 'Weathered', 'Well worn'] },
  { id: 'struct:farmhouse4', name: 'Craftsman bungalow', cat: 'Structures', sub: 'Farm buildings', variants: 3, labels: ['Faded', 'Weathered', 'Well worn'] },
  { id: 'struct:silo', name: 'Grain silo', cat: 'Structures', sub: 'Towers', ...DECAY },
  { id: 'struct:waterTower', name: 'Water tower', cat: 'Structures', sub: 'Towers', ...WATER_TOWER },
  { id: 'struct:lookout', name: 'Fire lookout', cat: 'Structures', sub: 'Towers', seeds: 1 },
  { id: 'struct:cabin', name: 'Log cabin', cat: 'Structures', sub: 'Cabins & sheds', ...DECAY },
  { id: 'struct:gasStore', name: 'Gas station store', cat: 'Structures', sub: 'Gas station', ...DECAY },
  { id: 'struct:gasCanopy', name: 'Pump canopy', cat: 'Structures', sub: 'Gas station', ...DECAY },
  { id: 'struct:gasSign', name: 'Gas sign', cat: 'Structures', sub: 'Gas station', ...DECAY },
  { id: 'thing:gaspump', name: 'Gas pump', cat: 'Structures', sub: 'Gas station', variants: 3, labels: ['Red', 'Blue', 'Ochre'] },
  { id: 'thing:icebox', name: 'Ice freezer', cat: 'Structures', sub: 'Gas station', variants: 2, labels: ['White', 'Grey'] },
  { id: 'struct:motel', name: 'Green Dolphin Motel', cat: 'Structures', sub: 'Motel', ...DECAY },
  { id: 'struct:lodge', name: 'Lodge', cat: 'Structures', sub: 'Lodge', ...DECAY },
  { id: 'thing:flagpole', name: 'Flagpole', cat: 'Structures', seeds: 1 },
  { id: 'thing:lawnchair', name: 'Lawn chair', cat: 'Structures', sub: 'Lodge' },
  { id: 'struct:diner', name: "Bob's Good Grub", cat: 'Structures', sub: 'Diner', ...DECAY },
  { id: 'thing:picnictable', name: 'Picnic table', cat: 'Structures', sub: 'Diner', variants: 2 },
  { id: 'thing:dumpster', name: 'Dumpster', cat: 'Structures', sub: 'Diner', variants: 2, labels: ['Red', 'Green'] },
  ...['B', 'O', 'Apostrophe', 'S', 'G', 'D', 'R', 'U'].map((k) => ({ id: 'thing:letter' + k, name: k.length > 1 ? 'Sign apostrophe' : 'Sign letter ' + k, cat: 'Structures', sub: 'Diner' })),
  { id: 'struct:motelSign', name: 'Motel sign', cat: 'Structures', sub: 'Motel', seeds: 1 },
  { id: 'thing:vending', name: 'Vending machine', cat: 'Structures', sub: 'Motel', variants: 2, labels: ['Cold drinks', 'Snacks'] },
  { id: 'thing:bench', name: 'Bench', cat: 'Structures', sub: 'Motel' },
  { id: 'thing:parkstone', name: 'Parking stone', cat: 'Structures', sub: 'Motel' },
  { id: 'struct:shack', name: 'Fishing shack', cat: 'Structures', sub: 'Cabins & sheds', ...DECAY },
  { id: 'thing:barn', name: 'Barn (carried whole)', cat: 'Structures', sub: 'Carried whole', ...BARN },
  { id: 'thing:silo', name: 'Silo (carried whole)', cat: 'Structures', sub: 'Carried whole', seeds: 3 },
  { id: 'thing:watertower', name: 'Water tower (carried whole)', cat: 'Structures', sub: 'Carried whole', ...WATER_TOWER },
  // Vehicles
  { id: 'thing:semi', name: 'Semi truck', cat: 'Vehicles', variants: 2, labels: ['Dry van', 'Tanker'] },
  { id: 'thing:tractor', name: 'Rusty tractor', cat: 'Vehicles', variants: 3, labels: ['Row crop', 'Wide front', 'Stripped'] },
  { id: 'thing:pickup', name: 'Vintage pickup', cat: 'Vehicles', variants: 2, labels: ['Oxide red', 'Farm green'] },
  { id: 'thing:junkcar', name: 'Junk car', cat: 'Vehicles', variants: 3, labels: ['Sedan', 'Wagon', 'Fastback'] },
  { id: 'thing:sedan', name: 'Sedan (traffic)', cat: 'Vehicles', variants: 5, labels: ['Luxury · Slate', 'Luxury · Burgundy', 'Luxury · Black', 'Compact · Red', 'Compact · Ivory'] },
  { id: 'thing:truck', name: 'Long-bed pickup (traffic)', cat: 'Vehicles', variants: 2, labels: ['Open bed', 'Canvas top'] },
  { id: 'thing:locomotive', name: 'Diesel locomotive', cat: 'Vehicles' },
  { id: 'thing:freightcar', name: 'Freight car', cat: 'Vehicles', variants: 4, labels: ['Coal, charcoal', 'Grain, wheat', 'Coal, rust', 'Grain, limestone'] },
  { id: 'thing:mobilehome', name: 'Mobile home', cat: 'Vehicles', variants: 3, labels: ['With an awning', 'With a porch', 'Weathered'] },
  { id: 'thing:rowboat', name: 'Rowboat', cat: 'Vehicles', sub: 'Boats', seeds: 4 },
  // Farm props
  { id: 'struct:fence', name: 'Wire fence', cat: 'Farm props', sub: 'Fences', seeds: 3 },
  { id: 'struct:railfence', name: 'Rail fence', cat: 'Farm props', sub: 'Fences', seeds: 3 },
  { id: 'struct:woodfence', name: 'Old wood fence', cat: 'Farm props', sub: 'Fences', seeds: 3 },
  { id: 'struct:woodgate', name: 'Old wood gate', cat: 'Farm props', sub: 'Fences', seeds: 3 },
  { id: 'thing:hay', name: 'Hay bale', cat: 'Farm props', variants: 3, labels: ['Fresh', 'Sun-bleached', 'Old and settled'] },
  { id: 'thing:stocktank', name: 'Round stock tank', cat: 'Farm props' },
  { id: 'thing:trough', name: 'Water trough', cat: 'Farm props', variants: 3, labels: ['Plank trough', 'Stock tank', 'Old trough on legs'] },
  { id: 'thing:crate', name: 'Crate', cat: 'Farm props', variants: 3, labels: ['Closed', 'Lid ajar', 'Broken corner'] },
  { id: 'thing:wheel', name: 'Wagon wheel', cat: 'Farm props', seeds: 4 },
  // Beach
  { id: 'thing:driftwood', name: 'Driftwood', cat: 'Beach', variants: 4, labels: ['Short', 'Long', 'Forked', 'Curved'] },
  { id: 'struct:dock', name: 'Dock', cat: 'Beach', ...DECAY },
  { id: 'struct:pier', name: 'Long pier', cat: 'Beach', ...DECAY },
  { id: 'thing:buoy', name: 'Buoy', cat: 'Beach', seeds: 2 },
  // Mountains
  { id:'thing:pine',name:'Evergreens',cat:'Mountains',variants:12,labels:['Ponderosa','Open pine','Fir','Cedar','Scots pine','Blue spruce','Black spruce','High crown','Lodgepole','Aspen','Green aspen','Golden aspen'] },
  { id:'thing:berrybush',name:'Berry bush',cat:'Nature',sub:'Brush',variants:3,labels:['Upright','Low','Tall'] },
  { id:'thing:fieldstone',name:'Fieldstone',cat:'Mountains',seeds:5 },
  { id: 'thing:mountainrock', name: 'Giant outcrop', cat: 'Mountains', seeds: 4 },
  { id: 'thing:boulder', name: 'Boulder', cat: 'Mountains', seeds: 4 },
  { id: 'thing:compressor', name: 'Air compressor', cat: 'Mountains', sub: 'Mine' },
  { id: 'thing:cablereel', name: 'Cable reel', cat: 'Mountains', sub: 'Mine' },
  { id: 'thing:timberpile', name: 'Pit timbers', cat: 'Mountains', sub: 'Mine' },
  { id: 'thing:drumpallet', name: 'Fuel drums', cat: 'Mountains', sub: 'Mine' },
  { id: 'thing:worklight', name: 'Work light', cat: 'Mountains', sub: 'Mine' },
  { id: 'thing:toolbench', name: 'Tool bench', cat: 'Mountains', sub: 'Mine' },
  { id: 'thing:tnt', name: 'TNT', cat: 'Mountains', sub: 'Mine' },
  { id: 'thing:scarecrow', name: 'Scarecrow', cat: 'Structures', sub: 'Farm' },
  { id: 'thing:plunger', name: 'Plunger', cat: 'Mountains', sub: 'Mine' },
  { id: 'thing:orecart', name: 'Ore cart', cat: 'Mountains', sub: 'Mine', seeds: 2 },
  { id: 'struct:mineFrame', name: 'Mine entrance', cat: 'Mountains', sub: 'Mine', ...DECAY },
  { id: 'scenery:portal', name: 'Tunnel mouth', cat: 'Mountains', sub: 'Tunnels', variants: 2, labels: ['Railway', 'Road'] },
  // Oil field
  { id: 'thing:windmill', name: 'Stock windmill', cat: 'Structures', sub: 'Farm', seeds: 3 },
  { id: 'thing:derrick', name: 'Oil derrick', cat: 'Oil field', seeds: 3 },
  { id: 'thing:pumpjack', name: 'Pumpjack', cat: 'Oil field', seeds: 2 },
  // People
  { id: 'thing:roughneck', name: 'Raging Roughneck', cat: 'People' },
  { id: 'thing:hayseed', name: 'Hysterical Hayseed', cat: 'People' },
  { id: 'thing:trailertrash', name: 'Trailer Trash', cat: 'People' },
  { id: 'thing:bumpkin', name: 'Backwoods Bumpkin', cat: 'People' },
  { id: 'thing:miner', name: 'Malevolent Miner', cat: 'People' },
  { id: 'thing:drifter', name: 'Dusty Drifter', cat: 'People' },
  { id: 'thing:ranger', name: 'Lonely Lookout', cat: 'People' },
  { id: 'thing:stormchaser', name: 'Stormchaser', cat: 'People' },
  // Animals & bones
  { id: 'thing:sasquatch', name: 'Sasquatch', cat: 'Animals & bones', sub: 'Animals' },
  { id: 'thing:bear', name: 'Black bear', cat: 'Animals & bones', sub: 'Animals', variants: 2, labels: ['Black', 'Cinnamon'] },
  { id: 'thing:speedlimit', name: 'Speed limit 55', cat: 'Structures', sub: 'Roadside', variants: 3, labels: ['Faded', 'Three holes', 'Two holes'] },
  { id: 'thing:route90', name: 'Route 90', cat: 'Structures', sub: 'Roadside' },
  { id: 'struct:outhouse', name: 'Outhouse', cat: 'Structures', sub: 'Farm', ...DECAY },
  { id: 'thing:coyote', name: 'Coyote', cat: 'Animals & bones', sub: 'Animals' },
  { id: 'thing:cow', name: 'Longhorn', cat: 'Animals & bones', sub: 'Animals', seeds: 3 },
  { id: 'thing:fish', name: 'Fish', cat: 'Animals & bones', sub: 'Animals', seeds: 3 },
  { id: 'thing:frog', name: 'Frog', cat: 'Animals & bones', sub: 'Animals', seeds: 3 },
  { id: 'thing:cattail', name: 'Cattail', cat: 'Nature', sub: 'Ponds' },
  { id: 'thing:turtle', name: 'Turtle', cat: 'Animals & bones', sub: 'Animals', seeds: 3 },
  { id: 'thing:skull', name: 'Cow skull', cat: 'Animals & bones', sub: 'Bones', variants: 3, labels: ['Prairie', 'High sweep', 'Broken horn'] },
  { id: 'thing:deerskull', name: 'Deer skull', cat: 'Animals & bones', sub: 'Bones', variants: 3, labels: ['Whitetail', 'Mule deer', 'Broken antler'] },
  { id: 'thing:ribs', name: 'Cow ribs', cat: 'Animals & bones', sub: 'Bones', variants: 3, labels: ['Full rack','Weathered','Broken'] },
  { id: 'thing:meat', name: 'Meat', cat: 'Animals & bones', sub: 'Bones', variants: 2, labels: ['Haunch', 'T-bone steak'] },
  { id: 'thing:bone', name: 'Bone', cat: 'Animals & bones', sub: 'Bones', seeds: 3 },
  // Household junk (pulled out of ponds and wrecked homes)
  { id: 'thing:boot', name: 'Soggy boot', cat: H, seeds: 3 },
  { id: 'thing:bike', name: 'Rusty bike', cat: H, seeds: 2 },
  { id: 'thing:cart', name: 'Shopping cart', cat: H, seeds: 1 },
  { id: 'thing:tv', name: 'TV', cat: H, seeds: 2 },
  { id: 'thing:sofa', name: 'Sofa', cat: H, seeds: 2 },
  { id: 'thing:bed', name: 'Bed', cat: H, seeds: 3 },
  { id: 'thing:armchair', name: 'Armchair', cat: H, variants: 2, labels: ['Mustard', 'Sage'] },
  { id: 'thing:nightstand', name: 'Bedside table', cat: H, variants: 2 },
  { id: 'thing:dresser', name: 'Dresser', cat: H, variants: 2 },
  { id: 'thing:roundtable', name: 'Round table', cat: H },
  { id: 'thing:woodchair', name: 'Wooden chair', cat: H },
  { id: 'thing:painting', name: 'Painting', cat: H, variants: 3, labels: ['Mountain lake', 'Farm in autumn', 'Boat at sunset'] },
  { id: 'thing:greasebucket', name: 'Bucket of grease', cat: H },
  { id: 'thing:fridge', name: 'Fridge', cat: H, seeds: 2 },
  { id: 'thing:microwave', name: 'Microwave', cat: H, seeds: 2 },
  { id: 'thing:camcorder', name: 'Camcorder', cat: H },
  { id: 'thing:tire', name: 'Tire', cat: H, seeds: 1 },
  { id: 'thing:engine', name: 'Engine block', cat: H, seeds: 2 },
  // Debris pieces (what structures break into, and loose scraps)
  { id: 'thing:plank', name: 'Plank', cat: D, seeds: 3 },
  { id: 'thing:log', name: 'Log', cat: D, seeds: 3 },
  { id: 'thing:post', name: 'Fence post', cat: D, seeds: 3 },
  { id: 'thing:branch', name: 'Branch', cat: D, seeds: 3 },
  { id: 'thing:scrap', name: 'Scrap metal', cat: D, seeds: 3 },
  { id: 'thing:cinderblock', name: 'Cinderblock', cat: D, seeds: 2 },
  { id: 'thing:debris', name: 'Debris', cat: D, seeds: 4 },
  { id: 'thing:coal', name: 'Lump of coal', cat: D, sub: 'Train cargo' },
  { id: 'thing:grain', name: 'Sack of grain', cat: D, sub: 'Train cargo' },
];
