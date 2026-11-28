import { compile } from '@tailwindcss/node';
import fs from 'fs';

async function test() {
  const css = fs.readFileSync('src/index.css', 'utf-8');
  console.log('CSS length:', css.length);
  const compiler = await compile(css, { base: process.cwd() });
  const candidates = ['flex', 'p-4', 'bg-white', 'text-slate-900', 'bg-blue-600'];
  const result = compiler.build(candidates);
  console.log('Built result length:', result.length);
  console.log('Sample result:', result.slice(0, 500));
}

test().catch(console.error);
