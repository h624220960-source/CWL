var assert = require("assert");
var characters = require("../characters.js");
var sfx = require("../audio.js");

var missing = characters.list.filter(function (character) {
  return !sfx.profiles[character.id];
}).map(function (character) {
  return character.id;
});

assert.strictEqual(missing.length, 0,
  "Every implemented character needs an SFX profile; missing: " + missing.join(", "));

var seen = {};
characters.list.forEach(function (character) {
  var frequency = sfx.profiles[character.id][0];
  assert(!seen[frequency], "SFX fundamental should be unique for " + character.id);
  seen[frequency] = true;
});

console.log("Audio tests passed.");
