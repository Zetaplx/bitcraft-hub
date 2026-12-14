const activation = {
  lake: { minutes: 8, cost: 10, item: "bait", school: "baited school" },
  ocean: { minutes: 15, cost: 1, item: "chum", school: "chummed school" },
};

const byId = (id) => document.getElementById(id);
const fish = byId("fish");
const rod = byId("rod");
const duration = byId("duration");
const chance = byId("chance");
const power = byId("power");
const speed = byId("speed");
const target = byId("target");
const message = byId("input-message");
const goalNote = byId("goal-note");
const oceanMode = byId("ocean-mode");
const oilOceanMode = byId("oil-ocean-mode");
const tierName = (tier) => "T" + tier;
const quantityFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const detailFormat = new Intl.NumberFormat(undefined, { maximumSignificantDigits: 4 });

let water = "lake";
let selectedPreset = null;

function format(number) {
  if (number === 0) return "0";
  return (number < 0.01 ? detailFormat : quantityFormat).format(number);
}

function chooseFish() {
  selectedPreset = fish.value === "" ? null : fishPresets[water][Number(fish.value)];
  if (selectedPreset) {
    duration.value = activation[water].minutes;
    chance.value = Number((selectedPreset.probability * 100).toPrecision(8));
  }
  update();
}

function selectWater(tierIndex = fish.options.length ? fish.value : "0") {
  fish.replaceChildren(...fishPresets[water].map(({ tier, name }, index) => (
    new Option(tierName(tier) + " · " + name, index)
  )), new Option("Custom fish", ""));
  fish.value = tierIndex;
  if (tierIndex === "") duration.value = activation[water].minutes;
  chooseFish();
}

for (let tier = 1; tier <= 10; tier++) {
  const group = document.createElement("optgroup");
  group.label = "Tier " + tier;
  rodPresets.forEach((preset, index) => {
    if (preset.tier !== tier) return;
    group.append(new Option(
      preset.name + " · " + preset.rarity + " · " + preset.power + " power", index
    ));
  });
  rod.append(group);
}

rod.addEventListener("change", () => {
  if (rod.value !== "") power.value = rodPresets[Number(rod.value)].power;
  update();
});
power.addEventListener("input", () => {
  if (rod.value !== "" && power.valueAsNumber !== rodPresets[Number(rod.value)].power) rod.value = "";
});
chance.addEventListener("input", () => {
  if (selectedPreset && Math.abs(chance.valueAsNumber / 100 - selectedPreset.probability) > 1e-12) {
    fish.value = "";
    selectedPreset = null;
  }
});
fish.addEventListener("change", chooseFish);
document.querySelectorAll('[name="water"]').forEach((option) => {
  option.addEventListener("change", () => {
    water = option.value;
    selectWater();
  });
});
[duration, chance, power, speed, target].forEach((input) => input.addEventListener("input", update));
[oceanMode, oilOceanMode].forEach((input) => input.addEventListener("change", () => {
  oceanMode.value = oilOceanMode.value = input.value;
  update();
}));

const chaseReach = [1, 0.5, 0.25, 0.125, 0.0625];
const chaseLengthWeights = [0.5, 0.25, 0.125, 0.0625, 0.0625];
const maxActiveSwings = 100000;

function rewardMoments(yields) {
  let mean = 0;
  let second = 0;
  for (const [amount, probability] of yields) {
    mean += amount * probability;
    second += amount * amount * probability;
  }
  return { mean, variance: Math.max(0, second - mean * mean) };
}

