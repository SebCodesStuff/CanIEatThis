export function attachOpenCamera(button, input) {
  button.addEventListener("click", () => {
    input.click();
  });
}

export function showCapturedPhoto(preview, file, createObjectURL) {
  if (!file) return;
  const makeUrl = createObjectURL ?? URL.createObjectURL.bind(URL);
  if (typeof preview.src === "string" && preview.src.startsWith("blob:") && URL.revokeObjectURL) {
    URL.revokeObjectURL(preview.src);
  }
  preview.src = makeUrl(file);
  preview.hidden = false;
  preview.alt = "Captured photo";
  const heading = preview.ownerDocument?.getElementById("meal-heading");
  if (heading) heading.hidden = false;
}

export function attachPreview(input, preview) {
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    showCapturedPhoto(preview, file);
  });
}

export const IDENTIFY_URL = "https://canieatthis-server-650754744598.us-central1.run.app/identify";

export function identifyUrl(pageLocation = globalThis.location) {
  const hostname = pageLocation?.hostname ?? "";
  if (hostname.endsWith(".github.io")) return IDENTIFY_URL;
  return "/identify";
}

function clean(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function foodLabel(food) {
  const name = clean(food?.name) || clean(food?.genericName);
  const unique = [];
  for (const part of [food?.brand, food?.product, food?.variant, name]) {
    const value = clean(part);
    if (!value) continue;
    if (unique.some((existing) => existing.toLowerCase() === value.toLowerCase())) continue;
    unique.push(value);
  }
  return unique.join(" ");
}

export function describeMeal(result) {
  if (!result || !Array.isArray(result.foods)) {
    return { message: "Could not identify this photo.", items: [], caloriesText: "" };
  }
  if (result.foods.length === 0) {
    return { message: "Not food", items: [], caloriesText: "" };
  }
  return {
    message: "",
    items: result.foods.map(foodLabel).filter(Boolean),
    caloriesText: Number.isFinite(result.calories) ? `${result.calories} calories` : "",
  };
}

export function applyMeal(result, meal) {
  const lines =
    meal.message && meal.items.length === 0
      ? [meal.message]
      : [...meal.items, meal.caloriesText].filter(Boolean);

  if (typeof Element !== "undefined" && result instanceof Element) {
    result.replaceChildren();
    if (meal.items.length === 0) {
      const message = document.createElement("p");
      message.textContent = lines[0] ?? "";
      result.append(message);
      return;
    }
    const list = document.createElement("ul");
    for (const item of meal.items) {
      const entry = document.createElement("li");
      entry.textContent = item;
      list.append(entry);
    }
    result.append(list);
    if (meal.caloriesText) {
      const calories = document.createElement("p");
      calories.id = "meal-calories";
      calories.textContent = meal.caloriesText;
      result.append(calories);
    }
    return;
  }

  result.textContent = lines.join("\n");
}

export async function identifyMeal(file, fetchImpl = fetch, pageLocation) {
  const body = new FormData();
  body.append("image", file);
  const response = await fetchImpl(identifyUrl(pageLocation), { method: "POST", body });
  if (!response.ok) throw new Error("Could not identify this photo.");
  const payload = await response.json();
  if (!payload || !Array.isArray(payload.foods)) {
    throw new Error("Could not identify this photo.");
  }
  return payload;
}

export function attachMealCapture(input, result, fetchImpl = fetch) {
  input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (!file) return undefined;
    applyMeal(result, { message: "Identifying...", items: [], caloriesText: "" });
    return identifyMeal(file, fetchImpl)
      .then((payload) => applyMeal(result, describeMeal(payload)))
      .catch(() => applyMeal(result, describeMeal(null)));
  });
}

function start() {
  const button = document.querySelector("#open-camera");
  const input = document.querySelector("#camera-input");
  const result = document.querySelector("#meal-result");
  const preview = document.querySelector("#preview");

  if (result) result.replaceChildren();
  if (button && input) attachOpenCamera(button, input);
  if (input && result) attachMealCapture(input, result);
  if (input && preview) attachPreview(input, preview);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start);
  } else {
    start();
  }
}
