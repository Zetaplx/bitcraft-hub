// Oil quantities and probabilities from item_list_desc in the game data snapshot.
// Each pair is [oil yielded by one fish, probability].
const regularOceanOil = [[0, 0.45], [1, 0.55]];
const lowTierOceanOil = [[3, 0.95], [4, 0.05]];
const highTierLakeOil = [[0, 0.9325], [1, 0.0675]];
const oilPresets = [
  { name: "Basic", lake: [[1, 1]], ocean: lowTierOceanOil },
  { name: "Simple", lake: [[1, 1]], ocean: lowTierOceanOil },
  { name: "Infused", lake: [[0, 0.5], [1, 0.5]], ocean: [[0, 0.5], [3, 0.45], [4, 0.05]] },
  { name: "Fine", lake: [[0, 0.75], [1, 0.25]], ocean: [[0, 0.45], [1, 0.05], [2, 0.5]] },
  { name: "Exquisite", lake: [[0, 0.875], [1, 0.125]], ocean: regularOceanOil },
  { name: "Peerless", lake: highTierLakeOil, ocean: regularOceanOil },
  { name: "Ornate", lake: highTierLakeOil, ocean: regularOceanOil },
  { name: "Pristine", lake: highTierLakeOil, ocean: regularOceanOil },
  { name: "Magnificent", lake: highTierLakeOil, ocean: regularOceanOil },
  { name: "Flawless", lake: highTierLakeOil, ocean: [[0, 0.45], [1, 0.5], [5, 0.05]] },
];

const fleeingOil = [
  [[3, 0.95], [4, 0.05]],
  [[4, 0.95], [5, 0.05]],
  [[4, 0.45], [5, 0.5], [6, 0.05]],
  [[5, 0.95], [7, 0.05]],
  [[6, 0.95], [8, 0.05]],
];

// Standard matching-tier recipes. Fleeing fish are converted in inventory.
const filetEffort = [10, 65, 85, 110, 145, 185, 240, 315, 410, 530];
const chumEffort = [100, 130, 170, 220, 285, 370, 485, 625, 815, 1060];
const filetsPerChum = 20;
const baitPerChum = 20;

function yieldFloor(count, mean, variance, deviations) {
  const low = count * mean - deviations * Math.sqrt(count * variance);
  return Math.max(0, deviations === 0 ? low : Math.floor(low));
}

function countForYield(target, mean, variance, deviations) {
  if (target <= 0) return 0;
  if (variance === 0 || deviations === 0) return Math.ceil(target / mean);
  const margin = deviations * Math.sqrt(variance);
  const root = (margin + Math.sqrt(margin ** 2 + 4 * mean * target)) / (2 * mean);
  const count = Math.ceil(root ** 2);
  return yieldFloor(count, mean, variance, deviations) >= target ? count : count + 1;
}