function activeOceanSchool(swings, effectivePower, tier, fishChance, oilYields) {
  if (swings > maxActiveSwings) return null;
  const basePower = Math.floor(effectivePower);
  const fraction = effectivePower - basePower;
  const powerWeights = fraction === 0 ? [[basePower, 1]] : [[basePower, 1 - fraction], [basePower + 1, fraction]];
  const spawnRate = fleeingSpawnRates[tier - 1];
  const regularOil = oilYields ? rewardMoments(oilYields.regular) : { mean: 0, variance: 0 };
  const chaseOil = [{ mean: 0, variance: 0 }];
  for (const yields of oilYields?.fleeing ?? []) {
    const last = chaseOil.at(-1);
    const reward = rewardMoments(yields);
    chaseOil.push({ mean: last.mean + reward.mean, variance: last.variance + reward.variance });
  }

  const outcomes = [];
  let spawnChance = 0;
  for (const [damage, weight] of powerWeights) {
    const spawn = Math.min(1, spawnRate * damage);
    spawnChance += weight * spawn;
    const chanceByLength = [1 - spawn, ...chaseLengthWeights.map((chance) => chance * spawn)];
    chanceByLength.forEach((chance, length) => {
      if (chance === 0) return;
      const reward = chaseOil[length] ?? chaseOil[0];
      outcomes.push({
        probability: chance * weight,
        actions: 1 + length,
        mean: reward.mean + damage * fishChance * regularOil.mean,
        variance: reward.variance + damage * fishChance
          * (regularOil.variance + (1 - fishChance) * regularOil.mean ** 2),
      });
    });
  }

  // A school swing can commit up to five more actions to a chase.
  // A chase already started contributes its full catch after the timer expires.
  const window = 7;
  const schoolSwings = new Float64Array(window);
  const oil = new Float64Array(window);
  const second = new Float64Array(window);
  for (let slots = 1; slots <= swings; slots++) {
    let swingMean = 1;
    let oilMean = 0;
    let oilSecond = 0;
    for (const outcome of outcomes) {
      const remaining = slots - outcome.actions;
      const previous = remaining > 0 ? remaining % window : 0;
      const previousSwings = remaining > 0 ? schoolSwings[previous] : 0;
      const previousOil = remaining > 0 ? oil[previous] : 0;
      const previousSecond = remaining > 0 ? second[previous] : 0;
      swingMean += outcome.probability * previousSwings;
      oilMean += outcome.probability * (outcome.mean + previousOil);
      oilSecond += outcome.probability * (
        outcome.variance + outcome.mean ** 2 + 2 * outcome.mean * previousOil + previousSecond
      );
    }
    const slot = slots % window;
    schoolSwings[slot] = swingMean;
    oil[slot] = oilMean;
    second[slot] = oilSecond;
  }
  const slot = swings % window;
  const regularSwings = schoolSwings[slot];
  const fleeing = chaseReach.map((reach) => regularSwings * spawnChance * reach);
  return {
    regularSwings,
    regularFish: regularSwings * effectivePower * fishChance,
    fleeing,
    totalSwings: regularSwings + fleeing.reduce((sum, count) => sum + count, 0),
    spawnChance,
    oil: oil[slot],
    oilVariance: Math.max(0, second[slot] - oil[slot] ** 2),
  };
}

function calculateSchool(minutes, seconds, averagePower, probability) {
  const availableSwings = minutes * 60 / seconds;
  const swings = Math.floor(availableSwings + 4 * Number.EPSILON * availableSwings);
  const rolls = Math.round(swings * averagePower);
  const lowerPower = Math.floor(averagePower);
  const excessPower = averagePower - lowerPower;
  const missPerRoll = Math.log1p(-probability);
  const oddsAtLowerPower = lowerPower === 0 ? 0 : -Math.expm1(lowerPower * missPerRoll);
  const oddsAtUpperPower = -Math.expm1((lowerPower + 1) * missPerRoll);
  return {
    swings,
    rolls,
    yield: rolls * probability,
    perSwing: averagePower * probability,
    swingChance: oddsAtLowerPower + excessPower * (oddsAtUpperPower - oddsAtLowerPower),
  };
}

// Log-gamma and the incomplete beta give a stable binomial shortfall
// probability even when the number of rolls is much larger than the target.
const lanczos = [
  676.5203681218851, -1259.1392167224028, 771.3234287776531,
  -176.6150291621406, 12.507343278686905, -0.13857109526572012,
  9.984369578019572e-6, 1.5056327351493116e-7,
];

function logGamma(value) {
  const shifted = value - 1;
  let series = 0.9999999999998099;
  lanczos.forEach((coefficient, index) => {
    series += coefficient / (shifted + index + 1);
  });
  const scale = shifted + 7.5;
  return 0.9189385332046727 + (shifted + 0.5) * Math.log(scale) - scale + Math.log(series);
}

