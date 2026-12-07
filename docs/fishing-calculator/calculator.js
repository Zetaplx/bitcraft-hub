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

function selectWater() {
  const tierIndex = fish.options.length ? fish.value : "0";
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
  show("species", selectedPreset ? tierName(selectedPreset.tier) + " · " + selectedPreset.name : "Custom fish");
  show("yield-unit", "fish per " + config.school + " / " + config.cost + " " + config.item);
  show("yield-value", supported ? format(result.yield) : "—");
  show("swings", supported ? format(result.swings) : "—");
  show("per-swing", supported ? format(result.perSwing) : "—");
  show("swing-chance", supported ? format(result.swingChance * 100) + "%" : "—");
  message.hidden = !!supported;
  message.textContent = valid
    ? "Enter values that produce a smaller number of swings and rolls."
    : "Enter a positive swing time, nonnegative duration and power, and a chance from 0% to 100%.";

  let note = "Each new school costs a full activation. Your last school can end when you reach the goal.";
  let average = null;
  if (!Number.isSafeInteger(goal) || goal < 1) {
    note = "Enter a positive whole number of fish.";
  } else if (supported && result.yield === 0) {
    note = "This setup has zero expected catch, so the goal has no finite bait cost.";
  } else if (supported) {
    average = expectedSchools(goal, result.rolls, probability);
    if (average.approximate) note = "For large inputs, the average includes an approximate allowance for the last school.";
  }
  show("average-cost", average ? (average.approximate ? "≈ " : "") + format(average.value * config.cost) + " " + config.item : "—");
  show("average-schools", average ? (average.approximate ? "≈ " : "") + format(average.value) : "—");
  goalNote.textContent = note;
}

selectWater();
