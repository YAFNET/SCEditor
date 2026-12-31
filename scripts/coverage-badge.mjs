/**
 * Writes the data of the coverage badge in the README (coverage/badge/coverage.json)
 * from the summary of `npm run test:coverage`.
 *
 * The "build & test" workflow pushes the file to the "badges" branch, where
 * shields.io reads it: https://shields.io/badges/endpoint-badge
 */
import fs from 'fs';

const summary = JSON.parse(fs.readFileSync('coverage/coverage-summary.json', 'utf8'));
const percent = summary.total.lines.pct;

const colors = [[90, 'brightgreen'], [80, 'green'], [70, 'yellowgreen'], [60, 'yellow'], [50, 'orange'], [0, 'red']];
const color = colors.find(([min]) => percent >= min)[1];

fs.mkdirSync('coverage/badge', { recursive: true });
fs.writeFileSync('coverage/badge/coverage.json', JSON.stringify({
	schemaVersion: 1,
	label: 'coverage',
	message: `${percent.toFixed(1)}%`,
	color
}) + '\n');

console.log(`Coverage badge: ${percent.toFixed(1)}% (${color})`);