function optimizeOil(goal, model, confidence, chumOwned = 0) {
  const { lake, ocean, chumSeconds } = model;
  const chumToCraft = (chum) => Math.max(0, chum - chumOwned);
  const setupSeconds = (chum) => chumToCraft(chum) * chumSeconds + chum * ocean.activationSeconds;
  // Each mixed phase may fail at most 5%. The same lake filet roll determines
  // whether a higher-tier lakefish yields oil, so one bound covers both outputs.
  const reserve = confidence ? Math.sqrt(19) : 0;
  const lakeFishForOil = (oil, deviations) => countForYield(oil, lake.oil, lake.oilVariance, deviations);
  const oilFromOcean = (chum) => yieldFloor(chum, ocean.oil, ocean.variance, reserve);
  const lakeFishForFilets = (chum) => {
    const filets = chumToCraft(chum) * filetsPerChum;
    return Math.min(filets, countForYield(filets, lake.filets, lake.filetVariance, reserve));
  };
  const lakeFishNeeded = (chum) => Math.max(
    lakeFishForFilets(chum),
    lakeFishForOil(goal - oilFromOcean(chum), reserve)
  );

  function candidate(chum, lakeFish, deviations) {
    const lakeOil = yieldFloor(lakeFish, lake.oil, lake.oilVariance, deviations);
    const remainingOil = Math.max(0, goal - lakeOil);
    const schoolShare = confidence ? chum : Math.min(chum, remainingOil / ocean.oil);
    const lakeProcessingSeconds = lakeFish * lake.filetSeconds;
    const newChum = chumToCraft(chum);
    const chumCraftingSeconds = newChum * chumSeconds;
    const oceanProcessingSeconds = schoolShare * ocean.filetSeconds;
    const stationSeconds = lakeProcessingSeconds + chumCraftingSeconds + oceanProcessingSeconds;
    const lakeSeconds = lakeFish * lake.catchSeconds;
    const oceanSeconds = schoolShare * ocean.catchSeconds + chum * ocean.activationSeconds;
    return {
      lakeFish, chum, newChum, lakeOil, remainingOil, schoolShare, lakeSeconds, oceanSeconds, stationSeconds,
      lakeProcessingSeconds, chumCraftingSeconds, oceanProcessingSeconds,
      seconds: lakeSeconds + oceanSeconds + stationSeconds,
    };
  }

  const lakeOnly = candidate(0, lakeFishForOil(goal, confidence ? 3 : 0), confidence ? 3 : 0);
  let best = lakeOnly;
  const lakeSecondsPerFish = lake.catchSeconds + lake.filetSeconds;
  const oceanSecondsPerSchool = ocean.catchSeconds + ocean.filetSeconds;
  const lakeFaster = lakeSecondsPerFish / lake.oil <= oceanSecondsPerSchool / ocean.oil;
  // In the average model, any mix costs at least the continuous lake-only
  // time plus the first school's setup. Account for up to one rounded lakefish.
  if (!confidence && lakeFaster && goal / lake.oil * lakeSecondsPerFish + setupSeconds(1) >= best.seconds) {
    return { best, lakeOnly, searchLimited: false };
  }

  const maxChum = countForYield(goal, ocean.oil, ocean.variance, reserve);
  if (!Number.isSafeInteger(maxChum) || !Number.isSafeInteger(lakeOnly.lakeFish)) {
    return { best: null, lakeOnly, searchLimited: false };
  }

  // Filet requirements rise with each chum, while lake oil requirements fall.
  // Past their crossover, crafting more chum cannot improve the plan.
  let low = 1;
  let high = maxChum;
  while (low < high) {
    const middle = low + Math.floor((high - low) / 2);
    if (lakeFishForFilets(middle) >= lakeFishForOil(goal - oilFromOcean(middle), reserve)) {
      high = middle;
    } else {
      low = middle + 1;
    }
  }
  const crossover = low;

  function consider(chum) {
    const minimumFish = lakeFishNeeded(chum);
    const lakeFish = lakeFaster && !confidence
      ? Math.max(minimumFish, lakeOnly.lakeFish - 1) : minimumFish;
    if (lakeFish >= lakeOnly.lakeFish) return;
    const plan = candidate(chum, lakeFish, reserve);
    if (plan.seconds < best.seconds || (plan.seconds === best.seconds && chum < best.chum)) best = plan;
  }

  function relaxedSeconds(chum) {
    const fishNeeded = Math.max(chumToCraft(chum) * filetsPerChum / lake.filets, (goal - chum * ocean.oil) / lake.oil);
    if (lakeFaster && fishNeeded <= goal / lake.oil) return goal / lake.oil * lakeSecondsPerFish + setupSeconds(chum);
    const oilLeft = Math.max(0, goal - fishNeeded * lake.oil);
    return fishNeeded * lakeSecondsPerFish + setupSeconds(chum) + oilLeft / ocean.oil * oceanSecondsPerSchool;
  }

  const oilPerChumFilets = filetsPerChum / lake.filets * lake.oil;
  const relaxedCrossover = Math.min(goal / ocean.oil,
    (goal + chumOwned * oilPerChumFilets) / (ocean.oil + oilPerChumFilets));
  function lowerBound(first, last) {
    const crossing = Math.max(first, Math.min(last, relaxedCrossover));
    const inventoryBreak = Math.max(first, Math.min(last, chumOwned));
    const averageBound = Math.min(relaxedSeconds(first), relaxedSeconds(last), relaxedSeconds(crossing), relaxedSeconds(inventoryBreak));
    if (!confidence) return averageBound;
    const fish = Math.max(lakeFishForFilets(first), lakeFishForOil(goal - oilFromOcean(last), reserve));
    return Math.max(averageBound, fish * lakeSecondsPerFish + setupSeconds(first) + first * oceanSecondsPerSchool);
  }

  consider(crossover);
  if (crossover > 1) consider(crossover - 1);
  const ranges = [[1, crossover - 2]];
  // Cap the interactive search for exceptionally large targets or near ties.
  let checked = 0;
  while (ranges.length && checked < 4096) {
    const [first, last] = ranges.pop();
    if (first > last || lowerBound(first, last) > best.seconds) continue;
    const middle = first + Math.floor((last - first) / 2);
    consider(middle);
    checked++;
    ranges.push([first, middle - 1], [middle + 1, last]);
  }
  return { best, lakeOnly, searchLimited: ranges.length > 0 };
}

