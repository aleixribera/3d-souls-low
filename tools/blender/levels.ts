import { mkdirSync, writeFileSync } from 'node:fs'
import { LEVELS } from '../../src/sim/content/levels.ts'

// The level models are built from the rules' own floors, so what is drawn is what holds.
mkdirSync('out', { recursive: true })
writeFileSync('out/levels.json', JSON.stringify(LEVELS))
