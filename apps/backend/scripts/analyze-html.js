const fs = require('fs');
const h = fs.readFileSync('scripts/debug-download.html', 'utf8');

// Find all page-shell tables and measure their content
const regex = /<table[\s\S]*?class="page-shell(?:\s[^"]*)?"/g;
let m;
let count = 0;
while ((m = regex.exec(h)) !== null) {
  count++;
  // Get larger context around match
  const start = Math.max(0, m.index - 20);
  const snippet = h.substring(start, m.index + m[0].length + 50).replace(/\n/g, ' ');
  console.log(`page-shell #${count} at offset ${m.index}: ${snippet.substring(0, 200)}`);
}
console.log('Total page-shell tables:', count);

// Also check if there's a height:842 or min-height set
const heightMatches = h.match(/page-shell[\s\S]{0,500}?height[\s:][^;}\n]*/g);
if (heightMatches) {
  console.log('\nHeight-related CSS for page-shell:');
  for (const hm of heightMatches.slice(0, 5)) {
    console.log(hm.substring(0, 200));
  }
}

// Check the inline style on the first table page-shell
const inlineMatch = h.match(/<table\s[\s\S]*?class="page-shell"[\s\S]*?style="([\s\S]*?)"/i);
if (inlineMatch) {
  console.log(
    '\nFirst page-shell inline style:',
    inlineMatch[1].replace(/\s+/g, ' ').substring(0, 300),
  );
}

// Check total rendered area - look at doc-wrapper
const wrapperMatch = h.match(/class="doc-wrapper"/);
if (wrapperMatch) {
  console.log('\ndoc-wrapper found at offset:', wrapperMatch.index);
}

// Count closing </table> tags vs opening ones
const openTables = (h.match(/<table/g) || []).length;
const closeTables = (h.match(/<\/table/g) || []).length;
console.log('\nOpen <table> tags:', openTables, '| Close </table> tags:', closeTables);