function betaFraction(a, b, x) {
  const min = 1e-30;
  const guarded = (number) => Math.abs(number) < min ? min : number;
  let c = 1;
  let d = 1 / guarded(1 - (a + b) * x / (a + 1));
  let product = d;
  for (let m = 1; m <= 200; m++) {
    const twice = 2 * m;
    const even = m * (b - m) * x / ((a + twice - 1) * (a + twice));
    d = 1 / guarded(1 + even * d);
    c = guarded(1 + even / c);
    product *= d * c;
    const odd = -(a + m) * (a + b + m) * x / ((a + twice) * (a + twice + 1));
    d = 1 / guarded(1 + odd * d);
    c = guarded(1 + odd / c);
    const delta = d * c;
    product *= delta;
    if (Math.abs(1 - delta) < 3e-13) break;
  }
  return product;
}

function shortfallProbability(trials, goal, probability) {
  if (trials < goal) return 1;
  const a = goal;
  const b = trials - goal + 1;
  const x = probability;
  const factor = Math.exp(
    logGamma(a + b) - logGamma(a) - logGamma(b)
    + a * Math.log(x) + b * Math.log1p(-x)
  );
  const shortfall = x < (a + 1) / (a + b + 2)
    ? 1 - factor * betaFraction(a, b, x) / a
    : factor * betaFraction(b, a, 1 - x) / b;
  return Math.min(1, Math.max(0, shortfall));
}

function expectedSchools(goal, rolls, probability) {
  if (probability === 1) return { value: Math.ceil(goal / rolls), approximate: false };
  if (goal === 1) return { value: -1 / Math.expm1(rolls * Math.log1p(-probability)), approximate: false };
  const mean = goal / (rolls * probability);
  const deviation = mean * Math.sqrt((1 - probability) / goal);
  const start = Math.max(0, Math.floor(mean - 12 * deviation));
  // Sum P(still short after n schools), stopping once the upper tail
  // is negligible. This also handles the skew from small catch goals.
  if (24 * deviation <= 4000 && goal / probability < 1e10) {
    let sum = start;
    for (let offset = 0; offset <= 4000; offset++) {
      const shortfall = shortfallProbability((start + offset) * rolls, goal, probability);
      sum += shortfall;
      if (shortfall < 1e-12 && offset + start >= mean) {
        return { value: Math.max(1, sum), approximate: false };
      }
    }
  }
  return { value: Math.max(1, mean + (rolls - 1) / (2 * rolls)), approximate: true };
}

function show(id, value) {
  byId(id).textContent = value;
}

function trialsFor90Percent(goal, probability) {
  if (probability === 1) return goal;
  let lower = goal - 1;
  let upper = Math.ceil(goal / probability);
  while (shortfallProbability(upper, goal, probability) > 0.1) {
    lower = upper;
    upper *= 2;
  }
  while (upper - lower > 1) {
    const trials = Math.floor((lower + upper) / 2);
    if (shortfallProbability(trials, goal, probability) <= 0.1) {
      upper = trials;
    } else {
      lower = trials;
    }
  }
  return upper;
}

const shellTier = byId("shell-tier");
const shellTarget = byId("shell-target");
const shellDropChance = 0.1;
shellTier.replaceChildren(...shellPresets.map(({ shells }, index) =>
  new Option(tierName(index + 1) + " · " + shells, index)
));

function updateShells() {
  const recipe = shellPresets[Number(shellTier.value)];
  show("shell-recipe", "Process " + recipe.fish + " at a Fishing Station for a 10% chance of one shell per fish.");

  const goal = shellTarget.valueAsNumber;
  const valid = Number.isSafeInteger(goal) && shellTarget.validity.valid;
  const average = goal / shellDropChance;
  show("shell-minimum", valid ? format(goal) : "—");
  show("shell-average", valid ? format(average) : "—");
  show("shell-budget", valid ? format(trialsFor90Percent(goal, shellDropChance)) : "—");
  show("shell-note", valid
    ? "There’s no guaranteed maximum. Use the 90% estimate to plan how many baitfish to process."
    : "Enter a whole number from 1 to " + format(Number(shellTarget.max)) + ".");
}

