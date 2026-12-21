const fs = require('node:fs');
const path = require('node:path');
const { render } = require('../site/render');
fs.writeFileSync(path.join(__dirname, '..', 'index.html'), render('en', '/', { automatic: true, preview: true, origin: 'https://lemurmur-ge.vercel.app' }));
console.log('Updated source index.html. Use npm start to preview all routes.');