const oilTier = byId("oil-tier");
const oilTarget = byId("oil-target");
const oilChumOwned = byId("oil-chum-owned");
const oilBasis = byId("oil-basis");
const stationTime = byId("oil-station-time");
const stationPowerInput = byId("oil-station-power");
const oilPlan = byId("oil-plan");
const lakeTransfer = byId("oil-transfer");

oilTier.replaceChildren(...oilPresets.map(({ name }, index) =>
  new Option(tierName(index + 1) + " · " + name + " Fish Oil", index)
));

function getOilModel(index, effectivePower, seconds, stationSeconds, stationPower = effectivePower) {
  const preset = oilPresets[index];
  const lakeCatch = calculateSchool(activation.lake.minutes, seconds, effectivePower, fishPresets.lake[index].probability);
  const oceanProbability = fishPresets.ocean[index].probability;
  const oceanCatch = calculateSchool(activation.ocean.minutes, seconds, effectivePower, oceanProbability);
  if (lakeCatch.rolls < 1 || !Number.isSafeInteger(lakeCatch.rolls) || !Number.isSafeInteger(oceanCatch.rolls)) return null;
  const active = oceanMode.value === "active"
    ? activeOceanSchool(oceanCatch.swings, effectivePower, index + 1, oceanProbability, {
        regular: preset.ocean,
        fleeing: fleeingOil,
      })
    : null;
  if (oceanMode.value === "active" && !active) return null;
  const lakeOil = rewardMoments(preset.lake);
  const extraFilet = index < 2 ? 0.5 : lakeOil.mean;
  const oceanOil = rewardMoments(preset.ocean);
  const oceanFish = active?.regularFish ?? oceanCatch.yield;
  const secondsPerEffort = stationSeconds / stationPower;
  const secondsPerFilet = filetEffort[index] * secondsPerEffort;

  return {
    chumSeconds: chumEffort[index] * secondsPerEffort,
    lake: {
      oil: lakeOil.mean,
      oilVariance: lakeOil.variance,
      filets: 1 + extraFilet,
      filetVariance: extraFilet * (1 - extraFilet),
      catchSeconds: (lakeCatch.swings + 1) * seconds / lakeCatch.yield,
      fishPerSchool: lakeCatch.yield,
      filetSeconds: secondsPerFilet,
    },
    ocean: {
      oil: active?.oil ?? oceanFish * oceanOil.mean,
      regularOilPerFish: oceanOil.mean,
      variance: active?.oilVariance ?? oceanFish * (oceanOil.variance + (1 - oceanProbability) * oceanOil.mean ** 2),
      regularFish: oceanFish,
      fleeingFish: active?.fleeing.reduce((sum, count) => sum + count, 0) ?? 0,
      catchSeconds: (active?.totalSwings ?? oceanCatch.swings) * seconds,
      activationSeconds: seconds,
      filetSeconds: oceanFish * secondsPerFilet,
    },
  };
}