function update() {
  const config = activation[water];
  const minutes = duration.valueAsNumber;
  const seconds = speed.valueAsNumber;
  const effectivePower = power.valueAsNumber;
  const probability = chance.valueAsNumber / 100;
  const goal = target.valueAsNumber;
  const valid = [minutes, seconds, effectivePower, probability].every(Number.isFinite)
    && minutes >= 0 && seconds > 0 && effectivePower >= 0 && probability >= 0 && probability <= 1;
  const result = valid ? calculateSchool(minutes, seconds, effectivePower, probability) : null;
  const supported = result && Number.isSafeInteger(result.rolls) && Number.isSafeInteger(result.swings);
  const oceanPreset = water === "ocean" && selectedPreset;
  const active = oceanPreset && oceanMode.value === "active";
  const activeSchool = active && supported
    ? activeOceanSchool(result.swings, effectivePower, selectedPreset.tier, probability) : null;
  const fleeingTotal = activeSchool?.fleeing.reduce((sum, count) => sum + count, 0) ?? 0;
  const estimated = active ? activeSchool : supported;
  const fishPerSchool = active ? (activeSchool?.regularFish ?? 0) + fleeingTotal : result?.yield;
  const swings = active ? activeSchool?.totalSwings : result?.swings;
  byId("ocean-mode-field").hidden = !oceanPreset;
  byId("ocean-yield-breakdown").hidden = !activeSchool;
  if (activeSchool) {
    show("ocean-yield-breakdown", format(activeSchool.regularFish) + " regular and " + format(fleeingTotal)
      + " fleeing fish per chum. An eligible school swing has a " + format(activeSchool.spawnChance * 100)
      + "% chance to trigger a chase.");
  }
  show("species", selectedPreset ? tierName(selectedPreset.tier) + " · " + selectedPreset.name : "Custom fish");
  show("yield-unit", (active ? "total fish" : "fish") + " per " + config.school + " / " + config.cost + " " + config.item);
  show("yield-value", estimated ? format(fishPerSchool) : "—");
  show("swings-label", active ? "Average total swings" : "Completed swings");
  show("swings", estimated ? format(swings) : "—");
  show("per-swing", estimated ? format(active ? fishPerSchool / (swings || 1) : result.perSwing) : "—");
  show("swing-chance-label", active ? "Chance per school swing" : "Chance per swing");
  show("swing-chance", estimated ? format(result.swingChance * 100) + "%" : "—");
  show("target-label", active ? "Target regular fish" : "Target fish");
  message.hidden = !!estimated;
  message.textContent = valid
    ? "Enter values that produce a smaller number of swings and rolls."
    : "Enter a positive swing time, nonnegative duration and power, and a chance from 0% to 100%.";

  let note = "Each new school costs a full activation. Your last school can end when you reach the goal.";
  let average = null;
  if (!Number.isSafeInteger(goal) || goal < 1) {
    note = "Enter a positive whole number of fish.";
  } else if (estimated && (active ? activeSchool.regularFish : result.yield) === 0) {
    note = "This setup has zero expected catch, so the goal has no finite bait cost.";
  } else if (activeSchool) {
    const regularRolls = Math.max(1, Math.round(activeSchool.regularSwings * effectivePower));
    average = { ...expectedSchools(goal, regularRolls, probability), approximate: true };
    note = "Chum uses the expected time left for regular fish after chasing. The Fish Oil Planner includes both catches.";
  } else if (!active && supported) {
    average = expectedSchools(goal, result.rolls, probability);
    if (average.approximate) note = "For large inputs, the average includes an approximate allowance for the last school.";
  }
  show("average-cost", average ? (average.approximate ? "≈ " : "") + format(average.value * config.cost) + " " + config.item : "—");
  show("average-schools", average ? (average.approximate ? "≈ " : "") + format(average.value) : "—");
  goalNote.textContent = note;
}

function planPresetCatch(waterType, tier, goal) {
  water = waterType;
  document.querySelector('[name="water"][value="' + waterType + '"]').checked = true;
  target.value = goal;
  selectWater(String(tier - 1));
  target.focus();
}

selectWater();
shellTier.addEventListener("change", updateShells);
shellTarget.addEventListener("input", updateShells);
updateShells();
