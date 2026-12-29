#!/usr/bin/env node
/* Verify every daily puzzle and Spanish sample is solvable:
   each listed word appears exactly once in an allowed direction. */
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = __dirname;

function loadJson(file) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, file), "utf8"));
}

function loadSpanishPuzzles() {
  const vm = require("vm");
  const source = fs.readFileSync(path.join(ROOT, "spanish-puzzles-data.js"), "utf8");
  const context = { window: {} };
  vm.runInNewContext(source, context);
  return context.window.GGP_SPANISH_PUZZLES;
}

function allowedDirs(kind) {
  if (kind === "forward_diagonal") {
    return [
      [0, 1],
      [1, 0],
      [1, 1],
      [-1, 1],
    ];
  }
  return [
    [0, 1],
    [1, 0],
  ];
}

function findOccurrences(grid, word, dirs) {
  const rows = grid.length;
  const cols = grid[0].length;
  const hits = [];
  for (const [dr, dc] of dirs) {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        let ok = true;
        for (let i = 0; i < word.length; i++) {
          const rr = r + dr * i;
          const cc = c + dc * i;
          if (rr < 0 || cc < 0 || rr >= rows || cc >= cols || grid[rr][cc] !== word[i]) {
            ok = false;
            break;
          }
        }
        if (ok) hits.push({ r, c, dr, dc });
      }
    }
  }
  return hits;
}

function fail(errors, message) {
  errors.push(message);
}

function verifyDaily(errors) {
  const data = loadJson("puzzles.json");
  if (!data.puzzles || data.puzzles.length !== 31) {
    fail(errors, "Expected 31 daily puzzles, found " + ((data.puzzles && data.puzzles.length) || 0));
    return;
  }
  data.puzzles.forEach((puzzle) => {
    const label = "Daily #" + puzzle.number + " " + puzzle.theme;
    if (puzzle.size !== 8 || puzzle.grid.length !== 8) {
      fail(errors, label + ": expected an 8x8 grid");
    }
    puzzle.grid.forEach((row, idx) => {
      if (row.length !== 8) fail(errors, label + ": row " + idx + " is not 8 letters");
    });
    if (!puzzle.words || puzzle.words.length !== 6) {
      fail(errors, label + ": expected 6 words");
    }
    const dirs = allowedDirs("forward");
    puzzle.words.forEach((entry) => {
      const hits = findOccurrences(puzzle.grid, entry.word, dirs);
      if (hits.length !== 1) {
        fail(errors, label + ": '" + entry.word + "' found " + hits.length + " time(s) in allowed directions");
        return;
      }
      const hit = hits[0];
      if (hit.r !== entry.row || hit.c !== entry.col || hit.dr !== entry.dr || hit.dc !== entry.dc) {
        fail(
          errors,
          label +
            ": '" +
            entry.word +
            "' stored position does not match the unique allowed placement"
        );
      }
    });
  });
}

function verifySpanish(errors) {
  const puzzles = loadSpanishPuzzles();
  if (!Array.isArray(puzzles) || puzzles.length !== 5) {
    fail(errors, "Expected 5 Spanish sample puzzles, found " + (Array.isArray(puzzles) ? puzzles.length : 0));
    return;
  }
  puzzles.forEach((puzzle) => {
    const label = "Spanish #" + puzzle.number + " " + puzzle.en_title;
    if (puzzle.grid.length !== 13) fail(errors, label + ": expected a 13x13 grid");
    puzzle.grid.forEach((row, idx) => {
      if (row.length !== 13) fail(errors, label + ": row " + idx + " is not 13 letters");
    });
    if (!puzzle.words || puzzle.words.length !== 12) {
      fail(errors, label + ": expected 12 words");
    }
    if (puzzle.directions !== "forward" && puzzle.directions !== "forward_diagonal") {
      fail(errors, label + ": unexpected directions value " + puzzle.directions);
    }
    const dirs = allowedDirs(puzzle.directions);
    puzzle.words.forEach((entry) => {
      const hits = findOccurrences(puzzle.grid, entry.grid_word, dirs);
      if (hits.length !== 1) {
        fail(
          errors,
          label + ": '" + entry.grid_word + "' found " + hits.length + " time(s) in allowed directions"
        );
        return;
      }
      const hit = hits[0];
      const pos = entry.pos || {};
      if (hit.r !== pos.r || hit.c !== pos.c || hit.dr !== pos.dr || hit.dc !== pos.dc) {
        fail(
          errors,
          label +
            ": '" +
            entry.grid_word +
            "' stored position does not match the unique allowed placement"
        );
      }
    });
  });
}

function main() {
  const errors = [];
  verifyDaily(errors);
  verifySpanish(errors);
  if (errors.length) {
    console.error("Puzzle verification failed:");
    errors.forEach((line) => console.error(" - " + line));
    process.exit(1);
  }
  console.log("Verified 31 daily puzzles and 5 Spanish sample puzzles: each word appears exactly once in an allowed direction.");
}

main();