function formatOilTime(seconds) {
  if (seconds === 0) return "0 min";
  if (seconds < 60) return format(seconds) + " sec";
  return seconds < 3600 ? format(seconds / 60) + " min" : format(seconds / 3600) + " hr";
}

function showStationWork(index, model, best, lakeOnly, stationPower) {
  const effortPerFish = filetEffort[index];
  const lakeEffort = best.lakeFish * effortPerFish;
  const chumCraftEffort = best.newChum * chumEffort[index];
  const oceanEffort = best.schoolShare * model.ocean.regularFish * effortPerFish;
  show("oil-lake-effort", format(lakeEffort));
  show("oil-chum-effort", format(chumCraftEffort));
  show("oil-ocean-effort", format(oceanEffort));
  show("oil-total-effort", format(lakeEffort + chumCraftEffort + oceanEffort));
  show("oil-lake-processing-time", formatOilTime(best.lakeProcessingSeconds));
  show("oil-chum-crafting-time", formatOilTime(best.chumCraftingSeconds));
  show("oil-ocean-processing-time", formatOilTime(best.oceanProcessingSeconds));
  show("oil-total-station-time", formatOilTime(best.stationSeconds));
  show("oil-lake-only-processing-time", formatOilTime(lakeOnly.lakeProcessingSeconds));
  show("oil-lake-only-station-time", formatOilTime(lakeOnly.stationSeconds));
  show("oil-effort-note", "Lakefish and regular oceanfish cost " + format(effortPerFish)
    + " effort per fish at this tier. That works out to "
    + format(effortPerFish / model.lake.oil) + " lake effort or "
    + format(effortPerFish / model.ocean.regularOilPerFish)
    + " ocean effort per expected oil from processing, before making chum. Times use "
    + format(stationPower) + " station power per action. Fleeing fish have no station recipe.");
}

