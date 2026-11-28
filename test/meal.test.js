import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  IDENTIFY_URL,
  applyMeal,
  attachMealCapture,
  describeMeal,
  foodLabel,
  identifyMeal,
  identifyUrl,
} from "../docs/app.js";

const pagePath = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "index.html");

test("this computer and a phone use the local identify proxy", () => {
  assert.equal(identifyUrl({ hostname: "127.0.0.1" }), "/identify");
  assert.equal(identifyUrl({ hostname: "localhost" }), "/identify");
  assert.equal(identifyUrl({ hostname: "192.168.68.59" }), "/identify");
  assert.equal(identifyUrl(undefined), "/identify");
});

test("GitHub Pages posts the photo to the Cloud Run identify service", async () => {
  const file = new File(["photo"], "photo.jpg", { type: "image/jpeg" });
  let postedUrl;
  await identifyMeal(
    file,
    async (url) => {
      postedUrl = url;
      return {
        ok: true,
        async json() {
          return { foods: [], calories: 0 };
        },
      };
    },
    { hostname: "sebcodesstuff.github.io" },
  );

  assert.equal(postedUrl, IDENTIFY_URL);
  assert.equal(identifyUrl({ hostname: "sebcodesstuff.github.io" }), IDENTIFY_URL);
});

test("a food with only a name displays that name", () => {
  assert.equal(
    foodLabel({
      name: "oatmeal",
      brand: null,
      product: null,
      variant: null,
      genericName: "oatmeal",
    }),
    "oatmeal",
  );
});

test("a packaged food displays the specific combined label", () => {
  assert.equal(
    foodLabel({
      name: "oatmeal",
      brand: "Quaker",
      product: "Oats",
      variant: "Berry Protein",
      genericName: "oatmeal",
    }),
    "Quaker Oats Berry Protein oatmeal",
  );
});

test("a meal response lists each food and the calorie total", () => {
  const meal = describeMeal({
    foods: [
      { name: "oatmeal", brand: null, product: null, variant: null, genericName: "oatmeal" },
      { name: "banana", brand: null, product: null, variant: null, genericName: "banana" },
    ],
    calories: 150,
  });

  assert.deepEqual(meal.items, ["oatmeal", "banana"]);
  assert.equal(meal.caloriesText, "150 calories");
  assert.equal(meal.message, "");
});

test("an empty food list is not food", () => {
  const meal = describeMeal({ foods: [], calories: 0 });

  assert.equal(meal.message, "Not food");
  assert.deepEqual(meal.items, []);
  assert.equal(meal.caloriesText, "");
});


test("a failed identify request shows an error", async () => {
  const input = {
    files: [{ name: "photo.jpg" }],
    addEventListener(type, handler) {
      this.handler = handler;
    },
  };
  const result = { textContent: "" };

  attachMealCapture(input, result, async () => ({ ok: false }));
  await input.handler();

  assert.equal(result.textContent, "Could not identify this photo.");
});

test("applyMeal writes the message for a result without foods", () => {
  const result = { textContent: "" };
  applyMeal(result, describeMeal(null));
  assert.equal(result.textContent, "Could not identify this photo.");
});
