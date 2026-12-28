// Synthetic names, no account data. One native clipboard payload and a plain listing.
const ring=`Item Class: Rings
Rarity: Rare
Dawn Band
Gold Ring
--------
Requires: Level 30
--------
Item Level: 80
--------
10% increased Rarity of Items found (implicit)
--------
Adds 9 to 23 Lightning Damage to Attacks
+30 to maximum Mana
--------
Note: ~b/o 1.5 divine`;
const staff=`Test Pole
Dreaming Quarterstaff
Quarterstaff
Quality: +20%
Physical Damage: 116-157
Elemental Damage: 118-179, 15-352
Critical Hit Chance: 0.00%
Attacks per Second: 1.74
Item Level: 82
Requires: Level 78, 127 Dex, 50 Int
Adds 1 to 40 Lightning Damage
Gain 20% of Damage as Extra Damage of a random Element
-20% to all Elemental Resistances
Bonded: Gain 20% of Damage as Extra Chaos Damage
Bonded: -20% to Chaos Resistance
Bonded: 30% increased Magnitude of Shock you inflict
50% increased Broken Stance Magnitude
P2 Adds 118 to 179 Fire Damage
P1 Adds 14 to 312 Lightning Damage
S1 +5 to Level of all Melee Skills
S2 +29 to Dexterity
P1 138% increased Elemental Damage with Attacks
S2 24% increased Attack Speed
~b/o 350 divine
DPS: 815.19 Physical DPS: 237.51 Elemental DPS: 577.68`;
// Same weapon as standard English clipboard text with native suffixes.
const gameStaff=[
  'Item Class: Quarterstaves','Rarity: Rare','Test Pole','Dreaming Quarterstaff','--------',
  'Quarterstaff','Quality: +20% (augmented)','Physical Damage: 116-157 (augmented)',
  'Elemental Damage: 118-179, 15-352 (augmented)','Critical Hit Chance: 0.00%',
  'Attacks per Second: 1.74 (augmented)','--------','Requires: Level 78, 127 Dex, 50 Int',
  '--------','Sockets: S S','--------','Item Level: 82','--------',
  ...staff.split('\n').slice(10,16).map(x=>x+' (rune)'),
  '--------','50% increased Broken Stance Magnitude (implicit)','--------',
  ...staff.split('\n').slice(17,23).map(x=>x.slice(3)),
  '--------','Note: ~b/o 350 divine'
].join('\n');
module.exports={ring,staff,gameStaff};