function updateFishOil() {
  const index = Number(oilTier.value);
  const tier = index + 1;
  const goal = oilTarget.valueAsNumber;
  const chumOwned = oilChumOwned.value === "" && !oilChumOwned.validity.badInput ? 0 : oilChumOwned.valueAsNumber;
  const effectivePower = power.valueAsNumber;
  const seconds = speed.valueAsNumber;
  const stationSeconds = stationTime.valueAsNumber;
  const stationPower = stationPowerInput.value === "" && !stationPowerInput.validity.badInput
    ? effectivePower : stationPowerInput.valueAsNumber;
  const confidence = oilBasis.value === "confidence";
  const active = oceanMode.value === "active";
  const selectedRod = rod.value === "" ? null : rodPresets[Number(rod.value)];
  const maxTier = selectedRod?.name === "Flint Rod" ? 1 : (selectedRod?.tier ?? 10) + 1;
  oilPlan.hidden = true;
  show("oil-plan-note", "");

  if (!Number.isSafeInteger(goal) || goal < 1) {
    show("oil-comparison", "Enter a positive whole number of fish oil.");
    return;
  }
  if (!Number.isSafeInteger(chumOwned) || chumOwned < 0) {
    show("oil-comparison", "Enter a nonnegative whole number of chum.");
    return;
  }
  if (tier > maxTier) {
    show("oil-comparison", "Choose a rod that can catch and process tier " + tier + " fish.");
    return;
  }
  if (![effectivePower, seconds, stationSeconds, stationPower].every(Number.isFinite)
      || effectivePower <= 0 || seconds <= 0 || stationSeconds < 0 || stationPower <= 0) {
    show("oil-comparison", "Enter positive fishing power, swing time, and station power, and a nonnegative station action time.");
    return;
  }

  const model = getOilModel(index, effectivePower, seconds, stationSeconds, stationPower);
  if (!model || !(model.ocean.oil > 0)) {
    show("oil-comparison", "Use a setup that can catch fish in both kinds of school.");
    return;
  }
  const { best, lakeOnly, searchLimited } = optimizeOil(goal, model, confidence, chumOwned);
  if (!best || !Number.isSafeInteger(best.lakeFish) || !Number.isFinite(best.seconds)) {
    show("oil-comparison", "This target is too large to calculate with the current setup.");
    return;
  }

  const lake = fishPresets.lake[index];
  const ocean = fishPresets.ocean[index];
  const lakeSchools = Math.ceil(best.lakeFish / model.lake.fishPerSchool);
  const lakeBait = lakeSchools * activation.lake.cost;
  const totalBait = lakeBait + best.newChum * baitPerChum;
  oilPlan.hidden = false;
  const route = best.chum ? (best.lakeFish ? "Lake, then ocean" : "Ocean only") : "Lake only";
  show("oil-comparison", route + " · "
    + formatOilTime(best.seconds) + " estimated · " + format(totalBait) + " bait at average catch");
  show("oil-lake-catch", "Catch and process " + format(best.lakeFish) + " " + lake.name + ".");
  show("oil-lake-time", formatOilTime(best.lakeSeconds));
  show("oil-lake-bait", format(lakeBait));
  show("oil-lake-schools", format(lakeSchools));
  show("oil-filets", format(best.lakeFish * model.lake.filets));
  show("oil-lake-yield", format(best.lakeFish * model.lake.oil));
  lakeTransfer.onclick = () => planPresetCatch("lake", tier, best.lakeFish);
  lakeTransfer.hidden = best.lakeFish === 0;

  const regular = format(best.schoolShare * model.ocean.regularFish);
  const fleeing = format(best.schoolShare * model.ocean.fleeingFish);
  show("oil-ocean-catch", best.chum
    ? "Expect " + regular + " " + ocean.name + (active ? " and " + fleeing + " fleeing fish." : ".")
    : "This plan uses no ocean fishing.");
  show("oil-chum", format(best.chum));
  show("oil-chum-to-craft", format(best.newChum));
  show("oil-chum-inputs", format(best.newChum * filetsPerChum) + " filets + " + format(best.newChum * baitPerChum) + " bait");
  show("oil-ocean-time", formatOilTime(best.oceanSeconds));
  show("oil-ocean-goal", (confidence ? format(best.remainingOil) + " budgeted" : format(best.remainingOil) + " expected"));
  showStationWork(index, model, best, lakeOnly, stationPower);
  const baseline = best.chum ? " Lake only would take about " + formatOilTime(lakeOnly.seconds) + "." : "";
  const adjustment = confidence
    ? "The 90% bound applies after you catch the planned lakefish. It budgets full ocean schools."
    : best.newChum ? "Check your actual filets and oil before crafting chum. Fish the lake longer if you come up short on filets."
      : best.chum ? "Check your actual oil before activating another ocean school."
      : "Check your oil after processing. Catch more lakefish if you come up short.";
  show("oil-plan-note", adjustment + baseline
    + (searchLimited ? " For this target the search checked a limited range of candidate plans." : ""));
}

[oilTier, oilBasis, rod, oceanMode, oilOceanMode].forEach((input) => input.addEventListener("change", updateFishOil));
[oilTarget, oilChumOwned, stationTime, stationPowerInput, power, speed].forEach((input) => input.addEventListener("input", updateFishOil));
updateFishOil();
