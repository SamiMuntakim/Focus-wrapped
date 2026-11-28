// Framework data loader: reads the raw TSV at build time and writes cleaned JSON.
// Pages load it with FileAttachment("data/music.json").json().
import {readFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {tsvParse} from "d3-dsv";
import {cleanRows} from "./clean.js";

const file = fileURLToPath(new URL("./music.tsv", import.meta.url));
const raw = tsvParse(readFileSync(file, "utf8").replace(/^﻿/, ""));
process.stdout.write(JSON.stringify(cleanRows(raw)));
