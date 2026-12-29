import { adToBsString, formatDual, todayBs } from "nepali-miti";
import { upcomingFestivals } from "nepali-miti/festivals";

console.log(adToBsString("2026-12-30")); // 2083-09-15
console.log(formatDual("2083-09-15")); // 15 Poush 2083 (30 Dec 2026)
console.log(todayBs("Asia/Kathmandu"));
console.log(upcomingFestivals(todayBs("Asia/Kathmandu"), 3).map(f => f.name.en));
