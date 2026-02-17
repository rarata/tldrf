import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const sourceFile = path.join(__dirname, '..', '..', 'examples', 'sample2.tldrf');
const targetFile = path.join(__dirname, 'public', 'sample.tldrf');

function copyFile() {
  try {
    fs.copyFileSync(sourceFile, targetFile);
    console.log('✅ Copied sample2.tldrf to public directory');
  } catch (error) {
    console.error('❌ Error copying sample2.tldrf:', error.message);
  }
}

// Initial copy
copyFile();

// Watch for changes
fs.watchFile(sourceFile, (curr, prev) => {
  if (curr.mtime !== prev.mtime) {
    console.log('📝 sample2.tldrf changed, updating public copy...');
    copyFile();
  }
});

console.log('👀 Watching for changes to sample2.tldrf...');
