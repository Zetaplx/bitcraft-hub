// BitCraftToolBox game data snapshot: 9cff7569236c323aed878a725e0aa6b813099c00 (2026-11-27).
const shellPresets = [
  { shells: "Crushed Rough Shells", fish: "Briny Guppi" },
  { shells: "Crushed Simple Shells", fish: "Muddy Guppi" },
  { shells: "Crushed Sturdy Shells", fish: "Greenhorn Guppi" },
  { shells: "Crushed Fine Shells", fish: "Azure Minni" },
  { shells: "Crushed Exquisite Shells", fish: "Rocky Minni" },
  { shells: "Crushed Peerless Shells", fish: "Vibrant Nano" },
  { shells: "Crushed Ornate Shells", fish: "Mossy Nano" },
  { shells: "Crushed Pristine Shells", fish: "Murky Chub" },
  { shells: "Crushed Magnificent Shells", fish: "Abyssal Rasbi" },
  { shells: "Crushed Flawless Shells", fish: "Divine Tetra" },
];

const fleeingSpawnRates = [
  0.0026, 0.002184, 0.001898, 0.001677, 0.001521,
  0.001391, 0.001274, 0.001183, 0.001118, 0.00104,
];

const fishPresets = {
  "lake": [
    {
      "tier": 1,
      "name": "Briny Argus",
      "seconds": 1.6,
      "probability": 0.015
    },
    {
      "tier": 2,
      "name": "Muddy Auratus",
      "seconds": 1.6,
      "probability": 0.0126
    },
    {
      "tier": 3,
      "name": "Greenhorn Dolo",
      "seconds": 1.6,
      "probability": 0.01095
    },
    {
      "tier": 4,
      "name": "Azure Sphyra",
      "seconds": 1.6,
      "probability": 0.009675
    },
    {
      "tier": 5,
      "name": "Rocky Doimaach",
      "seconds": 1.6,
      "probability": 0.008775
    },
    {
      "tier": 6,
      "name": "Vibrant Carangi",
      "seconds": 1.6,
      "probability": 0.008025
    },
    {
      "tier": 7,
      "name": "Mossy Synan",
      "seconds": 1.6,
      "probability": 0.00735
    },
    {
      "tier": 8,
      "name": "Murky Nemato",
      "seconds": 1.6,
      "probability": 0.006825
    },
    {
      "tier": 9,
      "name": "Abyssal Nobilis",
      "seconds": 1.6,
      "probability": 0.00645
    },
    {
      "tier": 10,
      "name": "Divine Serra",
      "seconds": 1.6,
      "probability": 0.006
    }
  ],
  "ocean": [
    {
      "tier": 1,
      "name": "Briny Linus",
      "seconds": 1.6,
      "probability": 0.002
    },
    {
      "tier": 2,
      "name": "Muddy Oncor",
      "seconds": 1.6,
      "probability": 0.00168
    },
    {
      "tier": 3,
      "name": "Greenhorn Gorbu",
      "seconds": 1.6,
      "probability": 0.00146
    },
    {
      "tier": 4,
      "name": "Azure Centro",
      "seconds": 1.6,
      "probability": 0.00129
    },
    {
      "tier": 5,
      "name": "Rocky Aulono",
      "seconds": 1.6,
      "probability": 0.00117
    },
    {
      "tier": 6,
      "name": "Vibrant Janus",
      "seconds": 1.6,
      "probability": 0.00107
    },
    {
      "tier": 7,
      "name": "Mossy Amia",
      "seconds": 1.6,
      "probability": 0.00098
    },
    {
      "tier": 8,
      "name": "Murky Oxy",
      "seconds": 1.6,
      "probability": 0.00091
    },
    {
      "tier": 9,
      "name": "Abyssal Gladius",
      "seconds": 1.6,
      "probability": 0.00086
    },
    {
      "tier": 10,
      "name": "Divine Selachii",
      "seconds": 1.6,
      "probability": 0.0008
    }
  ]
};
const rodPresets = [
  {
    "tier": 1,
    "rarity": "Common",
    "name": "Flint Rod",
    "power": 8
  },
  {
    "tier": 1,
    "rarity": "Common",
    "name": "Ferralith Rod",
    "power": 12
  },
  {
    "tier": 2,
    "rarity": "Common",
    "name": "Pyrelite Rod",
    "power": 13
  },
  {
    "tier": 2,
    "rarity": "Uncommon",
    "name": "Pyrelite Rod",
    "power": 16
  },
  {
    "tier": 3,
    "rarity": "Common",
    "name": "Emarium Rod",
    "power": 14
  },
  {
    "tier": 3,
    "rarity": "Uncommon",
    "name": "Emarium Rod",
    "power": 17
  },
  {
    "tier": 3,
    "rarity": "Rare",
    "name": "Emarium Rod",
    "power": 20
  },
  {
    "tier": 4,
    "rarity": "Common",
    "name": "Elenvar Rod",
    "power": 16
  },
  {
    "tier": 4,
    "rarity": "Uncommon",
    "name": "Elenvar Rod",
    "power": 19
  },
  {
    "tier": 4,
    "rarity": "Rare",
    "name": "Elenvar Rod",
    "power": 22
  },
  {
    "tier": 4,
    "rarity": "Epic",
    "name": "Elenvar Rod",
    "power": 25
  },
  {
    "tier": 5,
    "rarity": "Common",
    "name": "Luminite Rod",
    "power": 18
  },
  {
    "tier": 5,
    "rarity": "Uncommon",
    "name": "Luminite Rod",
    "power": 21
  },
  {
    "tier": 5,
    "rarity": "Rare",
    "name": "Luminite Rod",
    "power": 24
  },
  {
    "tier": 5,
    "rarity": "Epic",
    "name": "Luminite Rod",
    "power": 27
  },
  {
    "tier": 5,
    "rarity": "Legendary",
    "name": "Luminite Rod",
    "power": 30
  },
  {
    "tier": 6,
    "rarity": "Common",
    "name": "Rathium Rod",
    "power": 20
  },
  {
    "tier": 6,
    "rarity": "Uncommon",
    "name": "Rathium Rod",
    "power": 23
  },
  {
    "tier": 6,
    "rarity": "Rare",
    "name": "Rathium Rod",
    "power": 26
  },
  {
    "tier": 6,
    "rarity": "Epic",
    "name": "Rathium Rod",
    "power": 29
  },
  {
    "tier": 6,
    "rarity": "Legendary",
    "name": "Rathium Rod",
    "power": 32
  },
  {
    "tier": 6,
    "rarity": "Mythic",
    "name": "Rathium Rod",
    "power": 35
  },
  {
    "tier": 7,
    "rarity": "Common",
    "name": "Aurumite Rod",
    "power": 23
  },
  {
    "tier": 7,
    "rarity": "Uncommon",
    "name": "Aurumite Rod",
    "power": 26
  },
  {
    "tier": 7,
    "rarity": "Rare",
    "name": "Aurumite Rod",
    "power": 29
  },
  {
    "tier": 7,
    "rarity": "Epic",
    "name": "Aurumite Rod",
    "power": 32
  },
  {
    "tier": 7,
    "rarity": "Legendary",
    "name": "Aurumite Rod",
    "power": 35
  },
  {
    "tier": 7,
    "rarity": "Mythic",
    "name": "Aurumite Rod",
    "power": 38
  },
  {
    "tier": 8,
    "rarity": "Common",
    "name": "Celestium Rod",
    "power": 26
  },
  {
    "tier": 8,
    "rarity": "Uncommon",
    "name": "Celestium Rod",
    "power": 29
  },
  {
    "tier": 8,
    "rarity": "Rare",
    "name": "Celestium Rod",
    "power": 32
  },
  {
    "tier": 8,
    "rarity": "Epic",
    "name": "Celestium Rod",
    "power": 35
  },
  {
    "tier": 8,
    "rarity": "Legendary",
    "name": "Celestium Rod",
    "power": 38
  },
  {
    "tier": 8,
    "rarity": "Mythic",
    "name": "Celestium Rod",
    "power": 41
  },
  {
    "tier": 9,
    "rarity": "Common",
    "name": "Umbracite Rod",
    "power": 29
  },
  {
    "tier": 9,
    "rarity": "Uncommon",
    "name": "Umbracite Rod",
    "power": 32
  },
  {
    "tier": 9,
    "rarity": "Rare",
    "name": "Umbracite Rod",
    "power": 35
  },
  {
    "tier": 9,
    "rarity": "Epic",
    "name": "Umbracite Rod",
    "power": 38
  },
  {
    "tier": 9,
    "rarity": "Legendary",
    "name": "Umbracite Rod",
    "power": 41
  },
  {
    "tier": 9,
    "rarity": "Mythic",
    "name": "Umbracite Rod",
    "power": 44
  },
  {
    "tier": 10,
    "rarity": "Common",
    "name": "Astralite Rod",
    "power": 32
  },
  {
    "tier": 10,
    "rarity": "Uncommon",
    "name": "Astralite Rod",
    "power": 35
  },
  {
    "tier": 10,
    "rarity": "Rare",
    "name": "Astralite Rod",
    "power": 38
  },
  {
    "tier": 10,
    "rarity": "Epic",
    "name": "Astralite Rod",
    "power": 41
  },
  {
    "tier": 10,
    "rarity": "Legendary",
    "name": "Astralite Rod",
    "power": 44
  },
  {
    "tier": 10,
    "rarity": "Mythic",
    "name": "Astralite Rod",
    "power": 47
  }
];
